'use strict';

const { parseEmailDocument } = require('./email-parser');

/**
 * Collect foldable ranges for header blocks, MIME multipart sections,
 * Base64 payloads, and individual MBOX messages.
 *
 * Accepts either raw email text or a pre-parsed document from `parseEmailDocument`.
 * Returns sorted, deduplicated `{ startLine, endLine, kind }` entries.
 */
function computeEmailFoldingRanges(textOrParsed) {
  const parsed =
    typeof textOrParsed === 'string' ? parseEmailDocument(textOrParsed) : textOrParsed;

  if (!parsed || !Array.isArray(parsed.messages) || parsed.messages.length === 0) {
    return [];
  }

  const ranges = [];
  const seenStarts = new Set();

  function addRange(startLine, endLine, kind) {
    if (typeof startLine !== 'number' || typeof endLine !== 'number') {
      return;
    }
    if (endLine <= startLine) {
      return;
    }
    const key = `${kind}:${startLine}:${endLine}`;
    if (seenStarts.has(key)) {
      return;
    }
    seenStarts.add(key);
    ranges.push({ startLine, endLine, kind });
  }

  function collectPartRanges(part) {
    addRange(part.startLine, part.endLine, 'mime-part');
    if (part.headers.length > 0) {
      addRange(part.headerStartLine, part.headerEndLine, 'header');
    }
    for (const block of part.base64Blocks) {
      addRange(block.startLine, block.endLine, 'base64');
    }
    for (const child of part.children) {
      collectPartRanges(child);
    }
    if (part.embeddedMessage) {
      collectMessageRanges(part.embeddedMessage, false);
    }
  }

  function collectMessageRanges(message, includeEnvelope) {
    if (includeEnvelope && message.envelopeLine !== null) {
      addRange(message.startLine, message.endLine, 'mbox-message');
    }
    if (message.headers.length > 0) {
      addRange(message.headerStartLine, message.headerEndLine, 'header');
    }
    for (const block of message.base64Blocks) {
      addRange(block.startLine, block.endLine, 'base64');
    }
    for (const part of message.parts) {
      collectPartRanges(part);
    }
  }

  for (const message of parsed.messages) {
    collectMessageRanges(message, parsed.isMbox);
  }

  ranges.sort((a, b) => a.startLine - b.startLine || b.endLine - a.endLine);
  return ranges;
}

/**
 * Filter folding ranges by kind (`'header'`, `'mime-part'`, `'base64'`, `'mbox-message'`).
 */
function getFoldingRangesByKind(textOrParsed, kind) {
  return computeEmailFoldingRanges(textOrParsed).filter((r) => r.kind === kind);
}

module.exports = {
  computeEmailFoldingRanges,
  getFoldingRangesByKind,
};
