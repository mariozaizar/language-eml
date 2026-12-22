'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseEmailDocument } = require('./email-parser');

const EMAIL_EXTENSIONS = new Set(['.eml', '.msg', '.mbx', '.mbox', '.mboxz']);
const MBOX_EXTENSIONS = new Set(['.mbx', '.mbox', '.mboxz']);
const IGNORED_DIRS = new Set(['node_modules', '.git', '.hg', '.svn', 'dist', 'build']);

const MAX_WORKSPACE_FILES = 500;
const MAX_SCAN_BYTES = 256 * 1024; // 256 KB cap for single-message files

// Strictly linear-time regex for angle-bracketed Message-IDs (no nested quantifiers)
const MESSAGE_ID_TOKEN_RE = /<([^<>\s@]+@[^<>\s@]+)>/g;

/**
 * Normalize a Message-ID string by stripping optional surrounding angle brackets
 * and lowercasing for case-insensitive matching.
 */
function normalizeMessageId(raw) {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  const unwrapped =
    trimmed.startsWith('<') && trimmed.endsWith('>') ? trimmed.slice(1, -1).trim() : trimmed;
  return unwrapped.toLowerCase();
}

/**
 * Extract the Message-ID token at (or nearest to) `column` on `lineText`.
 * Returns `{ messageId, startColumn, endColumn }` or `null`.
 */
function extractMessageIdAtPosition(lineText, column = 0) {
  if (typeof lineText !== 'string' || lineText.length === 0) {
    return null;
  }

  const col = Math.max(0, Math.min(column, lineText.length));
  MESSAGE_ID_TOKEN_RE.lastIndex = 0;

  let firstMatch = null;
  let match;
  while ((match = MESSAGE_ID_TOKEN_RE.exec(lineText)) !== null) {
    const startColumn = match.index;
    const endColumn = match.index + match[0].length;
    const candidate = {
      messageId: match[1],
      startColumn,
      endColumn,
    };

    if (col >= startColumn && col <= endColumn) {
      return candidate;
    }

    if (!firstMatch) {
      firstMatch = candidate;
    }
  }

  // If the cursor is anywhere on an In-Reply-To / References / Message-ID header line,
  // fall back to the first Message-ID on that line for convenience.
  if (firstMatch && /^(?:in-reply-to|references|message-id):/i.test(lineText.trimStart())) {
    return firstMatch;
  }

  return null;
}

/**
 * Extract all `Message-ID:` header definitions from an email or MBOX document.
 * Returns an array of `{ messageId, line, column, subject }`.
 */
function extractMessageIdsFromDocument(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }

  const parsed = parseEmailDocument(text);
  const results = [];

  for (const msg of parsed.messages) {
    if (msg.messageId && msg.messageIdLine !== null) {
      const header = msg.headers.find((h) => h.normalizedName === 'message-id');
      results.push({
        messageId: msg.messageId,
        line: msg.messageIdLine,
        column: header ? header.valueStartColumn : 0,
        subject: msg.subject || null,
      });
    }
  }

  return results;
}

/**
 * Recursively collect email files under `rootDirs`, capped at `maxFiles`.
 */
function collectEmailFiles(rootDirs, maxFiles = MAX_WORKSPACE_FILES) {
  const collected = [];
  if (!Array.isArray(rootDirs) || rootDirs.length === 0) {
    return collected;
  }

  const visited = new Set();

  function walk(dir, rootDir) {
    if (collected.length >= maxFiles) {
      return;
    }
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (collected.length >= maxFiles) {
        break;
      }
      if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name)) {
        continue;
      }

      const fullPath = path.join(dir, entry.name);
      if (visited.has(fullPath)) {
        continue;
      }
      visited.add(fullPath);

      if (entry.isDirectory()) {
        walk(fullPath, rootDir);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (EMAIL_EXTENSIONS.has(ext)) {
          collected.push({ filePath: fullPath, directory: rootDir, ext });
        }
      }
    }
  }

  for (const rootDir of rootDirs) {
    if (typeof rootDir === 'string' && rootDir.length > 0) {
      walk(rootDir, rootDir);
    }
  }

  return collected;
}

