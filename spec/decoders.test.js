const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const decoders = require('../lib/decoders');

test('Decoder module compatibility and encoding fallbacks', async (t) => {
  await t.test('windows-1251 loads via CommonJS require and exports decode and encode', () => {
    assert.doesNotThrow(() => {
      const windows1251 = require('windows-1251');
      assert.strictEqual(typeof windows1251.decode, 'function', 'decode must be a function');
      assert.strictEqual(typeof windows1251.encode, 'function', 'encode must be a function');
    }, 'require("windows-1251") must succeed without ERR_REQUIRE_ESM');
  });

  await t.test('decodes Cyrillic Quoted-Printable Windows-1251 payloads correctly', () => {
    const qp = require('quoted-printable');
    const utf8 = require('utf8');
    const windows1251 = require('windows-1251');

    const qpPayload = '=C8=CE=CF'; // Cyrillic ИОП in windows-1251
    const rawBytes = qp.decode(qpPayload);

    let decodedText;
    try {
      decodedText = utf8.decode(rawBytes);
    } catch {
      decodedText = windows1251.decode(rawBytes);
    }

    assert.strictEqual(decodedText, 'ИОП', 'Should decode to Cyrillic characters via windows-1251');
  });

  await t.test('native TextDecoder("windows-1251") produces identical results', () => {
    const qp = require('quoted-printable');
    const windows1251 = require('windows-1251');

    const rawBytes = qp.decode('=C8=CE=CF');
    const packageResult = windows1251.decode(rawBytes);

    const decoder = new TextDecoder('windows-1251');
    const bytes = new Uint8Array(rawBytes.split('').map((c) => c.charCodeAt(0)));
    const nativeResult = decoder.decode(bytes);

    assert.strictEqual(nativeResult, packageResult, 'Native TextDecoder should match windows-1251 package');
    assert.strictEqual(nativeResult, 'ИОП');
  });

  await t.test('decodes standard UTF-8 Quoted-Printable text without error', () => {
    const qp = require('quoted-printable');
    const utf8 = require('utf8');

    const utf8QP = 'Caf=C3=A9';
    const raw = qp.decode(utf8QP);
    const decoded = utf8.decode(raw);

    assert.strictEqual(decoded, 'Café', 'Should decode UTF-8 quoted-printable text');
  });

  await t.test('spec/fixtures/emails/encodings/windows_1251.eml fixture exists and is readable', () => {
    const fixturePath = path.join(__dirname, 'fixtures/emails/encodings/windows_1251.eml');
    assert.ok(fs.existsSync(fixturePath), 'Fixture must exist');
    const content = fs.readFileSync(fixturePath, 'utf8');
    assert.ok(content.includes('charset="windows-1251"'), 'Fixture must reference windows-1251');
  });
});

test('RFC 2047 Encoded-Words decoding', async (t) => {
  await t.test('decodes UTF-8 Base64 encoded-words', () => {
    const input = '=?utf-8?B?6Z+p5a2Q?=';
    assert.strictEqual(decoders.decodeEncodedWords(input), '韩子');
  });

  await t.test('decodes UTF-8 Q-encoded words', () => {
    const input = '=?utf-8?Q?=C2=A1Hola_se=C3=B1or!?=';
    assert.strictEqual(decoders.decodeEncodedWords(input), '¡Hola señor!');
  });

  await t.test('decodes Windows-1251 Base64 encoded-words (e.g. from windows_1251.eml)', () => {
    const input = 'Subject: =?windows-1251?B?yMHP?=';
    assert.strictEqual(decoders.decodeEncodedWords(input), 'Subject: ИБП');
  });

  await t.test('decodes Windows-1251 Q-encoded words', () => {
    const input = '=?windows-1251?Q?=CA=EE=EB=EB=E5=E3=E8?=\r\n';
    assert.strictEqual(decoders.decodeEncodedWords(input), 'Коллеги\r\n');
  });

  await t.test('decodes ISO-8859-1 Q-encoded words with spaces and umlauts', () => {
    const input = '=?iso-8859-1?Q?B=E4cker_und_K=E4se?=';
    assert.strictEqual(decoders.decodeEncodedWords(input), 'Bäcker und Käse');
  });

  await t.test('handles case-insensitive charsets and encodings', () => {
    const input1 = '=?UTF-8?b?6Z+p5a2Q?=';
    const input2 = '=?WINDOWS-1251?B?yMHP?=';
    const input3 = '=?ISO-8859-1?q?B=E4cker?=';
    assert.strictEqual(decoders.decodeEncodedWords(input1), '韩子');
    assert.strictEqual(decoders.decodeEncodedWords(input2), 'ИБП');
    assert.strictEqual(decoders.decodeEncodedWords(input3), 'Bäcker');
  });

  await t.test('collapses linear white space between adjacent encoded words (RFC 2047 §6.2)', () => {
    const input = '=?utf-8?B?MTkgICAgICAgICAg5r6z6I+b5aiB5bC85pav5Lq6MzM3NDE4?=\r\n\t=?utf-8?B?54K5QzBN6YKA5oKo57S45YaK5ou/4pGiOOi1ojPiko8w5o+QK0vmnI1RMjMxMTE2ODE0?=\r\n\t=?utf-8?B?NOaLvw==?=';
    const expected = '19          澳菛威尼斯人337418点C0M邀您紸冊拿③8赢3⒏0提+K服Q2311168144拿';
    assert.strictEqual(decoders.decodeEncodedWords(input), expected);
  });

  await t.test('preserves surrounding text and multiple encoded-words on one line', () => {
    const input = 'From: "=?utf-8?B?6Z+p5a2Q?=" <sender@example.com>, To: =?iso-8859-1?Q?B=E4cker?= <b@example.com>';
    const expected = 'From: "韩子" <sender@example.com>, To: Bäcker <b@example.com>';
    assert.strictEqual(decoders.decodeEncodedWords(input), expected);
  });

  await t.test('leaves non-encoded text untouched', () => {
    const plain = 'This is a normal email line without encoded words.';
    assert.strictEqual(decoders.decodeEncodedWords(plain), plain);
  });
});

