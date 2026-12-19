'use strict';

const { parseEmailDocument } = require('./email-parser');

/**
 * Pure context-aware email comment toggling helpers:
 * - Inside RFC 5322 / MIME header blocks: toggles `( ... )` comments
 * - Inside message bodies: toggles `> ` reply quotes
 */

const HEADER_LINE_RE = /^([A-Za-z0-9-]+:[ \t]*)(.*)$/;
const INDENTED_LINE_RE = /^([ \t]+)(.*)$/;
const REPLY_QUOTE_RE = /^([ \t]*)>[ \t]?/;

function unwrapOrWrapParens(text) {
  const trimmed = text.trim();
  if (trimmed === '') {
    return '( )';
  }
  if (trimmed.startsWith('(') && trimmed.endsWith(')') && trimmed.length >= 2) {
    const inner = trimmed.slice(1, -1);
    return inner.startsWith(' ') && inner.endsWith(' ') && inner.length >= 2
      ? inner.slice(1, -1)
      : inner.trim();
  }
  return `( ${trimmed} )`;
}

/**
 * Toggle RFC 5322 `( ... )` comment on a single header line or folded
 * continuation line, preserving the header key or leading indentation.
 */
function toggleHeaderCommentOnLine(lineText) {
  const headerMatch = HEADER_LINE_RE.exec(lineText);
  if (headerMatch) {
    const prefix = headerMatch[1];
    const value = headerMatch[2];
    const sep = prefix.endsWith(':') ? ' ' : '';
    return `${prefix}${sep}${unwrapOrWrapParens(value)}`;
  }

  const indentMatch = INDENTED_LINE_RE.exec(lineText);
  if (indentMatch) {
    const indent = indentMatch[1];
    const rest = indentMatch[2];
    return `${indent}${unwrapOrWrapParens(rest)}`;
  }

  return unwrapOrWrapParens(lineText);
}

/**
 * Toggle RFC 5322 `( ... )` comment around an explicit selection inside a
 * header block, preserving surrounding whitespace.
 */
function toggleHeaderCommentSelection(selectedText) {
  const leadingMatch = /^\s*/.exec(selectedText);
  const trailingMatch = /\s*$/.exec(selectedText);
  const leading = leadingMatch ? leadingMatch[0] : '';
  const trailing = trailingMatch ? trailingMatch[0] : '';
  const core = selectedText.slice(leading.length, selectedText.length - trailing.length);
  return `${leading}${unwrapOrWrapParens(core)}${trailing}`;
}

/**
 * Toggle `> ` reply quote on a single message body line.
 */
function toggleReplyQuoteOnLine(lineText) {
  if (REPLY_QUOTE_RE.test(lineText)) {
    return lineText.replace(REPLY_QUOTE_RE, '$1');
  }
  return lineText.length === 0 ? '>' : `> ${lineText}`;
}

/**
 * Returns true if the given 0-based line number falls inside any header block
 * (either top-level message headers or MIME part headers).
 */
function isLineInHeaderBlock(parsedDoc, lineNumber) {
  if (!parsedDoc || !Array.isArray(parsedDoc.headerRanges)) {
    return false;
  }
  return parsedDoc.headerRanges.some(
    (range) => lineNumber >= range.startLine && lineNumber <= range.endLine
  );
}

/**
 * Context-aware toggle for a line range (or explicit single-line header selection).
 * Returns `{ mode: 'header-selection' | 'header-lines' | 'reply-quote', text }`.
 */
function toggleEmailComment(documentText, startRow, endRow, selectedText = '') {
  const lines = documentText.replace(/\r\n/g, '\n').split('\n');
  const safeStart = Math.max(0, Math.min(startRow, Math.max(0, lines.length - 1)));
  const safeEnd = Math.max(safeStart, Math.min(endRow, Math.max(0, lines.length - 1)));
  const parsed = parseEmailDocument(documentText);
  const inHeader = isLineInHeaderBlock(parsed, safeStart);

  if (inHeader && selectedText && safeStart === safeEnd) {
    return {
      mode: 'header-selection',
      text: toggleHeaderCommentSelection(selectedText),
    };
  }

  const targetLines = lines.slice(safeStart, safeEnd + 1);
  if (inHeader) {
    return {
      mode: 'header-lines',
      text: targetLines.map(toggleHeaderCommentOnLine).join('\n'),
    };
  }

  // Body lines: if every non-empty line is already quoted, unquote all; else quote all
  const nonEmpty = targetLines.filter((l) => l.trim().length > 0);
  const allQuoted = nonEmpty.length > 0 && nonEmpty.every((l) => REPLY_QUOTE_RE.test(l));
  const updated = targetLines.map((line) => {
    if (allQuoted) {
      return REPLY_QUOTE_RE.test(line) ? line.replace(REPLY_QUOTE_RE, '$1') : line;
    }
    return line.length === 0 ? '>' : `> ${line}`;
  });

  return {
    mode: 'reply-quote',
    text: updated.join('\n'),
  };
}

module.exports = {
  toggleHeaderCommentOnLine,
  toggleHeaderCommentSelection,
  toggleReplyQuoteOnLine,
  isLineInHeaderBlock,
  toggleEmailComment,
};