function readEmailFileForScan(filePath, ext) {
  try {
    if (MBOX_EXTENSIONS.has(ext)) {
      return fs.readFileSync(filePath, 'utf8');
    }

    const fd = fs.openSync(filePath, 'r');
    try {
      const stat = fs.fstatSync(fd);
      const bytesToRead = Math.min(stat.size, MAX_SCAN_BYTES);
      const buf = Buffer.alloc(bytesToRead);
      const read = fs.readSync(fd, buf, 0, bytesToRead, 0);
      return buf.subarray(0, read).toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return null;
  }
}

/**
 * Scan workspace directories for all `Message-ID:` headers.
 * Optionally filter by `query` (substring match on Message-ID or Subject) or
 * exact normalized `targetMessageId`.
 */
function scanWorkspaceMessageIds(rootDirs, options = {}) {
  const {
    query = '',
    targetMessageId = null,
    maxFiles = MAX_WORKSPACE_FILES,
    signal = null,
  } = options;

  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const normalizedTarget = targetMessageId ? normalizeMessageId(targetMessageId) : null;
  const files = collectEmailFiles(rootDirs, maxFiles);
  const matches = [];

  for (const { filePath, directory, ext } of files) {
    if (signal && signal.aborted) {
      break;
    }

    const text = readEmailFileForScan(filePath, ext);
    if (!text) {
      continue;
    }

    const entries = extractMessageIdsFromDocument(text);
    for (const entry of entries) {
      if (normalizedTarget !== null) {
        if (normalizeMessageId(entry.messageId) !== normalizedTarget) {
          continue;
        }
      } else if (normalizedQuery.length > 0) {
        const idMatch = entry.messageId.toLowerCase().includes(normalizedQuery);
        const subjectMatch =
          entry.subject !== null && entry.subject.toLowerCase().includes(normalizedQuery);
        if (!idMatch && !subjectMatch) {
          continue;
        }
      }

      matches.push({
        filePath,
        directory,
        relativePath: path.relative(directory, filePath),
        messageId: entry.messageId,
        line: entry.line,
        column: entry.column,
        subject: entry.subject,
      });
    }
  }

  return matches;
}

/**
 * Find matching locations for a target Message-ID, checking the current document
 * first (for multi-message MBOX archives) and then workspace files.
 */
function findMessageIdMatches(targetId, options = {}) {
  const normalizedTarget = normalizeMessageId(targetId);
  if (!normalizedTarget) {
    return [];
  }

  const {
    currentText = null,
    currentFilePath = null,
    rootDirs = [],
    maxFiles = MAX_WORKSPACE_FILES,
    signal = null,
  } = options;

  const results = [];
  const seenKeys = new Set();

  if (typeof currentText === 'string' && currentText.length > 0) {
    const localEntries = extractMessageIdsFromDocument(currentText);
    for (const entry of localEntries) {
      if (normalizeMessageId(entry.messageId) === normalizedTarget) {
        const key = `${currentFilePath || '<current>'}:${entry.line}`;
        seenKeys.add(key);
        results.push({
          filePath: currentFilePath,
          directory: currentFilePath ? path.dirname(currentFilePath) : null,
          relativePath: currentFilePath ? path.basename(currentFilePath) : '<current>',
          messageId: entry.messageId,
          line: entry.line,
          column: entry.column,
          subject: entry.subject,
          isCurrentFile: true,
        });
      }
    }
  }

  const workspaceMatches = scanWorkspaceMessageIds(rootDirs, {
    targetMessageId: normalizedTarget,
    maxFiles,
    signal,
  });

  for (const match of workspaceMatches) {
    const key = `${match.filePath}:${match.line}`;
    if (seenKeys.has(key)) {
      continue;
    }
    seenKeys.add(key);
    results.push({
      ...match,
      isCurrentFile: false,
    });
  }

  return results;
}

module.exports = {
  EMAIL_EXTENSIONS,
  MAX_WORKSPACE_FILES,
  MAX_SCAN_BYTES,
  normalizeMessageId,
  extractMessageIdAtPosition,
  extractMessageIdsFromDocument,
  collectEmailFiles,
  scanWorkspaceMessageIds,
  findMessageIdMatches,
};
