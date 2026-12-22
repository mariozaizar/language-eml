'use strict';

const path = require('node:path');
const { parseEmailDocument } = require('./email-parser');
const { scanWorkspaceMessageIds, normalizeMessageId } = require('./message-id-lookup');

function truncate(value, maxLen = 70) {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) {
    return trimmed;
  }
  return `${trimmed.slice(0, maxLen - 1)}…`;
}

function buildPartEntries(part, depth, entries) {
  const isMultipart = part.contentType.startsWith('multipart/');
  const name = part.isAttachment
    ? part.filename
      ? `Attachment: ${part.filename}`
      : `Attachment: ${part.contentType}`
    : isMultipart
      ? `Multipart: ${part.contentType}`
      : `Part: ${part.contentType}`;
  const detail = part.isAttachment && part.filename ? part.contentType : '';
  const tag = part.isAttachment ? 'attachment' : isMultipart ? 'multipart' : 'part';

  entries.push({
    name,
    detail,
    tag,
    depth,
    line: part.startLine,
    endLine: part.endLine,
  });

  for (const child of part.children) {
    buildPartEntries(child, depth + 1, entries);
  }

  if (part.embeddedMessage) {
    buildMessageEntries(part.embeddedMessage, depth + 1, false, entries);
  }
}

function buildMessageEntries(message, depth, includeEnvelope, entries) {
  if (includeEnvelope) {
    const label = message.subject
      ? `Message ${message.index + 1}: ${truncate(message.subject, 60)}`
      : `Message ${message.index + 1}`;
    const detail = message.from ? truncate(message.from, 60) : message.envelopeSender || '';
    entries.push({
      name: label,
      detail,
      tag: 'message',
      depth,
      line: message.startLine,
      endLine: message.endLine,
    });
  }

  const childDepth = includeEnvelope ? depth + 1 : depth;

  if (message.headers.length > 0) {
    entries.push({
      name: 'Header Section',
      detail: `${message.headers.length} headers`,
      tag: 'headers',
      depth: childDepth,
      line: message.headerStartLine,
      endLine: message.headerEndLine,
    });
  }

  if (message.messageId && message.messageIdLine !== null) {
    entries.push({
      name: `Message-ID: <${message.messageId}>`,
      detail: '',
      tag: 'message-id',
      depth: childDepth,
      line: message.messageIdLine,
      endLine: message.messageIdLine,
    });
  }

  if (message.parts.length > 0) {
    for (const part of message.parts) {
      buildPartEntries(part, childDepth, entries);
    }
  } else if (message.bodyStartLine !== null && message.bodyStartLine <= message.endLine) {
    const name = message.isAttachment
      ? message.filename
        ? `Attachment: ${message.filename}`
        : `Attachment: ${message.contentType}`
      : `Part: ${message.contentType}`;
    const detail = message.isAttachment && message.filename ? message.contentType : '';
    const tag = message.isAttachment ? 'attachment' : 'part';
    entries.push({
      name,
      detail,
      tag,
      depth: childDepth,
      line: message.bodyStartLine,
      endLine: message.endLine,
    });
  }
}

/**
 * Build a structured outline for an email or MBOX document covering
 * MBOX envelopes, Header Sections, Message-IDs, MIME parts, embedded
 * `message/rfc822` messages, and attachments.
 */
function buildEmailOutline(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }

  const parsed = parseEmailDocument(text);
  if (parsed.messages.length === 0) {
    return [];
  }

  const entries = [];
  const includeEnvelope = parsed.isMbox || parsed.messages.length > 1;

  for (const msg of parsed.messages) {
    buildMessageEntries(msg, 0, includeEnvelope, entries);
  }

  return entries;
}

/**
 * Convert outline entries into Pulsar `symbols-view` (`symbol.provider` 1.0.0)
 * symbol objects.
 */
function toPulsarFileSymbols(entries, options = {}) {
  const { filePath = null, PointCtor = null } = options;
  const directory = filePath ? path.dirname(filePath) : undefined;
  const file = filePath ? path.basename(filePath) : undefined;

  return entries.map((entry) => {
    const position = PointCtor ? new PointCtor(entry.line, 0) : { row: entry.line, column: 0 };
    const indent = entry.depth > 0 ? `${'  '.repeat(entry.depth)}` : '';
    return {
      name: `${indent}${entry.name}`,
      position,
      context: entry.detail || undefined,
      tag: entry.tag,
      directory,
      file,
    };
  });
}

function isEmailEditor(editor) {
  if (!editor || typeof editor.getGrammar !== 'function') {
    return false;
  }
  const grammar = editor.getGrammar();
  if (!grammar || typeof grammar.scopeName !== 'string') {
    return false;
  }
  return grammar.scopeName === 'text.eml' || grammar.scopeName.startsWith('text.eml.');
}

/**
 * Pulsar `symbol.provider` (v1.0.0) implementation for `symbols-view`.
 *
 * - File symbols (`Cmd+R` / `Ctrl+R`): returns message outline (MBOX envelopes,
 *   Header Section, Message-ID, MIME parts, attachments).
 * - Project symbols (`Cmd+Shift+R` / `Ctrl+Shift+R`) & Go to Declaration
 *   (`Alt+Cmd+Down`): resolves cross-file `Message-ID` headers across project folders.
 */
class EmailSymbolProvider {
  constructor(options = {}) {
    this.packageName = 'language-eml';
    this.name = 'Email';
    this.isExclusive = true;
    this.PointCtor = options.PointCtor || null;
    this.getProjectPaths = options.getProjectPaths || null;
  }

  canProvideSymbols(meta) {
    if (!meta) {
      return false;
    }

    const { editor, type } = meta;
    if (type === 'project' || type === 'project-find') {
      return isEmailEditor(editor) ? 1 : 0.5;
    }

    return isEmailEditor(editor) ? 1 : false;
  }

  async getSymbols(meta) {
    if (!meta) {
      return [];
    }

    const { editor, type, signal, word } = meta;
    if (signal && signal.aborted) {
      return null;
    }

    if (type === 'project' || type === 'project-find') {
      const rootDirs =
        typeof this.getProjectPaths === 'function'
          ? this.getProjectPaths()
          : typeof atom !== 'undefined' && atom.project && typeof atom.project.getPaths === 'function'
            ? atom.project.getPaths()
            : [];

      const scanOpts = { signal };
      if (type === 'project-find' && typeof word === 'string' && word.trim().length > 0) {
        scanOpts.targetMessageId = normalizeMessageId(word);
      }

      const matches = scanWorkspaceMessageIds(rootDirs, scanOpts);
      return matches.map((match) => ({
        name: `<${match.messageId}>`,
        context: match.subject ? truncate(match.subject, 60) : 'Message-ID',
        tag: 'message-id',
        directory: match.directory,
        file: match.relativePath,
        position: this.PointCtor
          ? new this.PointCtor(match.line, match.column)
          : { row: match.line, column: match.column },
      }));
    }

    if (!editor || typeof editor.getText !== 'function') {
      return [];
    }

    const entries = buildEmailOutline(editor.getText());
    const filePath = typeof editor.getPath === 'function' ? editor.getPath() : null;
    return toPulsarFileSymbols(entries, { filePath, PointCtor: this.PointCtor });
  }
}

module.exports = {
  buildEmailOutline,
  toPulsarFileSymbols,
  EmailSymbolProvider,
  isEmailEditor,
};
