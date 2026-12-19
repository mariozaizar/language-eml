'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const grammarSource = fs.readFileSync(
  path.join(__dirname, '../grammars/language-eml.cson'),
  'utf8'
);

function extractFileTypes(source) {
  const match = source.match(/^fileTypes:\s*\[([^\]]+)\]/m);
  if (!match) {
    throw new Error('Could not find fileTypes in grammars/language-eml.cson');
  }
  return match[1]
    .split(',')
    .map((item) => item.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
}

function extractFirstLineRegex(source) {
  const match = source.match(/^firstLineMatch:\s*'([^']+)'/m);
  if (!match) {
    throw new Error('Could not find firstLineMatch in grammars/language-eml.cson');
  }
  // Unescape CSON single-quoted string backslashes
  const pattern = match[1].replace(/\\\\/g, '\\');
  return new RegExp(pattern);
}

test('Grammar file format detection (grammars/language-eml.cson)', async (t) => {
  const fileTypes = extractFileTypes(grammarSource);
  const firstLineRegex = extractFirstLineRegex(grammarSource);

  await t.test('supports .eml, .msg, .mbx, .mbox, and .mboxz file extensions', () => {
    for (const ext of ['eml', 'msg', 'mbx', 'mbox', 'mboxz']) {
      assert.ok(fileTypes.includes(ext), `Expected fileTypes to include "${ext}"`);
    }
  });

  await t.test('firstLineMatch detects extensionless RFC 5322 headers and MBOX envelopes', () => {
    const positiveSamples = [
      'From sender@example.com Mon Jun 15 10:00:00 2026',
      'Return-Path: <bounce@example.com>',
      'Delivered-To: recipient@example.org',
      'Received: from mail.example.com by mx.example.org; Mon, 15 Jun 2026 10:00:00 +0000',
      'MIME-Version: 1.0',
      'Mime-Version: 1.0',
      'Message-ID: <abc123@example.com>',
      'Message-Id: <abc123@example.com>',
      'From: Alice <alice@example.com>',
      'To: Bob <bob@example.org>',
      'Subject: Quarterly report',
      'Date: Mon, 15 Jun 2026 10:00:00 +0000',
    ];

    for (const line of positiveSamples) {
      assert.ok(firstLineRegex.test(line), `Expected firstLineMatch to match: ${line}`);
    }
  });

  await t.test('firstLineMatch avoids false positives on non-email files', () => {
    const negativeSamples = [
      'From the desk of Alice',
      '# Markdown Heading',
      '<!doctype html>',
      '{ "From": "alice@example.com" }',
      'function sendEmail() {',
      'From:no-space-after-colon',
    ];

    for (const line of negativeSamples) {
      assert.strictEqual(
        firstLineRegex.test(line),
        false,
        `Expected firstLineMatch NOT to match: ${line}`
      );
    }
  });

  await t.test('firstLineMatch executes in linear time on pathological input (< 5ms)', () => {
    const pathological = 'From ' + 'a'.repeat(50000) + ' ' + 'b'.repeat(50000);
    const start = process.hrtime.bigint();
    const matched = firstLineRegex.test(pathological);
    const ms = Number(process.hrtime.bigint() - start) / 1e6;

    assert.strictEqual(matched, false);
    assert.ok(ms < 5.0, `Expected < 5ms on pathological input, took ${ms.toFixed(3)}ms`);
  });
});
