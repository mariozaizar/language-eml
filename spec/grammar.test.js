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

  await t.test('uses "Email" display name while keeping text.eml.basic scopeName', () => {
    assert.match(grammarSource, /^name:\s*'Email'$/m);
    assert.match(grammarSource, /^scopeName:\s*'text\.eml\.basic'$/m);
  });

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

  await t.test('firstLineMatch executes in linear time on pathological input (< 10ms)', () => {
    const pathological = 'From ' + 'a'.repeat(50000) + ' ' + 'b'.repeat(50000);
    const start = process.hrtime.bigint();
    const matched = firstLineRegex.test(pathological);
    const ms = Number(process.hrtime.bigint() - start) / 1e6;

    assert.strictEqual(matched, false);
    assert.ok(ms < 10.0, `Expected < 10ms on pathological input, took ${ms.toFixed(3)}ms`);
  });
});

function extractSingleQuotedPattern(source, label, patternPrefix) {
  const escaped = patternPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`${escaped}\\s*'((?:[^'\\\\]|\\\\.)+)'`);
  const match = source.match(re);
  if (!match) {
    throw new Error(`Could not find pattern for ${label}`);
  }
  const raw = match[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
  // Convert Oniguruma inline (?i) prefix/groups to JS RegExp flags
  let flags = '';
  let jsPattern = raw;
  if (jsPattern.startsWith('^(?i)')) {
    flags = 'i';
    jsPattern = '^' + jsPattern.slice(5);
  } else if (jsPattern.includes('(?i:')) {
    flags = 'i';
    jsPattern = jsPattern.replace(/\(\?i:/g, '(?:');
  }
  return new RegExp(jsPattern, flags);
}

test('Grammar syntax highlighting rules (grammars/language-eml.cson)', async (t) => {
  await t.test('preserves backward-compatible core scopes', () => {
    for (const scope of [
      'text.eml.basic',
      'text.eml.encoded',
      'variable.header.name.eml',
      'punctuation.separator.dictionary.key-value.colon.eml',
      'keyword.control.boundary.eml',
      'markup.quote.line.eml',
      'constant.other.uuid.eml',
      'variable.other.ipv4.eml',
    ]) {
      assert.ok(
        grammarSource.includes(scope),
        `Expected backward-compatible scope "${scope}" in grammar`
      );
    }
  });

  await t.test('highlights authentication and security headers', () => {
    const authRegex = extractSingleQuotedPattern(
      grammarSource,
      'authHeaders',
      'authHeaders:\n    match:'
    );

    const positive = [
      'DKIM-Signature: v=1; a=rsa-sha256;',
      'ARC-Seal: i=1; a=rsa-sha256;',
      'ARC-Message-Signature: i=1; a=rsa-sha256;',
      'ARC-Authentication-Results: i=1; mx.example.com; dkim=pass',
      'Authentication-Results: mx.google.com; spf=pass',
      'Received-SPF: pass (example.com)',
      'DMARC: pass',
      'BIMI-Location: v=BIMI1; l=https://example.com/logo.svg',
      'X-Google-DKIM-Signature: v=1; a=rsa-sha256;',
    ];
    for (const line of positive) {
      assert.ok(authRegex.test(line), `Expected authHeaders to match: ${line}`);
    }

    for (const line of ['From: alice@example.com', 'Subject: Hello', 'X-Mailer: Test']) {
      assert.strictEqual(authRegex.test(line), false, `Did not expect authHeaders to match: ${line}`);
    }
  });

  await t.test('highlights custom X-* headers', () => {
    const xHeaderRegex = extractSingleQuotedPattern(
      grammarSource,
      'xHeaders',
      'xHeaders:\n    match:'
    );

    for (const line of ['X-Priority: 3', 'X-Received: by 10.0.0.1', 'x-custom-trace-id: abc']) {
      assert.ok(xHeaderRegex.test(line), `Expected xHeaders to match: ${line}`);
    }
    for (const line of ['From: alice@example.com', 'Content-Type: text/plain']) {
      assert.strictEqual(xHeaderRegex.test(line), false, `Did not expect xHeaders to match: ${line}`);
    }
  });

  await t.test('highlights structured Received: clauses, timestamps, and IPv6 literals', () => {
    const receivedFixture = fs.readFileSync(
      path.join(__dirname, 'fixtures/emails/headers/received_headers.eml'),
      'utf8'
    );
    const idClause = extractSingleQuotedPattern(grammarSource, 'id clause', '# id <queue-id>\n        match:');
    const fromByClause = extractSingleQuotedPattern(
      grammarSource,
      'from/by clause',
      '# from / by <hostname>\n        match:'
    );
    const withClause = extractSingleQuotedPattern(
      grammarSource,
      'with clause',
      '# with <protocol>\n        match:'
    );
    const timestampRegex = extractSingleQuotedPattern(
      grammarSource,
      'timestamps',
      "name: 'constant.numeric.date-time.eml'\n    match:"
    );
    const ipv6LiteralRegex = extractSingleQuotedPattern(
      grammarSource,
      'ipv6 literal',
      "name: 'variable.other.eml constant.numeric.ip-address.v6.eml'\n        match:"
    );

    assert.ok(fromByClause.test(receivedFixture), 'Expected from/by clause match in received_headers.eml');
    assert.ok(withClause.test(receivedFixture), 'Expected with clause match in received_headers.eml');
    assert.ok(idClause.test(receivedFixture), 'Expected id clause match in received_headers.eml');
    assert.ok(timestampRegex.test(receivedFixture), 'Expected RFC 5322 timestamp match');
    assert.ok(
      ipv6LiteralRegex.test('[IPv6:2001:db8:85a3::8a2e:370:7334]'),
      'Expected RFC 5321 [IPv6:...] literal match'
    );
  });

  await t.test('highlights RFC 2047 encoded-words (B and Q, any charset) and RFC 2231 parameters', () => {
    const qEncodedRegex = extractSingleQuotedPattern(
      grammarSource,
      'encodedWord Q',
      "name: 'meta.encoded-word.eml keyword.control.encoded-word.eml'\n        match:"
    );
    const bEncodedRegex = extractSingleQuotedPattern(
      grammarSource,
      'encodedWord B',
      "# B-encoding (Base64)\n        name: 'meta.encoded-word.eml keyword.control.encoded-word.eml'\n        match:"
    );
    const rfc2231ExtRegex = extractSingleQuotedPattern(
      grammarSource,
      'rfc2231 extended',
      "name: 'meta.parameter.rfc2231.eml'\n        match:"
    );
    const rfc2231ContRegex = extractSingleQuotedPattern(
      grammarSource,
      'rfc2231 continuation',
      '# Numbered parameter continuation (e.g. filename*0="part1"; filename*1="part2")\n        name: \'meta.parameter.rfc2231.eml\'\n        match:'
    );

    assert.ok(qEncodedRegex.test('=?ISO-8859-1?Q?Keld_J=F8rn_Simonsen?='));
    assert.ok(qEncodedRegex.test('=?UTF-8*en?q?Hello_World?='));
    assert.ok(bEncodedRegex.test('=?windows-1251?B?0J/RgNC40LLQtdGCLg==?='));
    assert.ok(bEncodedRegex.test('=?UTF-8?B?5pel5pys6Kqe?='));
    assert.ok(rfc2231ExtRegex.test("filename*0*=utf-8'en'quarterly%20report.pdf;"));
    assert.ok(rfc2231ExtRegex.test("filename*=UTF-8''%E2%9C%93_notes.txt"));
    assert.ok(rfc2231ContRegex.test('filename*1="part2.pdf"'));
  });

  await t.test('embeds syntax highlighting for XML, JSON, Calendar, Diff, RFC822, and DSN', () => {
    for (const includeTarget of [
      "include: 'text.xml'",
      "include: 'source.json'",
      "include: '#calendarBody'",
      "include: 'source.diff'",
      "include: '$self'",
      "include: '#deliveryStatusBody'",
    ]) {
      assert.ok(
        grammarSource.includes(includeTarget),
        `Expected grammar to include ${includeTarget}`
      );
    }

    const calBeginRegex = extractSingleQuotedPattern(
      grammarSource,
      'calendar BEGIN',
      'calendarBody:\n    patterns: [\n      {\n        match:'
    );
    const dsnActionRegex = extractSingleQuotedPattern(
      grammarSource,
      'DSN Action',
      'deliveryStatusBody:\n    patterns: [\n      {\n        match:'
    );
    const dsnStatusRegex = extractSingleQuotedPattern(
      grammarSource,
      'DSN Status',
      "3: name: 'constant.language.dsn-action.eml'\n      }\n      {\n        match:"
    );

    assert.ok(calBeginRegex.test('BEGIN:VCALENDAR'));
    assert.ok(calBeginRegex.test('BEGIN:VEVENT'));
    assert.ok(dsnActionRegex.test('Action: failed'));
    assert.ok(dsnStatusRegex.test('Status: 5.1.1'));
  });

  await t.test('supports multi-message MBOX From envelope lines and context resets', () => {
    const mboxFixture = fs.readFileSync(
      path.join(__dirname, 'fixtures/emails/formats/unix_mailbox.mbox'),
      'utf8'
    );
    const mboxRegex = extractSingleQuotedPattern(
      grammarSource,
      'mboxEnvelope',
      "name: 'meta.envelope.mbox.eml'\n    match:"
    );

    const envelopeLines = mboxFixture.split(/\r?\n/).filter((line) => mboxRegex.test(line));
    assert.strictEqual(envelopeLines.length, 2, 'Expected 2 MBOX envelope lines in unix_mailbox.mbox');

    // Verify multiline boundary/embedded end rules contain the MBOX From context-reset lookahead
    const mboxResetMatches =
      grammarSource.match(/From\[ \\\\t\]\+\\\\S\+\[ \\\\t\]\+\(\?:Mon\|Tue\|Wed\|Thu\|Fri\|Sat\|Sun\)/g) || [];
    assert.ok(
      mboxResetMatches.length >= 10,
      `Expected MBOX From context resets across multiline rules, found ${mboxResetMatches.length}`
    );
  });

  await t.test('new grammar regexes execute in linear time on pathological inputs (< 10ms)', () => {
    const regexes = [
      extractSingleQuotedPattern(grammarSource, 'authHeaders', 'authHeaders:\n    match:'),
      extractSingleQuotedPattern(grammarSource, 'xHeaders', 'xHeaders:\n    match:'),
      extractSingleQuotedPattern(
        grammarSource,
        'mboxEnvelope',
        "name: 'meta.envelope.mbox.eml'\n    match:"
      ),
      extractSingleQuotedPattern(
        grammarSource,
        'encodedWord Q',
        "name: 'meta.encoded-word.eml keyword.control.encoded-word.eml'\n        match:"
      ),
      extractSingleQuotedPattern(
        grammarSource,
        'rfc2231 extended',
        "name: 'meta.parameter.rfc2231.eml'\n        match:"
      ),
      extractSingleQuotedPattern(
        grammarSource,
        'boundaryClosing',
        "name: 'keyword.control.boundary.end.eml'\n    match:"
      ),
    ];

    const pathologicalInputs = [
      'X-' + 'a-'.repeat(25000) + 'no-colon',
      'From ' + 'a'.repeat(50000) + ' Mon',
      '=?utf-8?Q?' + 'a'.repeat(50000),
      "filename*0*=utf-8'en'" + '%20'.repeat(15000),
      '--' + 'b'.repeat(50000),
    ];

    for (const re of regexes) {
      for (const input of pathologicalInputs) {
        const start = process.hrtime.bigint();
        re.test(input);
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        assert.ok(ms < 10.0, `Regex ${re} took ${ms.toFixed(3)}ms (> 10ms) on pathological input`);
      }
    }
  });
});

test('Menus, keymaps, and Command Palette naming consistency', async (t) => {
  const menuSource = fs.readFileSync(
    path.join(__dirname, '../menus/language-eml.cson'),
    'utf8'
  );
  const keymapSource = fs.readFileSync(
    path.join(__dirname, '../keymaps/language-eml.cson'),
    'utf8'
  );
  const mainSource = fs.readFileSync(
    path.join(__dirname, '../lib/language-eml.js'),
    'utf8'
  );

  const registeredCommands = new Map();
  const cmdRegex =
    /'(language-eml:[a-z0-9-]+)':\s*\{\s*displayName:\s*'([^']+)'/g;
  let match;
  while ((match = cmdRegex.exec(mainSource)) !== null) {
    registeredCommands.set(match[1], match[2]);
  }

  await t.test('menus use "Email" label instead of "Email (EML)"', () => {
    assert.doesNotMatch(menuSource, /Email \(EML\)/);
    const emailLabelMatches = menuSource.match(/'label':\s*'Email'/g) || [];
    assert.strictEqual(emailLabelMatches.length, 2, 'Expected context and Packages menu labels');
  });

  await t.test('all registered commands use language-eml:* IDs with "Email: " displayName', () => {
    assert.ok(registeredCommands.size >= 10, 'Expected at least 10 registered commands');
    for (const [cmdId, displayName] of registeredCommands.entries()) {
      assert.ok(cmdId.startsWith('language-eml:'), `Command ID must stay namespaced: ${cmdId}`);
      assert.ok(
        displayName.startsWith('Email: '),
        `Command ${cmdId} displayName must start with "Email: ", got "${displayName}"`
      );
    }
  });

  await t.test('every menu and keymap command resolves to a registered command', () => {
    const extractReferenced = (source) => {
      const refs = new Set();
      const refRegex = /'(language-eml:[a-z0-9-]+)'/g;
      let refMatch;
      while ((refMatch = refRegex.exec(source)) !== null) {
        refs.add(refMatch[1]);
      }
      return refs;
    };

    for (const cmdId of extractReferenced(menuSource)) {
      assert.ok(
        registeredCommands.has(cmdId),
        `Menu command "${cmdId}" is not registered in lib/language-eml.js`
      );
    }

    for (const cmdId of extractReferenced(keymapSource)) {
      assert.ok(
        registeredCommands.has(cmdId),
        `Keymap command "${cmdId}" is not registered in lib/language-eml.js`
      );
    }
  });
});
