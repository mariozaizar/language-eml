'use strict';

const test = require('node:test');
const assert = require('node:assert');
const commentToggle = require('../lib/comment-toggle');

test('Header comment ( ... ) toggling', async (t) => {
  await t.test('wraps and unwraps RFC 5322 header values preserving the header name', () => {
    const wrapped = commentToggle.toggleHeaderCommentOnLine('Subject: Quarterly report');
    assert.strictEqual(wrapped, 'Subject: ( Quarterly report )');

    const unwrapped = commentToggle.toggleHeaderCommentOnLine(wrapped);
    assert.strictEqual(unwrapped, 'Subject: Quarterly report');
  });

  await t.test('wraps and unwraps folded continuation lines preserving indentation', () => {
    const wrapped = commentToggle.toggleHeaderCommentOnLine('        continued value');
    assert.strictEqual(wrapped, '        ( continued value )');

    const unwrapped = commentToggle.toggleHeaderCommentOnLine(wrapped);
    assert.strictEqual(unwrapped, '        continued value');
  });

  await t.test('wraps and unwraps explicit selection preserving surrounding whitespace', () => {
    const wrapped = commentToggle.toggleHeaderCommentSelection('  Alice Smith  ');
    assert.strictEqual(wrapped, '  ( Alice Smith )  ');

    const unwrapped = commentToggle.toggleHeaderCommentSelection(wrapped);
    assert.strictEqual(unwrapped, '  Alice Smith  ');
  });
});

test('Body reply quote (> ) toggling', async (t) => {
  await t.test('adds and removes > reply quote prefix on body lines', () => {
    assert.strictEqual(commentToggle.toggleReplyQuoteOnLine('Hello world'), '> Hello world');
    assert.strictEqual(commentToggle.toggleReplyQuoteOnLine('> Hello world'), 'Hello world');
    assert.strictEqual(commentToggle.toggleReplyQuoteOnLine('>Hello world'), 'Hello world');
    assert.strictEqual(commentToggle.toggleReplyQuoteOnLine(''), '>');
  });
});

test('Context-aware toggleEmailComment', async (t) => {
  const eml = [
    'From: Alice <alice@example.com>',
    'Subject: Hello',
    'Content-Type: multipart/mixed; boundary="B1"',
    '',
    '--B1',
    'Content-Type: text/plain; charset="utf-8"',
    '',
    'Line one',
    'Line two',
    '--B1--',
  ].join('\n');

  await t.test('toggles ( ... ) on top-level header lines', () => {
    const res = commentToggle.toggleEmailComment(eml, 1, 1);
    assert.strictEqual(res.mode, 'header-lines');
    assert.strictEqual(res.text, 'Subject: ( Hello )');
  });

  await t.test('toggles ( ... ) on explicit selection inside a header line', () => {
    const res = commentToggle.toggleEmailComment(eml, 0, 0, 'Alice');
    assert.strictEqual(res.mode, 'header-selection');
    assert.strictEqual(res.text, '( Alice )');
  });

  await t.test('toggles ( ... ) on MIME part header lines', () => {
    const res = commentToggle.toggleEmailComment(eml, 5, 5);
    assert.strictEqual(res.mode, 'header-lines');
    assert.strictEqual(res.text, 'Content-Type: ( text/plain; charset="utf-8" )');
  });

  await t.test('toggles > reply quote on multi-line body selection (quote and unquote)', () => {
    const quoted = commentToggle.toggleEmailComment(eml, 7, 8);
    assert.strictEqual(quoted.mode, 'reply-quote');
    assert.strictEqual(quoted.text, '> Line one\n> Line two');

    const quotedEml = eml.replace('Line one\nLine two', quoted.text);
    const unquoted = commentToggle.toggleEmailComment(quotedEml, 7, 8);
    assert.strictEqual(unquoted.mode, 'reply-quote');
    assert.strictEqual(unquoted.text, 'Line one\nLine two');
  });
});
