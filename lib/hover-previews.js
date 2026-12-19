'use strict';

const { decodeEncodedWords, decodeBytes } = require('./decoders');

const RFC5322_DATE_RE =
  /\b(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),[ \t]+)?(?:0?[1-9]|[12]\d|3[01])[ \t]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[ \t]+(?:19\d{2}|20\d{2})[ \t]+(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,4})?)?(?:[ \t]+[+-](?:0\d{3}|1[0-2]\d{2}))?\b/g;

const ASCTIME_DATE_RE =
  /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[ \t]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[ \t]+[ \t0-3]?\d[ \t]+\d{2}:\d{2}:\d{2}(?:[ \t]+[A-Z]{2,5})?[ \t]+\d{4}\b/g;

const ENCODED_WORD_RUN_RE =
  /=\?[a-zA-Z0-9_.-]+(?:\*[a-zA-Z0-9_.-]+)?\?[bBqQ]\?[^?\s]*\?=(?:[ \t]+=\?[a-zA-Z0-9_.-]+(?:\*[a-zA-Z0-9_.-]+)?\?[bBqQ]\?[^?\s]*\?=)*/g;

const SINGLE_EW_META_RE = /=\?([a-zA-Z0-9_.-]+)(?:\*[a-zA-Z0-9_.-]+)?\?([bBqQ])\?[^?\s]*\?=/g;

const BASE64_LINE_RE = /^[0-9A-Za-z+/]+={0,2}$/;
const CHARSET_PARAM_RE = /\bcharset[ \t]*=[ \t]*(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^\s;\r\n]+))/gi;

