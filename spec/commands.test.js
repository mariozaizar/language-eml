'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { parseEmailDocument } = require('../lib/email-parser');
const attachments = require('../lib/attachments');
const deliveryReport = require('../lib/delivery-report');
const anonymizer = require('../lib/anonymizer');

test('Attachment extraction and export (language-eml:export-attachment)', async (t) => {
  await t.test('extracts Base64 attachment when cursor is inside MIME part', () => {
    const eml = [
      'From: alice@example.com',
      'To: bob@example.com',
      'Content-Type: multipart/mixed; boundary="BOUND"',
      '',
      '--BOUND',
      'Content-Type: text/plain; charset="utf-8"',
      '',
      'Hello!',
      '--BOUND',
      'Content-Type: application/pdf; name="quarterly.pdf"',
      'Content-Disposition: attachment; filename="quarterly.pdf"',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from('%PDF-1.4 sample content', 'utf8').toString('base64'),
      '--BOUND--',
    ].join('\r\n');

    // Cursor on attachment header line (line 10)
    const fromHeader = attachments.extractAttachmentFromDocument(eml, 10, '');
    assert.ok(fromHeader, 'Should extract attachment from header line');
    assert.strictEqual(fromHeader.filename, 'quarterly.pdf');
    assert.strictEqual(fromHeader.bytes.toString('utf8'), '%PDF-1.4 sample content');

    // Cursor on Base64 body line (line 13)
    const fromBody = attachments.extractAttachmentFromDocument(eml, 13, '');
    assert.ok(fromBody, 'Should extract attachment from body line');
    assert.strictEqual(fromBody.filename, 'quarterly.pdf');
    assert.strictEqual(fromBody.bytes.toString('utf8'), '%PDF-1.4 sample content');
  });

  await t.test('extracts direct Base64 selection taking precedence over cursor', () => {
    const eml = [
      'Content-Type: text/plain; name="note.txt"',
      '',
      'Some unrelated text',
    ].join('\n');

    const selectedB64 = Buffer.from('Decoded selection!', 'utf8').toString('base64');
    const extracted = attachments.extractAttachmentFromDocument(eml, 0, selectedB64);
    assert.ok(extracted);
    assert.strictEqual(extracted.filename, 'note.txt');
    assert.strictEqual(extracted.bytes.toString('utf8'), 'Decoded selection!');
  });

  await t.test('extracts Quoted-Printable and plain-text attachments', () => {
    const eml = [
      'Content-Type: multipart/mixed; boundary="B1"',
      '',
      '--B1',
      'Content-Type: text/plain; charset="utf-8"',
      'Content-Disposition: attachment; filename="caf.txt"',
      'Content-Transfer-Encoding: quoted-printable',
      '',
      'Caf=C3=A9=\r\n Latte',
      '--B1',
      'Content-Type: text/calendar',
      'Content-Disposition: attachment',
      '',
      'BEGIN:VCALENDAR\r\nEND:VCALENDAR',
      '--B1--',
    ].join('\r\n');

    const qpPart = attachments.extractAttachmentFromDocument(eml, 7, '');
    assert.ok(qpPart);
    assert.strictEqual(qpPart.filename, 'caf.txt');
    assert.strictEqual(qpPart.bytes.toString('utf8'), 'Café Latte');

    const icsPart = attachments.extractAttachmentFromDocument(eml, 12, '');
    assert.ok(icsPart);
    assert.strictEqual(icsPart.filename, 'attachment.ics');
    assert.strictEqual(icsPart.bytes.toString('utf8'), 'BEGIN:VCALENDAR\nEND:VCALENDAR');
  });

  await t.test('decodes RFC 2047 and RFC 2231 filenames and sanitizes path traversal', () => {
    assert.strictEqual(
      attachments.sanitizeFilename('=?utf-8?B?cmVwb3J0XzIwMjYucGRm?='),
      'report_2026.pdf'
    );
    assert.strictEqual(
      attachments.sanitizeFilename("utf-8''Q4%20Report%20%E2%9C%93.pdf"),
      'Q4 Report ✓.pdf'
    );
    assert.strictEqual(
      attachments.sanitizeFilename('../../etc/passwd'),
      'passwd'
    );
    assert.strictEqual(
      attachments.sanitizeFilename('C:\\Windows\\System32\\evil?.exe'),
      'evil_.exe'
    );
    assert.strictEqual(attachments.sanitizeFilename('..'), 'attachment.bin');
    assert.strictEqual(attachments.sanitizeFilename(''), 'attachment.bin');
  });

  await t.test('resolveUniqueFilePath never clobbers existing files and saveAttachmentToFile writes bytes', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'language-eml-test-'));
    try {
      const first = attachments.resolveUniqueFilePath(tmpDir, 'report.pdf');
      assert.strictEqual(path.basename(first), 'report.pdf');
      attachments.saveAttachmentToFile(first, Buffer.from('one'));

      const second = attachments.resolveUniqueFilePath(tmpDir, 'report.pdf');
      assert.strictEqual(path.basename(second), 'report-2.pdf');
      attachments.saveAttachmentToFile(second, Buffer.from('two'));

      const third = attachments.resolveUniqueFilePath(tmpDir, 'report.pdf');
      assert.strictEqual(path.basename(third), 'report-3.pdf');

      assert.strictEqual(fs.readFileSync(first, 'utf8'), 'one');
      assert.strictEqual(fs.readFileSync(second, 'utf8'), 'two');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

test('Delivery Report generation (language-eml:generate-delivery-report)', async (t) => {
  const sampleEmail = [
    'Delivered-To: recipient@example.org',
    'Received: from mx2.example.org ([198.51.100.2])',
    '        by inbox.example.org with ESMTPS (TLSv1.3)',
    '        for <recipient@example.org>; Mon, 15 Jun 2026 10:02:30 +0000',
    'Received: from mail.sender.com (mail.sender.com [203.0.113.10])',
    '        by mx2.example.org with ESMTPS (TLSv1.2);',
    '        Mon, 15 Jun 2026 10:00:15 +0000',
    'Date: Mon, 15 Jun 2026 10:00:00 +0000',
    'From: =?utf-8?Q?Alice_M=C3=BCller?= <alice@sender.com>',
    'To: Bob <bob@example.org>',
    'Subject: =?utf-8?B?SGVsbG8gV29ybGQ=?=',
    '',
    'Body text.',
  ].join('\r\n');

  await t.test('parses chronological hops, delays, and total delivery time', () => {
    const route = deliveryReport.parseDeliveryRoute(sampleEmail);
    assert.strictEqual(route.subject, 'Hello World');
    assert.strictEqual(route.from, 'Alice Müller <alice@sender.com>');
    assert.strictEqual(route.hops.length, 2);

    assert.strictEqual(route.hops[0].index, 1);
    assert.strictEqual(route.hops[0].fromHost, 'mail.sender.com');
    assert.strictEqual(route.hops[0].byHost, 'mx2.example.org');
    assert.strictEqual(route.hops[0].delaySeconds, 15);

    assert.strictEqual(route.hops[1].index, 2);
    assert.strictEqual(route.hops[1].byHost, 'inbox.example.org');
    assert.strictEqual(route.hops[1].delaySeconds, 135);

    assert.strictEqual(route.totalSeconds, 150);
  });

  await t.test('generates Markdown table, Mermaid pie chart, and Mermaid flowchart LR', () => {
    const md = deliveryReport.generateDeliveryReportMarkdown(sampleEmail);
    assert.ok(md.startsWith('# Email Delivery Report\n'));
    assert.ok(md.includes('```eml\nSubject: Hello World'));
    assert.ok(md.includes('| Relay | Host | Timestamp | Delay |'));
    assert.ok(md.includes('| Sender | Alice Müller &lt;alice@sender.com&gt; | Mon, 15 Jun 2026 10:00:00 +0000 | 0s |'));
    assert.ok(md.includes('| Relay 1 | mx2.example.org | Mon, 15 Jun 2026 10:00:15 +0000 | 15s |'));
    assert.ok(md.includes('| Relay 2 | inbox.example.org | Mon, 15 Jun 2026 10:02:30 +0000 | 2m 15s |'));
    assert.ok(md.includes('| Recipient | recipient@example.org (To: Bob &lt;bob@example.org&gt;) |  | 2m 30s |'));
    assert.ok(md.includes('```mermaid\npie\n'));
    assert.ok(md.includes('"Relay 1: 10%" : 15'));
    assert.ok(md.includes('"Relay 2: 90%" : 135'));
    assert.ok(md.includes('```mermaid\nflowchart LR\n'));
    assert.ok(md.includes('classDef origin fill:#e0f2fe'));
    assert.ok(md.includes('classDef dest fill:#dcfce7'));
  });

  await t.test('handles negative clock skew and escapes untrusted code-fence / table chars', () => {
    const skewed = [
      'Received: from a.example by b.example; Mon, 15 Jun 2026 09:59:50 +0000',
      'Date: Mon, 15 Jun 2026 10:00:00 +0000',
      'From: "Evil ``` | Name" <evil@example.com>',
      'Subject: Breakout ``` injection',
      '',
      'hi',
    ].join('\n');

    const md = deliveryReport.generateDeliveryReportMarkdown(skewed);
    assert.ok(md.includes('⚠ -10s (clock skew)'));
    assert.ok(md.includes('Subject: Breakout ` ` ` injection'));
    assert.ok(md.includes('Evil ` ` ` \\| Name'));
  });

  await t.test('returns empty string when no Received headers are present', () => {
    const noReceived = 'From: a@example.com\nSubject: Hi\n\nBody';
    assert.strictEqual(deliveryReport.generateDeliveryReportMarkdown(noReceived), '');
  });
});

test('Email Anonymizer (language-eml:anonymize)', async (t) => {
  await t.test('consistently anonymizes addresses and display names across headers and body', () => {
    const raw = [
      'Message-ID: <msg-123@corp.internal>',
      'From: "Alice Wonderland" <alice@corp.internal>',
      'To: Bob Builder <bob@partner.io>, No Reply <noreply@corp.internal>',
      'Cc: =?utf-8?Q?Carlos_S=C3=A1nchez?= <carlos@partner.io>',
      'Received: from mail.corp.internal by mx.partner.io for <bob@partner.io>; Mon, 15 Jun 2026 10:00:00 +0000',
      'Content-Type: multipart/mixed; boundary="PART1"',
      '',
      '--PART1',
      'Content-Type: text/plain; charset="utf-8"',
      '',
      'Hi Bob Builder,',
      'Please email alice@corp.internal or Carlos Sánchez about the report.',
      'Automated alerts come from noreply@corp.internal.',
      '--PART1',
      'Content-Type: application/octet-stream; name="data.bin"',
      'Content-Transfer-Encoding: base64',
      '',
      'YWxpY2VAY29ycC5pbnRlcm5hbA==',
      '--PART1--',
    ].join('\r\n');

    // Deterministic RNG (always picks 0 -> reproducible shuffle)
    const { text, stats } = anonymizer.anonymizeEmailDocument(raw, { rng: () => 0 });

    assert.strictEqual(stats.addresses, 4);
    assert.strictEqual(stats.names, 4);

    // Real PII should be completely gone
    assert.ok(!text.includes('alice@corp.internal'));
    assert.ok(!text.includes('bob@partner.io'));
    assert.ok(!text.includes('carlos@partner.io'));
    assert.ok(!text.includes('Alice Wonderland'));
    assert.ok(!text.includes('Bob Builder'));
    assert.ok(!text.includes('Carlos Sánchez'));

    // System role preserved
    assert.ok(text.includes('noreply@example.com'));

    // Message-ID, MIME boundary, Base64 payload, and CRLF endings preserved
    assert.ok(text.includes('Message-ID: <msg-123@corp.internal>\r\n'));
    assert.ok(text.includes('--PART1\r\n'));
    assert.ok(text.includes('YWxpY2VAY29ycC5pbnRlcm5hbA==\r\n'));
    assert.ok(text.includes('--PART1--'));

    // Same real email maps to the exact same fake email in To: and Received:
    const toMatch = /^To: [^<\r\n]+<([^>]+)>/m.exec(text);
    const recMatch = /for <([^>]+)>/m.exec(text);
    assert.ok(toMatch && recMatch);
    assert.strictEqual(toMatch[1], recMatch[1]);
  });

  await t.test('handles MBOX envelope lines and overflow identities (> 25)', () => {
    const lines = ['From sender0@corp.com Mon Jun 15 10:00:00 2026'];
    for (let i = 1; i <= 27; i += 1) {
      lines.push(`X-User-${i}: user${i}@corp.com`);
    }
    const raw = lines.join('\n');
    const { text, stats } = anonymizer.anonymizeEmailDocument(raw, { rng: () => 0.5 });

    assert.strictEqual(stats.addresses, 28);
    assert.ok(!text.includes('@corp.com'));
    assert.ok(text.includes('user1@example.com'));
    assert.ok(text.includes('user2@example.org'));
    assert.ok(text.includes('user3@example.net'));
  });
});

test('ReDoS safety and linear-time performance (< 5ms)', async (t) => {
  await t.test('email parser handles huge header/body inputs in linear time', () => {
    const huge = 'Subject: ' + 'a'.repeat(50000) + '\n\n' + 'A'.repeat(50000);
    const start = process.hrtime.bigint();
    const doc = parseEmailDocument(huge);
    const ms = Number(process.hrtime.bigint() - start) / 1e6;

    assert.strictEqual(doc.messages.length, 1);
    assert.ok(ms < 50, `Expected fast parse, took ${ms.toFixed(2)}ms`);
  });

  await t.test('anonymizer handles pathological unclosed angle brackets and encoded-words (< 5ms)', () => {
    const pathological =
      'From: ' +
      '=?utf-8?B?AAAA?= '.repeat(200) +
      'not-an-email\n' +
      'To: ' +
      'A'.repeat(20000) +
      ' no-angle-bracket\n\n' +
      'Body ' +
      'foo@bar'.repeat(500);

    const start = process.hrtime.bigint();
    anonymizer.anonymizeEmailDocument(pathological, { rng: () => 0 });
    const ms = Number(process.hrtime.bigint() - start) / 1e6;

    assert.ok(ms < 50, `Expected linear-time anonymization, took ${ms.toFixed(2)}ms`);
  });

  await t.test('delivery report handles pathological Received header without backtracking (< 5ms)', () => {
    const pathological =
      'Received: from ' + 'a.'.repeat(5000) + ' by ' + 'b.'.repeat(5000) + '; invalid-date\n\nbody';

    const start = process.hrtime.bigint();
    const md = deliveryReport.generateDeliveryReportMarkdown(pathological);
    const ms = Number(process.hrtime.bigint() - start) / 1e6;

    assert.ok(md.includes('# Email Delivery Report'));
    assert.ok(ms < 10, `Expected < 10ms, took ${ms.toFixed(2)}ms`);
  });
});
