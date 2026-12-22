'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const outline = require('../lib/outline');
const lookup = require('../lib/message-id-lookup');
const folding = require('../lib/folding');
const templates = require('../lib/templates');
const { parseEmailDocument } = require('../lib/email-parser');

const FIXTURES_DIR = path.join(__dirname, 'fixtures', 'emails');

function readFixture(...segments) {
  return fs.readFileSync(path.join(FIXTURES_DIR, ...segments), 'utf8');
}

test('Message Outline & Pulsar symbol.provider (lib/outline.js)', async (t) => {
  await t.test('builds outline for nested multipart email with attachments and embedded rfc822', () => {
    const text = readFixture('attachments', 'text_attachments.eml');
    const entries = outline.buildEmailOutline(text);

    assert.ok(entries.some((e) => e.name === 'Header Section' && e.tag === 'headers'));
    assert.ok(
      entries.some(
        (e) =>
          e.name === 'Message-ID: <text-attachments-fixture-001@example.com>' &&
          e.tag === 'message-id'
      )
    );
    assert.ok(entries.some((e) => e.name === 'Attachment: forwarded_email.eml'));
    assert.ok(entries.some((e) => e.name === 'Attachment: invite.ics'));
    assert.ok(entries.some((e) => e.name === 'Attachment: fix.patch'));
    // Embedded message/rfc822 headers appear nested under the forwarded part
    assert.ok(
      entries.some((e) => e.name === 'Header Section' && e.depth > 0),
      'Expected nested Header Section for embedded message/rfc822'
    );
  });

  await t.test('builds outline for multi-message MBOX archive with envelopes', () => {
    const text = readFixture('formats', 'unix_mailbox.mbox');
    const entries = outline.buildEmailOutline(text);

    const envelopes = entries.filter((e) => e.tag === 'message');
    assert.strictEqual(envelopes.length, 2, 'Expected 2 MBOX message envelopes');
    assert.match(envelopes[0].name, /^Message 1:/);
    assert.match(envelopes[1].name, /^Message 2:/);
    assert.ok(entries.some((e) => e.name === 'Attachment: latency_summary.csv'));
  });

  await t.test('EmailSymbolProvider serves file, project, and project-find symbols', async () => {
    const text = readFixture('formats', 'unix_mailbox.mbox');
    const mockEditor = {
      getGrammar: () => ({ scopeName: 'text.eml.basic' }),
      getText: () => text,
      getPath: () => path.join(FIXTURES_DIR, 'formats', 'unix_mailbox.mbox'),
    };
    const nonEmailEditor = {
      getGrammar: () => ({ scopeName: 'source.js' }),
      getText: () => 'const x = 1;',
      getPath: () => '/tmp/test.js',
    };

    const provider = new outline.EmailSymbolProvider({
      getProjectPaths: () => [FIXTURES_DIR],
    });

    assert.strictEqual(provider.canProvideSymbols({ editor: mockEditor, type: 'file' }), 1);
    assert.strictEqual(provider.canProvideSymbols({ editor: nonEmailEditor, type: 'file' }), false);
    assert.strictEqual(provider.canProvideSymbols({ editor: mockEditor, type: 'project' }), 1);

    const fileSymbols = await provider.getSymbols({ editor: mockEditor, type: 'file' });
    assert.ok(fileSymbols.length >= 4, 'Expected file outline symbols');
    assert.strictEqual(fileSymbols[0].position.row, 0);

    const projectSymbols = await provider.getSymbols({ editor: mockEditor, type: 'project' });
    assert.ok(
      projectSymbols.some((s) => s.name === '<mbox-incident-101@example.com>'),
      'Expected workspace Message-ID symbols from fixtures'
    );

    const findSymbols = await provider.getSymbols({
      editor: mockEditor,
      type: 'project-find',
      word: '<mbox-incident-101@example.com>',
    });
    assert.ok(findSymbols.length >= 1, 'Expected exact project-find match');
    assert.strictEqual(findSymbols[0].name, '<mbox-incident-101@example.com>');

    const controller = new AbortController();
    controller.abort();
    const aborted = await provider.getSymbols({
      editor: mockEditor,
      type: 'file',
      signal: controller.signal,
    });
    assert.strictEqual(aborted, null);
  });

  await t.test('package.json registers symbol.provider v1.0.0 service', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
    assert.strictEqual(
      pkg.providedServices['symbol.provider'].versions['1.0.0'],
      'provideSymbolProvider'
    );
  });
});

