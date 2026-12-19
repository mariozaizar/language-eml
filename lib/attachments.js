'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseEmailDocument } = require('./email-parser');
const { decodeEncodedWords, decodeBytes } = require('./decoders');

const MIME_EXTENSIONS = {
  'application/json': '.json',
  'application/pdf': '.pdf',
  'application/xml': '.xml',
  'application/zip': '.zip',
  'image/bmp': '.bmp',
  'image/gif': '.gif',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/svg+xml': '.svg',
  'image/webp': '.webp',
  'image/x-icon': '.ico',
  'message/rfc822': '.eml',
  'text/calendar': '.ics',
  'text/csv': '.csv',
  'text/html': '.html',
  'text/plain': '.txt',
  'text/x-diff': '.diff',
  'text/x-patch': '.patch',
  'text/xml': '.xml',
};

const BASE64_CLEAN_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const RFC2231_VALUE_RE = /^([A-Za-z0-9_.-]+)'[^']*'(.*)$/;

/**
 * Decode a Base64 string (single-line or multi-line) into raw bytes.
 * Returns null if the input is not valid Base64.
 */
function decodeBase64ToBytes(text) {
  if (typeof text !== 'string') {
    return null;
  }
  const clean = text.replace(/\s+/g, '');
  if (clean.length < 4 || !BASE64_CLEAN_RE.test(clean)) {
    return null;
  }
  const padLen = (4 - (clean.length % 4)) % 4;
  const padded = clean + '='.repeat(padLen);
  return Buffer.from(padded, 'base64');
}

/**
 * Decode Quoted-Printable text into raw bytes (unwrapping soft line breaks and
 * decoding =XX hex sequences).
 */
