'use strict';

const test = require('node:test');
const assert = require('node:assert');
const hover = require('../lib/hover-previews');
const { isEmailEditor } = require('../lib/hover-controller');

// Minimal valid 1x1 transparent PNG (67 bytes)
const TINY_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// Minimal valid 1x1 GIF89a (35 bytes)
const TINY_GIF_B64 = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

// Minimal JPEG with SOI + SOF0 marker (width=16, height=12) + EOI
const TINY_JPEG_BYTES = Buffer.from([
  0xff, 0xd8, // SOI
  0xff, 0xc0, // SOF0
  0x00, 0x0b, // length = 11
  0x08, // precision
  0x00, 0x0c, // height = 12
  0x00, 0x10, // width = 16
  0x01, 0x01, 0x11, 0x00, // 1 component
  0xff, 0xd9, // EOI
]);
const TINY_JPEG_B64 = TINY_JPEG_BYTES.toString('base64');

test('Hover Previews: Base64 inline images (PNG, JPEG, GIF)', async (t) => {
  await t.test('renders inline PNG preview with dimensions and data URI', () => {
    const doc = [
      'Content-Type: image/png; name="dot.png"',
      'Content-Transfer-Encoding: base64',
      '',
      TINY_PNG_B64,
    ].join('\n');

    const res = hover.buildBase64Hover(doc, 3);
    assert.ok(res);
    assert.strictEqual(res.kind, 'base64-image');
    assert.strictEqual(res.mime, 'image/png');
    assert.strictEqual(res.width, 1);
    assert.strictEqual(res.height, 1);
    assert.ok(res.html.includes('image/png, 1×1 px'));
    assert.ok(res.html.includes(`<img class="language-eml-hover-img" src="data:image/png;base64,${TINY_PNG_B64}"`));
  });

  await t.test('renders inline GIF preview with dimensions', () => {
    const doc = ['Content-Transfer-Encoding: base64', '', TINY_GIF_B64].join('\n');
    const res = hover.buildBase64Hover(doc, 2);
    assert.ok(res);
    assert.strictEqual(res.kind, 'base64-image');
    assert.strictEqual(res.mime, 'image/gif');
    assert.strictEqual(res.width, 1);
    assert.strictEqual(res.height, 1);
    assert.ok(res.html.includes('data:image/gif;base64,'));
  });

  await t.test('renders inline JPEG preview with SOF0 dimensions', () => {
    const doc = ['Content-Transfer-Encoding: base64', '', TINY_JPEG_B64].join('\n');
    const res = hover.buildBase64Hover(doc, 2);
    assert.ok(res);
    assert.strictEqual(res.kind, 'base64-image');
    assert.strictEqual(res.mime, 'image/jpeg');
    assert.strictEqual(res.width, 16);
    assert.strictEqual(res.height, 12);
    assert.ok(res.html.includes('image/jpeg, 16×12 px'));
    assert.ok(res.html.includes('data:image/jpeg;base64,'));
  });
});

test('Hover Previews: Base64 decoded text and binary safeguard', async (t) => {
  await t.test('decodes Base64 text block capped at first 50 lines and escapes HTML', () => {
    const textLines = ['<script>alert("xss")</script>'];
    for (let i = 2; i <= 60; i += 1) {
      textLines.push(`Line ${i} content`);
    }
    const rawB64 = Buffer.from(textLines.join('\n'), 'utf8').toString('base64');
    const wrapped = rawB64.match(/.{1,76}/g).join('\n');
    const doc = ['Content-Type: text/plain; charset="utf-8"', 'Content-Transfer-Encoding: base64', '', wrapped].join(
      '\n'
    );

    const res = hover.buildBase64Hover(doc, 4);
    assert.ok(res);
    assert.strictEqual(res.kind, 'base64-text');
    assert.strictEqual(res.truncated, true);
    assert.strictEqual(res.truncatedCount, 10);
    assert.ok(res.html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
    assert.ok(!res.html.includes('<script>'));
    assert.ok(res.html.includes('10 more lines truncated'));
  });

  await t.test('detects preceding Content-Type charset (windows-1251) for Base64 text', () => {
    // "Коллеги, привет!" in windows-1251 bytes
    const win1251Bytes = Buffer.from([
      0xca, 0xee, 0xeb, 0xeb, 0xe5, 0xe3, 0xe8, 0x2c, 0x20, 0xef, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2, 0x21,
    ]);
    const doc = [
      'Content-Type: text/plain; charset="windows-1251"',
      'Content-Transfer-Encoding: base64',
      '',
      win1251Bytes.toString('base64'),
    ].join('\n');

    const res = hover.buildBase64Hover(doc, 3);
    assert.ok(res);
    assert.strictEqual(res.kind, 'base64-text');
    assert.strictEqual(res.decoded, 'Коллеги, привет!');
  });

  await t.test('flags binary Base64 payloads without rendering garbage text', () => {
    const binBytes = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0x01, 0x02, 0x03, 0x00, 0xff, 0xfe, 0xfd]);
    const doc = ['Content-Transfer-Encoding: base64', '', binBytes.toString('base64')].join('\n');

    const res = hover.buildBase64Hover(doc, 2);
    assert.ok(res);
    assert.strictEqual(res.kind, 'base64-binary');
    assert.ok(res.html.includes('Binary Base64 Payload'));
  });
});