test('Cross-file Message-ID lookup (lib/message-id-lookup.js)', async (t) => {
  await t.test('extractMessageIdAtPosition resolves token under cursor and header fallback', () => {
    const line = 'References: <first-id@example.com> <second-id@example.org>';
    const first = lookup.extractMessageIdAtPosition(line, 18);
    assert.ok(first);
    assert.strictEqual(first.messageId, 'first-id@example.com');

    const second = lookup.extractMessageIdAtPosition(line, 42);
    assert.ok(second);
    assert.strictEqual(second.messageId, 'second-id@example.org');

    // Cursor on header name falls back to first ID on the line
    const fallback = lookup.extractMessageIdAtPosition(line, 3);
    assert.ok(fallback);
    assert.strictEqual(fallback.messageId, 'first-id@example.com');

    assert.strictEqual(lookup.extractMessageIdAtPosition('Subject: No IDs here', 5), null);
  });

  await t.test('finds Message-ID within multi-message MBOX and across workspace files', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'language-eml-lookup-'));
    try {
      const parentFile = path.join(tmpDir, 'parent.eml');
      const replyFile = path.join(tmpDir, 'reply.eml');

      fs.writeFileSync(
        parentFile,
        'From: alice@example.com\nSubject: Original Thread\nMessage-ID: <thread-root-42@example.com>\n\nHello!\n',
        'utf8'
      );
      const replyText =
        'From: bob@example.com\nSubject: Re: Original Thread\nMessage-ID: <thread-reply-43@example.com>\nIn-Reply-To: <thread-root-42@example.com>\n\nReply!\n';
      fs.writeFileSync(replyFile, replyText, 'utf8');

      const matches = lookup.findMessageIdMatches('<thread-root-42@example.com>', {
        currentText: replyText,
        currentFilePath: replyFile,
        rootDirs: [tmpDir],
      });

      assert.strictEqual(matches.length, 1);
      assert.strictEqual(matches[0].filePath, parentFile);
      assert.strictEqual(matches[0].line, 2);
      assert.strictEqual(matches[0].isCurrentFile, false);

      // In-file MBOX lookup
      const mboxText = readFixture('formats', 'unix_mailbox.mbox');
      const mboxMatches = lookup.findMessageIdMatches('mbox-incident-101@example.com', {
        currentText: mboxText,
        currentFilePath: path.join(FIXTURES_DIR, 'formats', 'unix_mailbox.mbox'),
        rootDirs: [],
      });
      assert.strictEqual(mboxMatches.length, 1);
      assert.strictEqual(mboxMatches[0].isCurrentFile, true);
      assert.strictEqual(mboxMatches[0].line, 9);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

test('Code Folding ranges (lib/folding.js)', async (t) => {
  await t.test('computes header, MIME part, and Base64 folding ranges', () => {
    const text = readFixture('headers', 'code_folding.eml');
    const all = folding.computeEmailFoldingRanges(text);

    const headers = all.filter((r) => r.kind === 'header');
    const parts = all.filter((r) => r.kind === 'mime-part');
    const base64 = all.filter((r) => r.kind === 'base64');

    assert.ok(headers.length >= 1, 'Expected at least 1 foldable header block');
    assert.ok(parts.length >= 2, 'Expected foldable MIME parts');
    assert.ok(base64.length >= 1, 'Expected foldable Base64 block');
    for (const r of all) {
      assert.ok(r.endLine > r.startLine, 'Every folding range must span at least 2 lines');
    }
  });

  await t.test('computes MBOX message folding ranges and filters by kind', () => {
    const text = readFixture('formats', 'unix_mailbox.mbox');
    const mboxRanges = folding.getFoldingRangesByKind(text, 'mbox-message');
    assert.strictEqual(mboxRanges.length, 2, 'Expected 2 foldable MBOX messages');
    assert.strictEqual(mboxRanges[0].startLine, 0);
  });
});

test('Navigation & Folding ReDoS safety (< 10ms)', async (t) => {
  await t.test('extractMessageIdAtPosition runs in linear time on pathological unclosed input', () => {
    const pathological = 'References: ' + '<'.repeat(50000) + 'a@b.com';
    const start = process.hrtime.bigint();
    lookup.extractMessageIdAtPosition(pathological, 100);
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    assert.ok(ms < 10.0, `Expected < 10ms, took ${ms.toFixed(3)}ms`);
  });

  await t.test('buildEmailOutline and computeEmailFoldingRanges run in linear time on large body', () => {
    const largeDoc =
      'From: a@example.com\nSubject: Large\nMessage-ID: <large@example.com>\n\n' +
      'QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVo=\n'.repeat(2000);
    const start = process.hrtime.bigint();
    outline.buildEmailOutline(largeDoc);
    folding.computeEmailFoldingRanges(largeDoc);
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    assert.ok(ms < 50.0, `Expected fast parse/outline/folding, took ${ms.toFixed(3)}ms`);
  });
});

test('Email Templates (lib/templates.js)', async (t) => {
  const fixedDate = new Date('2026-12-21T19:08:04Z');

  await t.test('formats RFC 5322 UTC Date header accurately', () => {
    assert.strictEqual(
      templates.formatRfc5322Date(fixedDate),
      'Mon, 21 Dec 2026 19:08:04 +0000'
    );
  });

  await t.test('generates valid Plain-Text, HTML, and Multipart templates', () => {
    const plain = templates.buildEmailTemplate('plain', fixedDate);
    const html = templates.buildEmailTemplate('html', fixedDate);
    const multi = templates.buildEmailTemplate('multipart', fixedDate);

    assert.ok(plain && plain.includes('Content-Type: text/plain; charset="UTF-8"'));
    assert.ok(html && html.includes('Content-Type: text/html; charset="UTF-8"'));
    assert.ok(multi && multi.includes('Content-Type: multipart/mixed; boundary="mixed-boundary"'));

    const parsedMulti = parseEmailDocument(multi);
    assert.strictEqual(parsedMulti.messages.length, 1);
    assert.strictEqual(parsedMulti.messages[0].parts.length, 2);
    assert.strictEqual(parsedMulti.messages[0].parts[1].filename, 'note.txt');
    assert.strictEqual(templates.buildEmailTemplate('unknown'), null);
  });
});
