'use strict';

const { parseEmailDocument } = require('./email-parser');
const { decodeEncodedWords } = require('./decoders');

const FROM_HOST_RE = /\bfrom[ \t]+([a-zA-Z0-9._-]+|\[[^\]]+\])/i;
const BY_HOST_RE = /\bby[ \t]+([a-zA-Z0-9._-]+|\[[^\]]+\])/i;
const WITH_PROTO_RE = /\bwith[ \t]+([a-zA-Z0-9_-]+)/i;
const TLS_RE = /\b(TLS(?:v\d+(?:\.\d+)*|\d+(?:_\d+)*)|TLS_[A-Z0-9_]+|SSLv\d+(?:\.\d+)*)\b/i;
const EMAIL_ADDR_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g;
const MAX_MERMAID_ADDRESSES = 3;

function parseRfcDateMs(raw) {
  if (!raw) {
    return null;
  }
  const cleaned = raw.replace(/\([^)]*\)\s*$/, '').trim();
  const parsed = Date.parse(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function escapeCodeFenceLine(value) {
  return value
    .replace(/[\r\n]+/g, ' ')
    .replace(/```/g, '` ` `')
    .trim();
}

function escapeMarkdownCell(value) {
  return value
    .replace(/[\r\n]+/g, ' ')
    .replace(/```/g, '` ` `')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .trim();
}

function escapeMermaidLabel(value) {
  return value
    .replace(/[\r\n]+/g, ' ')
    .replace(/```/g, '')
    .replace(/["`<>[\]{}()|;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateLabel(value, maxLen) {
  if (value.length <= maxLen) {
    return value;
  }
  return `${value.slice(0, maxLen - 1)}…`;
}

function formatDurationSeconds(seconds) {
  const abs = Math.round(Math.abs(seconds));
  if (abs < 60) {
    return `${abs}s`;
  }
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  if (mins < 60) {
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
}

function formatHopDelay(delaySeconds) {
  if (delaySeconds === null || delaySeconds === undefined) {
    return '';
  }
  if (delaySeconds < 0) {
    return `⚠ -${formatDurationSeconds(delaySeconds)} (clock skew)`;
  }
  return formatDurationSeconds(delaySeconds);
}

function extractEmailAddresses(...values) {
  const seen = new Set();
  const out = [];
  for (const val of values) {
    if (!val) {
      continue;
    }
    for (const match of val.matchAll(EMAIL_ADDR_RE)) {
      const addr = match[0];
      const key = addr.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(addr);
      }
    }
  }
  return out;
}

function formatMermaidAddressLines(addrs) {
  if (addrs.length === 0) {
    return [];
  }
  const shown = addrs
    .slice(0, MAX_MERMAID_ADDRESSES)
    .map((addr) => escapeMermaidLabel(truncateLabel(addr, 48)));
  const overflow = addrs.length - MAX_MERMAID_ADDRESSES;
  if (overflow > 0) {
    shown.push(`+${overflow} more`);
  }
  return shown;
}

/**
 * Parse the full delivery route (envelope headers + chronological `Received:`
 * hops with Sender -> Relay 1 delay from `Date:`).
 */
function parseDeliveryRoute(documentText) {
  const doc = parseEmailDocument(documentText);
  const msg = doc.messages[0];
  if (!msg) {
    return {
      subject: '',
      from: '',
      to: '',
      cc: '',
      deliveredTo: '',
      dateRaw: '',
      dateMs: null,
      hops: [],
      totalSeconds: null,
    };
  }

  const getHeader = (name) => {
    const found = msg.headers.find((h) => h.normalizedName === name);
    return found ? found.value : '';
  };

  const subject = decodeEncodedWords(getHeader('subject'));
  const from = decodeEncodedWords(getHeader('from'));
  const to = decodeEncodedWords(getHeader('to'));
  const cc = decodeEncodedWords(getHeader('cc'));
  const deliveredTo = decodeEncodedWords(getHeader('delivered-to'));
  const dateRaw = getHeader('date');
  const dateMs = parseRfcDateMs(dateRaw);

  const receivedHeaders = msg.headers
    .filter((h) => h.normalizedName === 'received')
    .reverse();

  const hops = [];
  let prevMs = dateMs;

  for (let i = 0; i < receivedHeaders.length; i += 1) {
    const val = receivedHeaders[i].value;
    const semiIdx = val.lastIndexOf(';');
    const routePart = semiIdx >= 0 ? val.slice(0, semiIdx) : val;
    const datePart = semiIdx >= 0 ? val.slice(semiIdx + 1).trim() : '';
    const timestampMs = parseRfcDateMs(datePart);

    const delaySeconds =
      timestampMs !== null && prevMs !== null ? (timestampMs - prevMs) / 1000 : null;
    if (timestampMs !== null) {
      prevMs = timestampMs;
    }

    const fromMatch = FROM_HOST_RE.exec(routePart);
    const byMatch = BY_HOST_RE.exec(routePart);
    const protoMatch = WITH_PROTO_RE.exec(routePart);
    const tlsMatch = TLS_RE.exec(routePart);

    hops.push({
      index: i + 1,
      fromHost: fromMatch ? fromMatch[1] : '',
      byHost: byMatch ? byMatch[1] : '',
      protocol: protoMatch ? protoMatch[1] : '',
      tls: tlsMatch ? tlsMatch[1] : '',
      timestampRaw: datePart,
      timestampMs,
      delaySeconds,
    });
  }

  const hopTimestamps = hops.map((h) => h.timestampMs).filter((ms) => ms !== null);
  const startMs = dateMs !== null ? dateMs : (hopTimestamps[0] !== undefined ? hopTimestamps[0] : null);
  const endMs = hopTimestamps.length > 0 ? hopTimestamps[hopTimestamps.length - 1] : null;
  const totalSeconds = startMs !== null && endMs !== null ? (endMs - startMs) / 1000 : null;

  return {
    subject,
    from,
    to,
    cc,
    deliveredTo,
    dateRaw,
    dateMs,
    hops,
    totalSeconds,
  };
}

/**
 * Convenience helper returning the parsed chronological `Received:` hops.
 */
function parseReceivedHops(documentText) {
  return parseDeliveryRoute(documentText).hops;
}

/**
 * Generate a Markdown delivery report matching `email.sublime-syntax` and
 * `zed-email` (`email-language-server`): fenced `eml` header block,
 * Sender/Relay/Recipient Markdown table, Mermaid `pie` chart, and horizontal
 * Mermaid `flowchart LR` with styled origin/destination nodes.
 * Returns an empty string if no `Received:` headers are found.
 */
function generateDeliveryReportMarkdown(documentText) {
  const route = parseDeliveryRoute(documentText);
  const { hops } = route;
  if (hops.length === 0) {
    return '';
  }

  const lines = ['# Email Delivery Report', ''];

  // 1. Fenced `eml` header summary block
  const headerLines = [];
  if (route.subject) {
    headerLines.push(`Subject: ${escapeCodeFenceLine(route.subject)}`);
  }
  if (route.from) {
    headerLines.push(`From: ${escapeCodeFenceLine(route.from)}`);
  }
  if (route.to) {
    headerLines.push(`To: ${escapeCodeFenceLine(route.to)}`);
  }
  if (route.cc) {
    headerLines.push(`Cc: ${escapeCodeFenceLine(route.cc)}`);
  }
  if (route.deliveredTo) {
    headerLines.push(`Delivered-To: ${escapeCodeFenceLine(route.deliveredTo)}`);
  }
  if (route.dateRaw) {
    headerLines.push(`Date: ${escapeCodeFenceLine(route.dateRaw)}`);
  }

  if (headerLines.length > 0) {
    lines.push('```eml', ...headerLines, '```', '');
  }

  const senderAddrs = extractEmailAddresses(route.from);
  const senderDetails = formatMermaidAddressLines(senderAddrs);
  const hasOrigin = senderDetails.length > 0 || route.dateMs !== null;

  const recipientAddrs = extractEmailAddresses(route.deliveredTo, route.to, route.cc);
  const hasDest = recipientAddrs.length > 0;

  // 2. Relay table (Sender -> Relay 1..N -> Recipient)
  lines.push('| Relay | Host | Timestamp | Delay |', '| :---: | --- | --- | :---: |');

  if (hasOrigin) {
    const senderCell = escapeMarkdownCell(route.from || 'Date header');
    const sentTsCell = escapeMarkdownCell(route.dateRaw);
    const sentDelayCell = route.dateMs !== null ? '0s' : '';
    lines.push(`| Sender | ${senderCell} | ${sentTsCell} | ${sentDelayCell} |`);
  }

  for (const hop of hops) {
    const hostCell = escapeMarkdownCell(hop.byHost || hop.fromHost);
    const tsCell = escapeMarkdownCell(hop.timestampRaw);
    const delayCell = escapeMarkdownCell(formatHopDelay(hop.delaySeconds));
    lines.push(`| Relay ${hop.index} | ${hostCell} | ${tsCell} | ${delayCell} |`);
  }

  if (hasDest) {
    let recipientSummary = route.deliveredTo || route.to || route.cc;
    if (
      route.deliveredTo &&
      route.to &&
      !route.to.toLowerCase().includes(route.deliveredTo.toLowerCase())
    ) {
      recipientSummary = `${route.deliveredTo} (To: ${route.to})`;
    }
    if (route.cc && recipientSummary !== route.cc) {
      recipientSummary = `${recipientSummary} (Cc: ${route.cc})`;
    }
    const totalDelayCell =
      route.totalSeconds === null ? '' : escapeMarkdownCell(formatHopDelay(route.totalSeconds));
    lines.push(`| Recipient | ${escapeMarkdownCell(recipientSummary)} |  | ${totalDelayCell} |`);
  }

  // 3. Mermaid pie chart
  const pieDelays = hops
    .filter((h) => h.delaySeconds !== null && Math.round(h.delaySeconds) >= 0)
    .map((h) => ({ hop: h, delaySec: Math.round(h.delaySeconds) }));
  const totalPositive = pieDelays.reduce((sum, item) => sum + item.delaySec, 0);

  if (pieDelays.length > 0 && totalPositive > 0) {
    lines.push('', '```mermaid', 'pie');
    for (const { hop, delaySec } of pieDelays) {
      const pct = Math.round((delaySec * 100) / totalPositive);
      const sliceLabel = escapeMermaidLabel(`Relay ${hop.index}: ${pct}%`);
      lines.push(`    "${sliceLabel}" : ${delaySec}`);
    }
    lines.push('```');
  }

  // 4. Horizontal Mermaid flowchart (LR)
  lines.push('', '```mermaid', 'flowchart LR');

  let prevNode = null;
  if (senderDetails.length > 0) {
    lines.push(`    S0(["<b>Sender</b><br/><small>${senderDetails.join('<br/>')}</small>"])`);
    prevNode = 'S0';
  } else if (hasOrigin) {
    lines.push('    S0(["<b>Sender</b>"])');
    prevNode = 'S0';
  }

  const edges = [];
  for (const hop of hops) {
    const nodeId = `H${hop.index}`;
    const host = hop.byHost || hop.fromHost;
    const hopLabel = host
      ? `<b>Relay ${hop.index}</b><br/><small>${escapeMermaidLabel(truncateLabel(host, 64))}</small>`
      : `<b>Relay ${hop.index}</b>`;
    lines.push(`    ${nodeId}["${hopLabel}"]`);

    if (prevNode !== null) {
      const delayLabel = formatHopDelay(hop.delaySeconds);
      if (delayLabel) {
        edges.push(`    ${prevNode} -->|"${escapeMermaidLabel(delayLabel)}"| ${nodeId}`);
      } else {
        edges.push(`    ${prevNode} --> ${nodeId}`);
      }
    }
    prevNode = nodeId;
  }

  if (hasDest && prevNode !== null) {
    const destDetails = formatMermaidAddressLines(recipientAddrs);
    lines.push(`    D0(["<b>Recipient</b><br/><small>${destDetails.join('<br/>')}</small>"])`);
    edges.push(`    ${prevNode} -->|"Delivered"| D0`);
  }

  if (edges.length > 0) {
    lines.push('', ...edges);
  }

  if (hasOrigin || hasDest) {
    lines.push('');
    if (hasOrigin) {
      lines.push('    classDef origin fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e');
      lines.push('    class S0 origin');
    }
    if (hasDest) {
      lines.push('    classDef dest fill:#dcfce7,stroke:#16a34a,color:#14532d');
      lines.push('    class D0 dest');
    }
  }

  lines.push('```', '');
  return lines.join('\n');
}

module.exports = {
  parseDeliveryRoute,
  parseReceivedHops,
  generateDeliveryReportMarkdown,
};
