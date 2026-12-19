# TODO & Ideas

## File Formats & Detection

- [ ] Support `.mboxz` file extension in `grammars/email.cson`
- [ ] Add `firstLineMatch` detection for extensionless RFC 5322 / Maildir files

## Syntax Highlighting (`grammars/email.cson`)

- [ ] Highlight authentication and security headers (`DKIM-Signature`, `ARC-Seal`, `ARC-Message-Signature`, `ARC-Authentication-Results`, `Authentication-Results`, `Received-SPF`, `DMARC`, `BIMI`)
- [ ] Highlight custom `X-*` headers
- [ ] Highlight structured `Received:` delivery trace clauses (`from`, `by`, `with`, `id`, `for`, timestamps, IPv4/IPv6 addresses)
- [ ] Highlight RFC 2047 encoded-words (`=?charset?B|Q?...?=`) and RFC 2231 parameter continuations / language tags (`filename*0*=utf-8'en'...`)
- [ ] Embed syntax highlighting for additional MIME body types:
  - [ ] XML (`text/xml`, `application/xml`)
  - [ ] JSON (`application/json`)
  - [ ] Calendar invites (`text/calendar`, `.ics`)
  - [ ] Diff / Patch (`text/x-diff`, `text/x-patch`)
  - [ ] Nested emails (`message/rfc822`)
  - [ ] Delivery status notifications (`message/delivery-status`)
- [ ] Support multi-message MBOX `From ` envelope line context resets

## Navigation & Editing

- [ ] Add Message Outline / Symbols support (headers, MIME parts, attachments, MBOX envelopes)
- [ ] Support cross-file `Message-ID` lookup (`In-Reply-To`, `References`)
- [ ] Improve code folding rules for header blocks, MIME parts, and Base64 blocks
- [ ] Add `> ` reply quote and header `( ... )` comment toggling rules

## Email Preview

- [ ] Add "Save as HTML" to save the previewed HTML
- [ ] Add "Copy as HTML" to copy the previewed HTML
- [ ] Be able to split >65 char long lines with `=`

## Send Email

- [ ] Be able to send the email using local MTA: `Email (EML)` > `Send email`
- [ ] Settings to configure MTA command (`sendmail`, `mailx`, `cp`, etc.)

## Autocomplete & Integrations

- [ ] API for mxtoolbox.com (send this email to Email Headers analysis)
- [ ] Explore faker snippet integration for email test generation (formerly `atom-faker`)

## Testing & Infrastructure

- [ ] Lint all code
