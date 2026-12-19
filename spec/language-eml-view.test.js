const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// Extract the regex used in lib/language-eml-view.js to ensure we test the actual source
const viewSource = fs.readFileSync(path.join(__dirname, '../lib/language-eml-view.js'), 'utf8');

function getHTMLRegexFromSource(source) {
  const match = source.match(/TextEditor\.getText\(\)\.match\((?<regex>\/.*\/)\)/);
  if (!match || !match.groups || !match.groups.regex) {
    throw new Error('Could not find HTML regex in lib/language-eml-view.js');
  }
  return eval(match.groups.regex);
}

test('EMLView HTML regex security and correctness', async (t) => {
  const htmlRegex = getHTMLRegexFromSource(viewSource);

  await t.test('lib/language-eml-view.js uses non-backtracking [\\s\\S]* pattern', () => {
    assert.strictEqual(
      htmlRegex.source,
      '<html[\\s\\S]*<\\/html>',
      'Regex must use [\\s\\S]* to avoid catastrophic backtracking (ReDoS)'
    );
    assert.doesNotMatch(
      viewSource,
      /<html\(\.\|\\s\)\*<\\\/html>/,
      'Old inefficient regex (.|\\s)* must not be present'
    );
  });

  await t.test('matches single-line and multiline HTML content correctly', () => {
    const input = 'Header: test\r\n\r\n<html><body><h1>Hello World</h1></body></html>\r\nFooter';
    const match = input.match(htmlRegex);
    assert.ok(match, 'Should match basic HTML block');
    assert.strictEqual(match[0], '<html><body><h1>Hello World</h1></body></html>');
  });

  await t.test('matches HTML spanning multiple lines with mixed whitespace and newlines', () => {
    const input = `MIME-Version: 1.0\nContent-Type: text/html\n\n<html lang="en">\n  <head>\n    <title>Test</title>\n  </head>\n  <body>\n    <p>Line 1</p>\n    <p>Line 2</p>\n  </body>\n</html>\n--boundary--`;
    const match = input.match(htmlRegex);
    assert.ok(match, 'Should match multiline HTML');
    assert.ok(match[0].startsWith('<html lang="en">'));
    assert.ok(match[0].endsWith('</html>'));
    assert.ok(match[0].includes('<title>Test</title>'));
  });

  await t.test('extracts full HTML from EML fixture file (spec/fixtures/emails/multipart/multipart_8bit_html.eml)', () => {
    const fixturePath = path.join(__dirname, 'fixtures/emails/multipart/multipart_8bit_html.eml');
    const emlContent = fs.readFileSync(fixturePath, 'utf8');
    const match = emlContent.match(htmlRegex);

    assert.ok(match, 'Should find HTML in fixture');
    assert.ok(match[0].startsWith('<html lang="en">'));
    assert.ok(match[0].endsWith('</html>'));
    assert.ok(match[0].length > 1000, 'Matched HTML should be substantial');
  });

  await t.test('returns null when no HTML tags are present', () => {
    const plainText = 'From: user@example.com\nSubject: Plain text email\n\nThis is just plain text.';
    const match = plainText.match(htmlRegex);
    assert.strictEqual(match, null);
  });

  await t.test('prevents ReDoS: executes in linear time on unclosed HTML without catastrophic backtracking', () => {
    // Pathological input: "<html" followed by 50,000 whitespace characters without closing "</html>"
    // Previously caused exponential backtracking and process freeze with /<html(.|\s)*<\/html>/
    const attackString = '<html' + ' '.repeat(50000) + 'no-closing-tag-present';

    const startTime = Date.now();
    const match = attackString.match(htmlRegex);
    const duration = Date.now() - startTime;

    assert.strictEqual(match, null, 'Should not match unclosed html');
    assert.ok(
      duration < 100,
      `Expected non-backtracking match to complete in < 100ms, took ${duration}ms`
    );
  });
});

test('EMLView native DOM implementation (no space-pen deprecation)', async (t) => {
  await t.test('does not require legacy atom-space-pen-views or space-pen', () => {
    assert.doesNotMatch(viewSource, /atom-space-pen-views|space-pen/);
  });

  await t.test('creates a sandboxed webview inside a native DOM container', () => {
    const prevDocument = global.document;
    const makeEl = (tag) => ({
      tagName: tag.toUpperCase(),
      className: '',
      attributes: {},
      children: [],
      removed: false,
      setAttribute(name, value) {
        this.attributes[name] = value;
      },
      appendChild(child) {
        this.children.push(child);
        return child;
      },
      remove() {
        this.removed = true;
      },
    });

    global.document = { createElement: makeEl };
    try {
      const EMLView = require('../lib/language-eml-view');
      const view = new EMLView('/tmp/sample.eml');
      const el = view.getElement();

      assert.strictEqual(el.tagName, 'DIV');
      assert.strictEqual(el.className, 'language-eml-preview native-key-bindings');
      assert.strictEqual(el.attributes.tabindex, '-1');
      assert.strictEqual(el.children.length, 1);
      assert.strictEqual(el.children[0].tagName, 'WEBVIEW');
      assert.strictEqual(el.children[0].attributes.sandbox, 'allow-same-origin');
      assert.strictEqual(view.getTitle(), 'Email Preview');
      assert.strictEqual(view.getURI(), 'eml-preview://file');

      view.destroy();
      assert.strictEqual(el.removed, true);
    } finally {
      if (prevDocument === undefined) {
        delete global.document;
      } else {
        global.document = prevDocument;
      }
    }
  });

  await t.test('emlOpener ignores filesystem paths and non-eml-preview URIs without warning', () => {
    const Module = require('node:module');
    const origLoad = Module._load;
    const prevAtom = global.atom;
    const prevDocument = global.document;
    const warnings = [];

    global.atom = {
      notifications: {
        addWarning(msg) {
          warnings.push(msg);
        },
      },
    };
    global.document = {
      createElement(tag) {
        return {
          tagName: tag.toUpperCase(),
          className: '',
          attributes: {},
          children: [],
          setAttribute(name, value) {
            this.attributes[name] = value;
          },
          appendChild(child) {
            this.children.push(child);
            return child;
          },
          remove() {},
        };
      },
    };

    Module._load = function patchedLoad(request, parent, isMain) {
      if (request === 'atom') {
        return { CompositeDisposable: class CompositeDisposable {} };
      }
      return origLoad.call(this, request, parent, isMain);
    };

    try {
      const mainPath = require.resolve('../lib/language-eml');
      delete require.cache[mainPath];
      const pkg = require(mainPath);

      assert.strictEqual(pkg.emlOpener('/Users/test/basic_mime.eml'), undefined);
      assert.strictEqual(pkg.emlOpener('C:\\mail\\sample.eml'), undefined);
      assert.strictEqual(pkg.emlOpener('atom://config'), undefined);
      assert.strictEqual(pkg.emlOpener(null), undefined);
      assert.deepStrictEqual(warnings, [], 'Should not emit any warning for non-preview URIs');

      const preview = pkg.emlOpener('eml-preview://file');
      assert.ok(preview, 'Should return an EMLView for eml-preview:// URIs');
      assert.strictEqual(preview.getURI(), 'eml-preview://file');
      assert.deepStrictEqual(warnings, []);
    } finally {
      Module._load = origLoad;
      if (prevAtom === undefined) {
        delete global.atom;
      } else {
        global.atom = prevAtom;
      }
      if (prevDocument === undefined) {
        delete global.document;
      } else {
        global.document = prevDocument;
      }
    }
  });
});
