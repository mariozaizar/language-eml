const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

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

  await t.test('spec/fixtures/windows-1251.eml fixture exists and is readable', () => {
    const fixturePath = path.join(__dirname, 'fixtures/windows-1251.eml');
    assert.ok(fs.existsSync(fixturePath), 'Fixture must exist');
    const content = fs.readFileSync(fixturePath, 'utf8');
    assert.ok(content.includes('charset="windows-1251"'), 'Fixture must reference windows-1251');
  });
});