test('Enhanced Quoted-Printable and Base64 decoders', async (t) => {
  await t.test('quotedPrintableDecode decodes Windows-1251 Cyrillic payload with automatic fallback', () => {
    const qpPayload = '=CA=EE=EB=EB=E5=E3=E8, =EF=F0=E8=E2=E5=F2!';
    const decoded = decoders.quotedPrintableDecode(qpPayload);
    assert.strictEqual(decoded, 'Коллеги, привет!');
  });

  await t.test('quotedPrintableDecode supports explicit charset parameter', () => {
    const qpPayload = '=CA=EE=EB=EB=E5=E3=E8';
    const decoded = decoders.quotedPrintableDecode(qpPayload, 'windows-1251');
    assert.strictEqual(decoded, 'Коллеги');
  });

  await t.test('quotedPrintableDecode detects charset from mock editor preceding Content-Type', () => {
    const mockEditor = {
      getSelectedBufferRange() {
        return { start: { row: 3, column: 0 } };
      },
      getTextInBufferRange() {
        return 'Content-Type: text/plain; charset="windows-1251"\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n';
      },
      getEncoding() {
        return 'utf8';
      }
    };
    const qpPayload = '=CA=EE=EB=EB=E5=E3=E8';
    const decoded = decoders.quotedPrintableDecode(qpPayload, mockEditor);
    assert.strictEqual(decoded, 'Коллеги');
  });

  await t.test('base64Decode decodes standard UTF-8 Base64', () => {
    assert.strictEqual(decoders.base64Decode('5Lit'), '中');
  });

  await t.test('base64Decode decodes Windows-1251 Base64 payload with automatic fallback', () => {
    assert.strictEqual(decoders.base64Decode('yMHP'), 'ИБП');
  });

  await t.test('base64Decode supports explicit charset parameter', () => {
    assert.strictEqual(decoders.base64Decode('yMHP', 'windows-1251'), 'ИБП');
  });
});

test('ReDoS safety and execution performance', async (t) => {
  await t.test('RFC 2047 encoded-word regex executes in linear time on pathological input (< 10ms)', () => {
    const longUnclosed = '=?utf-8?B?' + 'A'.repeat(50000);
    const start = process.hrtime.bigint();
    const result = decoders.decodeEncodedWords(longUnclosed);
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;

    assert.strictEqual(result, longUnclosed, 'Unclosed pattern should remain unchanged');
    assert.ok(durationMs < 10.0, `Expected < 10.0ms on pathological input, took ${durationMs.toFixed(3)}ms`);
  });

  await t.test('adjacent whitespace regex executes in linear time on repeated pattern (< 10ms)', () => {
    const repeated = ('=?utf-8?B?AAAA?=   \t\r\n').repeat(500);
    const start = process.hrtime.bigint();
    decoders.decodeEncodedWords(repeated);
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;

    assert.ok(durationMs < 10.0, `Expected < 10.0ms on 500 repeated words, took ${durationMs.toFixed(3)}ms`);
  });
});