const MAX_HOVER_TEXT_LINES = 50;
const MAX_HOVER_IMAGE_BYTES = 1024 * 1024; // 1 MB inline image cap
const MAX_BASE64_SCAN_LINES = 20000; // Bound scan on multi-MB attachments
const CHARSET_LOOKBACK_CHARS = 16384;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatByteSize(bytes) {
  if (bytes < 1024) {
    return `${bytes} bytes`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUtcTimestamp(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ` +
    `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} UTC`
  );
}

/**
 * Format a human-readable relative time string compared to `nowMs`.
 */
function formatRelativeTime(targetMs, nowMs = Date.now()) {
  const diffSec = Math.round((nowMs - targetMs) / 1000);
  const future = diffSec < 0;
  const abs = Math.abs(diffSec);

  let label;
  if (abs < 45) {
    return 'just now';
  }
  if (abs < 3600) {
    const mins = Math.round(abs / 60);
    label = `${mins} ${mins === 1 ? 'minute' : 'minutes'}`;
  } else if (abs < 86400) {
    const hrs = Math.round(abs / 3600);
    label = `${hrs} ${hrs === 1 ? 'hour' : 'hours'}`;
  } else if (abs < 86400 * 30) {
    const days = Math.round(abs / 86400);
    label = `${days} ${days === 1 ? 'day' : 'days'}`;
  } else if (abs < 86400 * 365) {
    const months = Math.round(abs / (86400 * 30));
    label = `${months} ${months === 1 ? 'month' : 'months'}`;
  } else {
    const years = Math.round(abs / (86400 * 365));
    label = `${years} ${years === 1 ? 'year' : 'years'}`;
  }

  return future ? `in ${label}` : `${label} ago`;
}

/**
 * Detect a `Date:` / `Received:` / MBOX timestamp under `column` on `lineText`
 * and build a Local, UTC, and relative time hover preview.
 */
function buildTimestampHover(lineText, column, nowMs = Date.now()) {
  if (typeof lineText !== 'string' || !lineText) {
    return null;
  }

  for (const regex of [RFC5322_DATE_RE, ASCTIME_DATE_RE]) {
    regex.lastIndex = 0;
    let match;
    while ((match = regex.exec(lineText)) !== null) {
      const startCol = match.index;
      const endCol = startCol + match[0].length;
      if (column < startCol || column > endCol) {
        continue;
      }

      const parsedMs = Date.parse(match[0]);
      if (!Number.isFinite(parsedMs)) {
        continue;
      }

      const date = new Date(parsedMs);
      const localFormatted = new Intl.DateTimeFormat(undefined, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZoneName: 'short',
      }).format(date);
      const utcFormatted = formatUtcTimestamp(date);
      const relative = formatRelativeTime(parsedMs, nowMs);

      const html = [
        '<div class="language-eml-hover-card language-eml-hover-timestamp">',
        `  <div class="language-eml-hover-row"><span class="language-eml-hover-label">Local:</span> <span class="language-eml-hover-value">${escapeHtml(localFormatted)}</span> <span class="language-eml-hover-meta">(${escapeHtml(relative)})</span></div>`,
        `  <div class="language-eml-hover-row"><span class="language-eml-hover-label">UTC:</span> <span class="language-eml-hover-value">${escapeHtml(utcFormatted)}</span></div>`,
        '</div>',
      ].join('\n');

      return {
        kind: 'timestamp',
        matchedText: match[0],
        startCol,
        endCol,
        localFormatted,
        utcFormatted,
        relative,
        html,
      };
    }
  }

  return null;
}

/**
 * Detect RFC 2047 encoded-word(s) under `column` on `lineText` and return
 * a decoded Unicode hover preview with charset/encoding metadata.
 */
function buildEncodedWordHover(lineText, column) {
  if (typeof lineText !== 'string' || !lineText.includes('=?')) {
    return null;
  }

  ENCODED_WORD_RUN_RE.lastIndex = 0;
  let match;
  while ((match = ENCODED_WORD_RUN_RE.exec(lineText)) !== null) {
    const startCol = match.index;
    const endCol = startCol + match[0].length;
    if (column < startCol || column > endCol) {
      continue;
    }

    const decoded = decodeEncodedWords(match[0]);
    if (decoded === match[0]) {
      continue;
    }

    const metaSet = new Set();
    SINGLE_EW_META_RE.lastIndex = 0;
    let m;
    while ((m = SINGLE_EW_META_RE.exec(match[0])) !== null) {
      const encLabel = m[2].toUpperCase() === 'B' ? 'Base64' : 'Quoted-Printable';
      metaSet.add(`${m[1]} (${encLabel})`);
    }
    const charsets = [...metaSet];

    const html = [
      '<div class="language-eml-hover-card language-eml-hover-encoded-word">',
      `  <div class="language-eml-hover-title">RFC 2047 Decoded</div>`,
      `  <div class="language-eml-hover-text">${escapeHtml(decoded)}</div>`,
      `  <div class="language-eml-hover-meta">Encoding: ${escapeHtml(charsets.join(', '))}</div>`,
      '</div>',
    ].join('\n');

    return {
      kind: 'encoded-word',
      matchedText: match[0],
      startCol,
      endCol,
      decoded,
      charsets,
      html,
    };
  }

  return null;
}

/**
 * Detect PNG, JPEG, or GIF image magic bytes and dimensions.
 */
function detectImageMetadata(bytes) {
  if (!bytes || bytes.length < 3) {
    return null;
  }

  // PNG: 8-byte signature + IHDR chunk with 4-byte BE width/height at offsets 16..24
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = bytes.length >= 24 ? view.getUint32(16, false) : null;
    const height = bytes.length >= 24 ? view.getUint32(20, false) : null;
    return { mime: 'image/png', width, height };
  }

  // GIF: "GIF8" + 2-byte LE width/height at offsets 6..10
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = bytes.length >= 10 ? view.getUint16(6, true) : null;
    const height = bytes.length >= 10 ? view.getUint16(8, true) : null;
    return { mime: 'image/gif', width, height };
  }

  // JPEG: SOI (FF D8 FF), scan markers for SOF0/SOF1/SOF2 (C0/C1/C2)
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 2;
    while (offset + 4 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        break;
      }
      while (offset < bytes.length && bytes[offset] === 0xff) {
        offset += 1;
      }
      if (offset >= bytes.length) {
        break;
      }
      const marker = bytes[offset];
      offset += 1;
      if (marker === 0xd9 || marker === 0xda) {
        break; // EOI or SOS
      }
      if (offset + 2 > bytes.length) {
        break;
      }
      const segLen = view.getUint16(offset, false);
      if (segLen < 2 || offset + segLen > bytes.length) {
        break;
      }
      if ((marker === 0xc0 || marker === 0xc1 || marker === 0xc2) && offset + 7 <= bytes.length) {
        const height = view.getUint16(offset + 3, false);
        const width = view.getUint16(offset + 5, false);
        return { mime: 'image/jpeg', width, height };
      }
      offset += segLen;
    }
    return { mime: 'image/jpeg', width: null, height: null };
  }

  return null;
}

/**
 * Heuristic check for binary payloads (NUL bytes or excessive control bytes).
 */
function isLikelyBinary(bytes) {
  if (!bytes || bytes.length === 0) {
    return false;
  }
  const sampleLen = Math.min(bytes.length, 4096);
  let controlCount = 0;
  for (let i = 0; i < sampleLen; i += 1) {
    const b = bytes[i];
    if (b === 0x00) {
      return true;
    }
    if (b < 0x09 || (b > 0x0d && b < 0x20 && b !== 0x1b)) {
      controlCount += 1;
    }
  }
  return controlCount / sampleLen > 0.1;
}

function decodeBase64Block(text) {
  const clean = text.replace(/\s+/g, '');
  if (clean.length < 4 || !BASE64_LINE_RE.test(clean)) {
    return null;
  }
  const padLen = (4 - (clean.length % 4)) % 4;
  return Buffer.from(clean + '='.repeat(padLen), 'base64');
}

function detectPrecedingCharset(lines, startLine) {
  let collected = '';
  for (let i = startLine - 1; i >= 0 && collected.length < CHARSET_LOOKBACK_CHARS; i -= 1) {
    collected = `${lines[i]}\n${collected}`;
  }
  if (!collected) {
    return null;
  }
  CHARSET_PARAM_RE.lastIndex = 0;
  let lastCharset = null;
  let m;
  while ((m = CHARSET_PARAM_RE.exec(collected)) !== null) {
    lastCharset = m[1] || m[2] || m[3] || null;
  }
  return lastCharset;
}

function decodeTextBytes(bytes, declaredCharset) {
  if (declaredCharset) {
    return decodeBytes(bytes, declaredCharset);
  }
  if (typeof TextDecoder !== 'undefined') {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return decodeBytes(bytes, 'windows-1251');
    }
  }
  return Buffer.from(bytes).toString('utf8');
}

/**
 * Detect a contiguous Base64 block at `lineNumber` (0-based) and build either
 * an inline image preview (PNG, JPEG, GIF), a binary payload summary, or a
 * decoded text preview (first 50 lines by default).
 */
function buildBase64Hover(documentText, lineNumber, options = {}) {
  if (typeof documentText !== 'string' || !documentText) {
    return null;
  }
  const maxLines =
    typeof options.maxLines === 'number' && options.maxLines > 0
      ? options.maxLines
      : MAX_HOVER_TEXT_LINES;

  const lines = documentText.replace(/\r\n/g, '\n').split('\n');
  if (lineNumber < 0 || lineNumber >= lines.length) {
    return null;
  }

  const isB64Line = (idx) => {
    const trimmed = lines[idx].trim();
    return trimmed.length >= 16 && BASE64_LINE_RE.test(trimmed);
  };

  if (!isB64Line(lineNumber)) {
    return null;
  }

  let startLine = lineNumber;
  while (startLine > 0 && lineNumber - startLine < MAX_BASE64_SCAN_LINES && isB64Line(startLine - 1)) {
    startLine -= 1;
  }
  let endLine = lineNumber;
  while (
    endLine + 1 < lines.length &&
    endLine - startLine < MAX_BASE64_SCAN_LINES &&
    isB64Line(endLine + 1)
  ) {
    endLine += 1;
  }

  const rawBlock = lines.slice(startLine, endLine + 1).join('\n');
  const bytes = decodeBase64Block(rawBlock);
  if (!bytes || bytes.byteLength === 0) {
    return null;
  }

  const img = detectImageMetadata(bytes);
  if (img) {
    const dims = img.width && img.height ? `, ${img.width}×${img.height} px` : '';
    const meta = `${img.mime}${dims}, ${formatByteSize(bytes.byteLength)}`;
    if (bytes.byteLength <= MAX_HOVER_IMAGE_BYTES) {
      const cleanB64 = bytes.toString('base64');
      const html = [
        '<div class="language-eml-hover-card language-eml-hover-image">',
        `  <div class="language-eml-hover-title">Base64 Image Preview <span class="language-eml-hover-meta">(${escapeHtml(meta)})</span></div>`,
        `  <img class="language-eml-hover-img" src="data:${img.mime};base64,${cleanB64}" alt="Base64 image preview" />`,
        '</div>',
      ].join('\n');
      return {
        kind: 'base64-image',
        mime: img.mime,
        width: img.width,
        height: img.height,
        byteLength: bytes.byteLength,
        startLine,
        endLine,
        html,
      };
    }

    const html = [
      '<div class="language-eml-hover-card language-eml-hover-image">',
      `  <div class="language-eml-hover-title">Base64 Image <span class="language-eml-hover-meta">(${escapeHtml(meta)})</span></div>`,
      '  <div class="language-eml-hover-meta">Image exceeds 1 MB inline hover limit.</div>',
      '</div>',
    ].join('\n');
    return {
      kind: 'base64-image',
      mime: img.mime,
      width: img.width,
      height: img.height,
      byteLength: bytes.byteLength,
      tooLarge: true,
      startLine,
      endLine,
      html,
    };
  }

  if (isLikelyBinary(bytes)) {
    const html = [
      '<div class="language-eml-hover-card language-eml-hover-binary">',
      `  <div class="language-eml-hover-title">Binary Base64 Payload <span class="language-eml-hover-meta">(${escapeHtml(formatByteSize(bytes.byteLength))})</span></div>`,
      '  <div class="language-eml-hover-meta">Binary attachment content cannot be rendered as text.</div>',
      '</div>',
    ].join('\n');
    return {
      kind: 'base64-binary',
      byteLength: bytes.byteLength,
      startLine,
      endLine,
      html,
    };
  }

  const charset = detectPrecedingCharset(lines, startLine);
  const decoded = decodeTextBytes(bytes, charset);
  const allLines = decoded.replace(/\r\n/g, '\n').split('\n');
  const truncated = allLines.length > maxLines;
  const shownText = allLines.slice(0, maxLines).join('\n');
  const truncatedCount = truncated ? allLines.length - maxLines : 0;

  const htmlLines = [
    '<div class="language-eml-hover-card language-eml-hover-base64-text">',
    `  <div class="language-eml-hover-title">Decoded Base64 Preview <span class="language-eml-hover-meta">(${escapeHtml(formatByteSize(bytes.byteLength))})</span></div>`,
    `  <pre class="language-eml-hover-pre">${escapeHtml(shownText)}</pre>`,
  ];
  if (truncated) {
    htmlLines.push(
      `  <div class="language-eml-hover-meta">… (${truncatedCount} more ${truncatedCount === 1 ? 'line' : 'lines'} truncated)</div>`
    );
  }
  htmlLines.push('</div>');

  return {
    kind: 'base64-text',
    decoded: shownText,
    truncated,
    truncatedCount,
    byteLength: bytes.byteLength,
    startLine,
    endLine,
    html: htmlLines.join('\n'),
  };
}

/**
 * Compute the highest-priority hover preview at `(row, column)` in `documentText`.
 * Priority: RFC 2047 encoded-word -> Timestamp -> Base64 block.
 */
function buildHoverPreview(documentText, row, column, options = {}) {
  if (typeof documentText !== 'string' || !documentText || row < 0 || column < 0) {
    return null;
  }

  const lines = documentText.replace(/\r\n/g, '\n').split('\n');
  const lineText = lines[row];
  if (lineText === undefined) {
    return null;
  }

  const ew = buildEncodedWordHover(lineText, column);
  if (ew) {
    return {
      ...ew,
      range: {
        start: { row, column: ew.startCol },
        end: { row, column: ew.endCol },
      },
    };
  }

  const ts = buildTimestampHover(lineText, column, options.nowMs);
  if (ts) {
    return {
      ...ts,
      range: {
        start: { row, column: ts.startCol },
        end: { row, column: ts.endCol },
      },
    };
  }

  const b64 = buildBase64Hover(documentText, row, options);
  if (b64) {
    const safeCol = Math.max(0, Math.min(column, lineText.length));
    return {
      ...b64,
      range: {
        start: { row, column: safeCol },
        end: { row, column: Math.min(lineText.length, safeCol + 1) },
      },
    };
  }

  return null;
}

module.exports = {
  MAX_HOVER_TEXT_LINES,
  MAX_HOVER_IMAGE_BYTES,
  escapeHtml,
  formatByteSize,
  formatUtcTimestamp,
  formatRelativeTime,
  detectImageMetadata,
  isLikelyBinary,
  buildTimestampHover,
  buildEncodedWordHover,
  buildBase64Hover,
  buildHoverPreview,
};
