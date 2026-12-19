'use strict';

/**
 * Pure JavaScript linear-time O(N) structural parser for RFC 5322 / MIME / MBOX
 * email documents with zero external dependencies.
 */

const MBOX_ENVELOPE_RE =
  /^From[ \t]+(\S+)[ \t]+(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[ \t]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[ \t]+/;
const HEADER_START_RE = /^([A-Za-z0-9-]+):([ \t]*)(.*)$/;
const FOLDED_LINE_RE = /^[ \t]+\S/;
const BOUNDARY_PARAM_RE = /\bboundary[ \t]*=[ \t]*(?:"([^"\r\n]+)"|([^;\s\r\n]+))/i;
const FILENAME_STAR_PARAM_RE = /\b(?:filename|name)\*[ \t]*=[ \t]*(?:"([^"\r\n]+)"|([^;\s\r\n]+))/i;
const FILENAME_PARAM_RE = /\b(?:filename|name)[ \t]*=[ \t]*(?:"([^"\r\n]+)"|([^;\s\r\n]+))/i;
const MESSAGE_ID_RE = /<([^<>\s]+@[^<>\s]+)>/;
const BASE64_LINE_RE = /^[0-9A-Za-z+/]+={0,2}$/;

const MAX_HEADER_LINES = 5000;
const MAX_MIME_DEPTH = 8;

function extractBoundary(contentTypeValue) {
  const match = BOUNDARY_PARAM_RE.exec(contentTypeValue);
  return match ? (match[1] || match[2] || null) : null;
}

function extractFilename(headers) {
  // Prefer Content-Disposition over Content-Type, and RFC 2231 filename* over filename
  const ordered = [
    ...headers.filter((h) => h.normalizedName === 'content-disposition'),
    ...headers.filter((h) => h.normalizedName === 'content-type'),
  ];

  for (const h of ordered) {
    const starMatch = FILENAME_STAR_PARAM_RE.exec(h.value);
    if (starMatch) {
      const val = starMatch[1] || starMatch[2];
      if (val) return val;
    }
    const match = FILENAME_PARAM_RE.exec(h.value);
    if (match) {
      const val = match[1] || match[2];
      if (val) return val;
    }
  }
  return null;
}

function extractMimeType(contentTypeValue) {
  const semi = contentTypeValue.indexOf(';');
  const raw = (semi === -1 ? contentTypeValue : contentTypeValue.slice(0, semi)).trim();
  return raw.toLowerCase() || 'text/plain';
}

function isAttachmentPart(headers, filename) {
  for (const h of headers) {
    if (h.normalizedName === 'content-disposition' && /^\s*attachment\b/i.test(h.value)) {
      return true;
    }
  }
  return filename !== null;
}

function parseHeaders(lines, startLine, endLine) {
  const headers = [];
  const limit = Math.min(endLine, startLine + MAX_HEADER_LINES);
  let i = startLine;
  let lastHeaderLine = startLine - 1;

  while (i <= limit) {
    const line = lines[i];
    if (line.trim() === '') {
      return {
        headers,
        headerEndLine: lastHeaderLine >= startLine ? lastHeaderLine : startLine,
        bodyStartLine: i + 1 <= endLine ? i + 1 : null,
      };
    }

    const match = HEADER_START_RE.exec(line);
    if (match) {
      const name = match[1];
      const leadingWs = match[2];
      const firstVal = match[3];
      const valueStartColumn = name.length + 1 + leadingWs.length;
      const valueParts = [firstVal.trimEnd()];
      const hStart = i;
      let hEnd = i;

      while (i + 1 <= limit && FOLDED_LINE_RE.test(lines[i + 1])) {
        i += 1;
        hEnd = i;
        valueParts.push(lines[i].trim());
      }

      headers.push({
        name,
        normalizedName: name.toLowerCase(),
        value: valueParts.join(' ').trim(),
        startLine: hStart,
        endLine: hEnd,
        valueStartColumn,
      });
      lastHeaderLine = hEnd;
      i += 1;
    } else {
      return {
        headers,
        headerEndLine: lastHeaderLine >= startLine ? lastHeaderLine : startLine,
        bodyStartLine: i,
      };
    }
  }

  return {
    headers,
    headerEndLine: lastHeaderLine >= startLine ? lastHeaderLine : startLine,
    bodyStartLine: null,
  };
}

function findBase64Blocks(lines, startLine, endLine) {
  const blocks = [];
  let blockStart = null;

  for (let i = startLine; i <= endLine; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed.length >= 16 && BASE64_LINE_RE.test(trimmed)) {
      if (blockStart === null) {
        blockStart = i;
      }
    } else {
      if (blockStart !== null && i - 1 - blockStart >= 2) {
        blocks.push({ startLine: blockStart, endLine: i - 1 });
      }
      blockStart = null;
    }
  }

  if (blockStart !== null && endLine - blockStart >= 2) {
    blocks.push({ startLine: blockStart, endLine });
  }

  return blocks;
}