test('Hover Previews: RFC 2047 encoded-words', async (t) => {
  await t.test('decodes single and adjacent encoded-words with charset metadata and escaping', () => {
    const line = 'Subject: =?utf-8?Q?=C2=A1Hola_se=C3=B1or!?= =?utf-8?B?IDx0YWc+?=';
    const res = hover.buildEncodedWordHover(line, 15);
    assert.ok(res);
    assert.strictEqual(res.kind, 'encoded-word');
    assert.strictEqual(res.decoded, '¡Hola señor! <tag>');
    assert.deepStrictEqual(res.charsets, ['utf-8 (Quoted-Printable)', 'utf-8 (Base64)']);
    assert.ok(res.html.includes('¡Hola señor! &lt;tag&gt;'));
    assert.ok(!res.html.includes('<tag>'));
  });

  await t.test('returns null when cursor is outside the encoded-word range', () => {
    const line = 'Subject: =?utf-8?B?6Z+p5a2Q?= plain suffix';
    assert.strictEqual(hover.buildEncodedWordHover(line, 2), null);
    assert.strictEqual(hover.buildEncodedWordHover(line, 35), null);
  });
});

test('Hover Previews: Local, UTC, and relative timestamps', async (t) => {
  const fixedNow = Date.parse('Mon, 15 Jun 2026 12:00:00 +0000');

  await t.test('parses Date: header RFC 5322 timestamp into Local, UTC, and relative time', () => {
    const line = 'Date: Mon, 15 Jun 2026 10:00:00 +0000';
    const res = hover.buildTimestampHover(line, 12, fixedNow);
    assert.ok(res);
    assert.strictEqual(res.kind, 'timestamp');
    assert.strictEqual(res.utcFormatted, '2026-06-15 10:00:00 UTC');
    assert.strictEqual(res.relative, '2 hours ago');
    assert.ok(res.html.includes('Local:'));
    assert.ok(res.html.includes('UTC:'));
    assert.ok(res.html.includes('2026-06-15 10:00:00 UTC'));
    assert.ok(res.html.includes('(2 hours ago)'));
  });

  await t.test('parses Received: header timestamp with timezone offset and future relative time', () => {
    const line = '        for <bob@example.org>; Mon, 15 Jun 2026 15:00:00 +0200 (CEST)';
    const res = hover.buildTimestampHover(line, 40, fixedNow);
    assert.ok(res);
    assert.strictEqual(res.utcFormatted, '2026-06-15 13:00:00 UTC');
    assert.strictEqual(res.relative, 'in 1 hour');
  });

  await t.test('parses MBOX asctime timestamp', () => {
    const line = 'From sender@example.com Mon Jun 15 10:00:00 2026';
    const res = hover.buildTimestampHover(line, 30, fixedNow);
    assert.ok(res);
    assert.strictEqual(res.kind, 'timestamp');
    assert.ok(res.utcFormatted.endsWith('UTC'));
  });
});

test('Hover Previews: unified buildHoverPreview and editor scope guard', async (t) => {
  await t.test('returns hover preview with buffer range for encoded-word, timestamp, and Base64', () => {
    const doc = [
      'Date: Mon, 15 Jun 2026 10:00:00 +0000',
      'Subject: =?utf-8?B?SGVsbG8gV29ybGQ=?=',
      'Content-Transfer-Encoding: base64',
      '',
      TINY_PNG_B64,
    ].join('\n');

    const ts = hover.buildHoverPreview(doc, 0, 10, { nowMs: Date.parse('Mon, 15 Jun 2026 10:05:00 +0000') });
    assert.strictEqual(ts.kind, 'timestamp');
    assert.strictEqual(ts.range.start.row, 0);

    const ew = hover.buildHoverPreview(doc, 1, 15);
    assert.strictEqual(ew.kind, 'encoded-word');
    assert.strictEqual(ew.range.start.row, 1);

    const img = hover.buildHoverPreview(doc, 4, 5);
    assert.strictEqual(img.kind, 'base64-image');
    assert.strictEqual(img.range.start.row, 4);
  });

  await t.test('isEmailEditor matches text.eml and text.eml.basic grammars only', () => {
    assert.strictEqual(isEmailEditor({ getGrammar: () => ({ scopeName: 'text.eml.basic' }) }), true);
    assert.strictEqual(isEmailEditor({ getGrammar: () => ({ scopeName: 'text.eml' }) }), true);
    assert.strictEqual(isEmailEditor({ getGrammar: () => ({ scopeName: 'source.js' }) }), false);
    assert.strictEqual(isEmailEditor(null), false);
  });
});

test('Hover Previews: ReDoS safety and linear-time performance (< 10ms)', async (t) => {
  await t.test('encoded-word hover executes in linear time on pathological unclosed input', () => {
    const pathological = 'Subject: =?utf-8?B?' + 'A'.repeat(50000);
    const start = process.hrtime.bigint();
    const res = hover.buildEncodedWordHover(pathological, 20);
    const ms = Number(process.hrtime.bigint() - start) / 1e6;

    assert.strictEqual(res, null);
    assert.ok(ms < 10.0, `Expected < 10ms, took ${ms.toFixed(3)}ms`);
  });

  await t.test('timestamp hover executes in linear time on long non-date header', () => {
    const pathological = 'Received: ' + 'Mon, 15 Jun '.repeat(2000);
    const start = process.hrtime.bigint();
    const res = hover.buildTimestampHover(pathological, 20);
    const ms = Number(process.hrtime.bigint() - start) / 1e6;

    assert.strictEqual(res, null);
    assert.ok(ms < 10.0, `Expected < 10ms, took ${ms.toFixed(3)}ms`);
  });
});