function decodeQuotedPrintableToBytes(text) {
  if (typeof text !== 'string') {
    return Buffer.alloc(0);
  }
  const unwrapped = text.replace(/=[ \t]*\r?\n/g, '');
  const out = [];

  for (let i = 0; i < unwrapped.length; i += 1) {
    const ch = unwrapped[i];
    if (
      ch === '=' &&
      i + 2 < unwrapped.length &&
      /^[0-9A-Fa-f]{2}$/.test(unwrapped.slice(i + 1, i + 3))
    ) {
      out.push(Number.parseInt(unwrapped.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const encoded = Buffer.from(ch, 'utf8');
      for (const byte of encoded) {
        out.push(byte);
      }
    }
  }

  return Buffer.from(out);
}

/**
 * Decode RFC 2231 extended parameter value (`charset'lang'percent-encoded`).
 */
function decodeRfc2231Value(rawName) {
  const match = RFC2231_VALUE_RE.exec(rawName);
  if (!match) {
    return rawName;
  }
  const charset = match[1];
  const encoded = match[2];
  const bytes = [];
  for (let i = 0; i < encoded.length; i += 1) {
    if (
      encoded[i] === '%' &&
      i + 2 < encoded.length &&
      /^[0-9A-Fa-f]{2}$/.test(encoded.slice(i + 1, i + 3))
    ) {
      bytes.push(Number.parseInt(encoded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(encoded.charCodeAt(i) & 0xff);
    }
  }
  return decodeBytes(new Uint8Array(bytes), charset);
}

/**
 * Sanitize an extracted attachment filename to prevent path traversal and
 * invalid filesystem characters.
 */
function sanitizeFilename(rawName) {
  if (typeof rawName !== 'string' || !rawName.trim()) {
    return 'attachment.bin';
  }
  const rfc2231Decoded = decodeRfc2231Value(rawName.trim());
  const decoded = decodeEncodedWords(rfc2231Decoded).trim();
  const base = path.basename(decoded.replace(/\\/g, '/'));
  // Strip ASCII control characters and reserved filename characters
  const cleaned = base.replace(/[\x00-\x1f<>:"|?*]/g, '_').trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'attachment.bin';
  }
  return cleaned;
}

function findDeepestPartAtLine(parts, line) {
  for (const part of parts) {
    if (line >= part.startLine && line <= part.endLine) {
      const deeper = findDeepestPartAtLine(part.children, line);
      if (deeper) {
        return deeper;
      }
      if (part.embeddedMessage) {
        const embeddedPart = findDeepestPartAtLine(part.embeddedMessage.parts, line);
        if (embeddedPart) {
          return embeddedPart;
        }
      }
      return part;
    }
  }
  return null;
}

function isBase64Line(line) {
  const trimmed = line.trim();
  return trimmed.length >= 4 && BASE64_CLEAN_RE.test(trimmed);
}

function extractContiguousBase64AtLine(lines, cursorLine) {
  if (cursorLine < 0 || cursorLine >= lines.length || !isBase64Line(lines[cursorLine])) {
    return null;
  }
  let start = cursorLine;
  while (start > 0 && isBase64Line(lines[start - 1])) {
    start -= 1;
  }
  let end = cursorLine;
  while (end + 1 < lines.length && isBase64Line(lines[end + 1])) {
    end += 1;
  }
  const blockText = lines.slice(start, end + 1).join('\n');
  return decodeBase64ToBytes(blockText);
}

/**
 * Extract attachment bytes and sanitized filename from the selection or the
 * MIME part / message enclosing `cursorLine` (0-based).
 */
function extractAttachmentFromDocument(documentText, cursorLine = 0, selectedText = '') {
  if (typeof documentText !== 'string' || !documentText) {
    return null;
  }

  const lines = documentText.replace(/\r\n/g, '\n').split('\n');
  const safeCursorLine = Math.max(0, Math.min(cursorLine, Math.max(0, lines.length - 1)));
  const doc = parseEmailDocument(documentText);

  let targetHeaders = [];
  let targetContentType = 'application/octet-stream';
  let targetFilename = null;
  let bodyStartLine = null;
  let bodyEndLine = lines.length - 1;

  for (const msg of doc.messages) {
    if (safeCursorLine >= msg.startLine && safeCursorLine <= msg.endLine) {
      const part = findDeepestPartAtLine(msg.parts, safeCursorLine);
      if (part && !part.contentType.startsWith('multipart/')) {
        targetHeaders = part.headers;
        targetContentType = part.contentType;
        targetFilename = part.filename;
        bodyStartLine = part.bodyStartLine;
        bodyEndLine = part.endLine;
      } else if (!msg.contentType.startsWith('multipart/')) {
        targetHeaders = msg.headers;
        targetContentType = msg.contentType;
        targetFilename = msg.filename;
        bodyStartLine = msg.bodyStartLine;
        bodyEndLine = msg.endLine;
      }
      break;
    }
  }

  const fallbackExt = MIME_EXTENSIONS[targetContentType] || '.bin';
  let filename = targetFilename ? sanitizeFilename(targetFilename) : `attachment${fallbackExt}`;
  if (!path.extname(filename) && fallbackExt !== '.bin') {
    filename = `${filename}${fallbackExt}`;
  }

  // 1. Direct non-empty selection takes precedence
  if (typeof selectedText === 'string' && selectedText.trim()) {
    const b64 = decodeBase64ToBytes(selectedText);
    return {
      bytes: b64 || Buffer.from(selectedText, 'utf8'),
      filename,
      contentType: targetContentType,
    };
  }

  // 2. Enclosing MIME part or single-part body
  if (bodyStartLine !== null && bodyStartLine <= bodyEndLine) {
    const bodyText = lines.slice(bodyStartLine, bodyEndLine + 1).join('\n');
    if (bodyText.trim()) {
      const cteHeader = targetHeaders.find(
        (h) => h.normalizedName === 'content-transfer-encoding'
      );
      const cte = cteHeader ? cteHeader.value.trim().toLowerCase() : '';

      if (cte === 'base64') {
        const bytes = decodeBase64ToBytes(bodyText);
        return bytes ? { bytes, filename, contentType: targetContentType } : null;
      }
      if (cte === 'quoted-printable') {
        return {
          bytes: decodeQuotedPrintableToBytes(bodyText),
          filename,
          contentType: targetContentType,
        };
      }

      const maybeB64 = decodeBase64ToBytes(bodyText);
      if (maybeB64 && targetContentType.startsWith('image/')) {
        return { bytes: maybeB64, filename, contentType: targetContentType };
      }

      return {
        bytes: Buffer.from(bodyText, 'utf8'),
        filename,
        contentType: targetContentType,
      };
    }
  }

  // 3. Fallback: cursor directly inside a contiguous Base64 block
  const cursorB64 = extractContiguousBase64AtLine(lines, safeCursorLine);
  if (cursorB64 && cursorB64.length > 0) {
    return {
      bytes: cursorB64,
      filename,
      contentType: targetContentType,
    };
  }

  return null;
}

/**
 * Resolve a non-clobbering file path inside `dir` (appends `-2`, `-3`, ...
 * before the extension if the base filename already exists).
 */
function resolveUniqueFilePath(dir, filename) {
  const safeName = sanitizeFilename(filename);
  const ext = path.extname(safeName);
  const stem = path.basename(safeName, ext);

  for (let suffix = 1; suffix <= 999; suffix += 1) {
    const candidateName = suffix === 1 ? safeName : `${stem}-${suffix}${ext}`;
    const candidatePath = path.join(dir, candidateName);
    if (!fs.existsSync(candidatePath)) {
      return candidatePath;
    }
  }

  return path.join(dir, `${stem}-${Date.now()}${ext}`);
}

/**
 * Write attachment bytes to `targetPath`, ensuring parent directories exist.
 */
function saveAttachmentToFile(targetPath, bytes) {
  const dir = path.dirname(targetPath);
  if (dir && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(targetPath, bytes);
  return targetPath;
}

module.exports = {
  MIME_EXTENSIONS,
  decodeBase64ToBytes,
  decodeQuotedPrintableToBytes,
  decodeRfc2231Value,
  sanitizeFilename,
  extractAttachmentFromDocument,
  resolveUniqueFilePath,
  saveAttachmentToFile,
};