function parseSingleMessage(
  lines,
  startLine,
  endLine,
  index,
  envelopeLine,
  sender,
  headerRanges,
  depth = 0
) {
  const headerStart = envelopeLine !== null ? envelopeLine + 1 : startLine;
  if (headerStart > endLine) {
    return null;
  }

  const { headers, headerEndLine, bodyStartLine } = parseHeaders(lines, headerStart, endLine);
  if (headers.length > 0) {
    headerRanges.push({ startLine: headerStart, endLine: headerEndLine });
  }

  const msgIdHeader = headers.find((h) => h.normalizedName === 'message-id');
  const msgIdMatch = msgIdHeader ? MESSAGE_ID_RE.exec(msgIdHeader.value) : null;
  const messageId = msgIdMatch ? msgIdMatch[1] : null;
  const messageIdLine = msgIdHeader && messageId ? msgIdHeader.startLine : null;
  const subjectHeader = headers.find((h) => h.normalizedName === 'subject');
  const subject = subjectHeader ? subjectHeader.value : null;
  const fromHeader = headers.find((h) => h.normalizedName === 'from');
  const from = fromHeader ? fromHeader.value : sender;
  const ctHeader = headers.find((h) => h.normalizedName === 'content-type');
  const contentType = ctHeader ? extractMimeType(ctHeader.value) : 'text/plain';
  const filename = extractFilename(headers);
  const isAttachment = isAttachmentPart(headers, filename);
  const boundary = ctHeader ? extractBoundary(ctHeader.value) : null;

  let parts = [];
  let base64Blocks = [];

  if (bodyStartLine !== null && bodyStartLine <= endLine) {
    if (boundary && depth < MAX_MIME_DEPTH) {
      parts = parseMultipartBody(lines, boundary, bodyStartLine, endLine, headerRanges, depth);
    } else {
      base64Blocks = findBase64Blocks(lines, bodyStartLine, endLine);
    }
  }

  return {
    index,
    envelopeLine,
    envelopeSender: sender,
    startLine,
    endLine,
    headerStartLine: headerStart,
    headerEndLine,
    bodyStartLine,
    headers,
    messageId,
    messageIdLine,
    subject,
    from,
    contentType,
    filename,
    isAttachment,
    parts,
    base64Blocks,
  };
}

function parseMultipartBody(lines, boundary, startLine, endLine, headerRanges, depth = 0) {
  const openMarker = `--${boundary}`;
  const closeMarker = `--${boundary}--`;

  const partStarts = [];
  let closeLine = null;

  for (let i = startLine; i <= endLine; i += 1) {
    const trimmed = lines[i].trimEnd();
    if (trimmed === closeMarker) {
      closeLine = i;
      break;
    }
    if (trimmed === openMarker) {
      partStarts.push(i);
    }
  }

  const parts = [];
  for (let idx = 0; idx < partStarts.length; idx += 1) {
    const partStart = partStarts[idx];
    const nextStart = idx + 1 < partStarts.length ? partStarts[idx + 1] : closeLine;
    const partEnd = nextStart !== null ? nextStart - 1 : endLine;

    const headerStart = partStart + 1;
    if (headerStart > partEnd) {
      continue;
    }

    const { headers, headerEndLine, bodyStartLine } = parseHeaders(lines, headerStart, partEnd);
    if (headers.length > 0) {
      headerRanges.push({ startLine: headerStart, endLine: headerEndLine });
    }

    const ctHeader = headers.find((h) => h.normalizedName === 'content-type');
    const contentType = ctHeader ? extractMimeType(ctHeader.value) : 'text/plain';
    const filename = extractFilename(headers);
    const isAttachment = isAttachmentPart(headers, filename);
    const nestedBoundary = ctHeader ? extractBoundary(ctHeader.value) : null;

    let children = [];
    let embeddedMessage = null;
    let base64Blocks = [];

    if (bodyStartLine !== null && bodyStartLine <= partEnd) {
      if (nestedBoundary && depth < MAX_MIME_DEPTH) {
        children = parseMultipartBody(
          lines,
          nestedBoundary,
          bodyStartLine,
          partEnd,
          headerRanges,
          depth + 1
        );
      } else if (contentType === 'message/rfc822' && depth < MAX_MIME_DEPTH) {
        embeddedMessage = parseSingleMessage(
          lines,
          bodyStartLine,
          partEnd,
          0,
          null,
          null,
          headerRanges,
          depth + 1
        );
      } else {
        base64Blocks = findBase64Blocks(lines, bodyStartLine, partEnd);
      }
    }

    parts.push({
      boundary,
      startLine: partStart,
      endLine: partEnd,
      headerStartLine: headerStart,
      headerEndLine,
      bodyStartLine,
      headers,
      contentType,
      filename,
      isAttachment,
      children,
      embeddedMessage,
      base64Blocks,
    });
  }

  return parts;
}

/**
 * Parse an email or MBOX document into structured messages, headers,
 * MIME parts, and Base64 payload ranges.
 */
function parseEmailDocument(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return { isMbox: false, messages: [], headerRanges: [] };
  }

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  if (lines.length > 1 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  const envelopeLines = [];
  for (let i = 0; i < lines.length; i += 1) {
    const match = MBOX_ENVELOPE_RE.exec(lines[i]);
    if (match) {
      envelopeLines.push({ line: i, sender: match[1] });
    }
  }

  const isMbox = envelopeLines.length > 0;
  const headerRanges = [];
  const messages = [];

  const slices = [];
  if (isMbox) {
    for (let idx = 0; idx < envelopeLines.length; idx += 1) {
      const start = envelopeLines[idx].line;
      const end =
        idx + 1 < envelopeLines.length ? envelopeLines[idx + 1].line - 1 : lines.length - 1;
      slices.push({
        startLine: start,
        endLine: end,
        envelopeLine: start,
        sender: envelopeLines[idx].sender,
      });
    }
  } else if (lines.length > 0) {
    slices.push({
      startLine: 0,
      endLine: lines.length - 1,
      envelopeLine: null,
      sender: null,
    });
  }

  for (let idx = 0; idx < slices.length; idx += 1) {
    const slice = slices[idx];
    const msg = parseSingleMessage(
      lines,
      slice.startLine,
      slice.endLine,
      idx,
      slice.envelopeLine,
      slice.sender,
      headerRanges,
      0
    );
    if (msg) {
      messages.push(msg);
    }
  }

  return { isMbox, messages, headerRanges };
}

module.exports = {
  parseEmailDocument,
  extractBoundary,
  extractFilename,
  extractMimeType,
};
