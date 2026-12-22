'use strict';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Format a Date as an RFC 5322 UTC timestamp (e.g. "Mon, 21 Dec 2026 19:08:04 +0000").
 */
function formatRfc5322Date(date = new Date()) {
  const dayName = DAYS[date.getUTCDay()];
  const day = pad2(date.getUTCDate());
  const month = MONTHS[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  const hours = pad2(date.getUTCHours());
  const minutes = pad2(date.getUTCMinutes());
  const seconds = pad2(date.getUTCSeconds());
  return `${dayName}, ${day} ${month} ${year} ${hours}:${minutes}:${seconds} +0000`;
}

const EMAIL_TEMPLATES = {
  plain: {
    command: 'language-eml:new-plain-text-email',
    label: 'New Plain-Text Email',
    defaultFileName: 'plain.eml',
    buildBody: (dateHeader, messageId) => [
      'From: Sender <sender@example.com>',
      'To: Recipient <recipient@example.com>',
      `Date: ${dateHeader}`,
      'Subject: Hello from language-eml',
      `Message-ID: <${messageId}@example.com>`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      'Hello, this is a plain-text test email.',
      '',
    ],
  },
  html: {
    command: 'language-eml:new-html-email',
    label: 'New HTML Email',
    defaultFileName: 'html.eml',
    buildBody: (dateHeader, messageId) => [
      'From: Sender <sender@example.com>',
      'To: Recipient <recipient@example.com>',
      `Date: ${dateHeader}`,
      'Subject: Hello from language-eml',
      `Message-ID: <${messageId}@example.com>`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      '<!DOCTYPE html>',
      '<html>',
      '<body>',
      '  <p>Hello, this is an <strong>HTML</strong> test email.</p>',
      '</body>',
      '</html>',
      '',
    ],
  },
  multipart: {
    command: 'language-eml:new-multipart-email',
    label: 'New Multipart Email',
    defaultFileName: 'multipart.eml',
    buildBody: (dateHeader, messageId) => [
      'From: Sender <sender@example.com>',
      'To: Recipient <recipient@example.com>',
      `Date: ${dateHeader}`,
      'Subject: Hello from language-eml',
      `Message-ID: <${messageId}@example.com>`,
      'MIME-Version: 1.0',
      'Content-Type: multipart/mixed; boundary="mixed-boundary"',
      '',
      '--mixed-boundary',
      'Content-Type: multipart/alternative; boundary="alt-boundary"',
      '',
      '--alt-boundary',
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      'Hello, this is a multipart test email.',
      '',
      '--alt-boundary',
      'Content-Type: text/html; charset="UTF-8"',
      'Content-Transfer-Encoding: 8bit',
      '',
      '<!DOCTYPE html>',
      '<html>',
      '<body>',
      '  <p>Hello, this is a <strong>multipart</strong> test email.</p>',
      '</body>',
      '</html>',
      '',
      '--alt-boundary--',
      '--mixed-boundary',
      'Content-Type: text/plain; charset="UTF-8"; name="note.txt"',
      'Content-Disposition: attachment; filename="note.txt"',
      'Content-Transfer-Encoding: base64',
      '',
      'SGVsbG8gZnJvbSBhdHRhY2htZW50IQ==',
      '--mixed-boundary--',
      '',
    ],
  },
};

/**
 * Render an email template (`'plain'`, `'html'`, or `'multipart'`) with
 * a live RFC 5322 UTC Date header and unique Message-ID.
 */
function buildEmailTemplate(templateKey, now = new Date()) {
  const def = EMAIL_TEMPLATES[templateKey];
  if (!def) {
    return null;
  }
  const dateHeader = formatRfc5322Date(now);
  const messageId = `msg-${now.getTime()}`;
  return def.buildBody(dateHeader, messageId).join('\n');
}

module.exports = {
  EMAIL_TEMPLATES,
  formatRfc5322Date,
  buildEmailTemplate,
};
