# Features

This guide documents the implemented capabilities of `language-eml` for **Pulsar** and **Atom** (legacy), built on **RFC 5322**, **RFC 2045–2049 (MIME)**, and **RFC 2047 (Encoded-Words)**. See [TODO.md](TODO.md) for upcoming enhancements.

## Supported File Formats

- `.eml` — Raw RFC 5322 / MIME email messages
- `.mbox`, `.mbx`, `.mboxz` — Multi-message Unix & Mozilla MBOX archives
- `.msg` — Raw RFC 5322 text messages
- Extensionless RFC 5322 / Maildir files auto-detected via `firstLineMatch` (`From <sender> <day>`, `Return-Path:`, `Delivered-To:`, `Received:`, `MIME-Version:`, `Message-ID:`, `From:`, `To:`, `Subject:`, `Date:`)

## Syntax Highlighting (`grammars/language-eml.cson`)

- Highlights RFC 5322 headers, authentication and security headers (`DKIM-Signature`, `ARC-*`, `Authentication-Results`, `Received-SPF`, `DMARC`, `BIMI`), custom `X-*` headers, and structured `Received:` delivery trace clauses (`from`, `by`, `via`, `with`, `id`, `for`, `tls`, RFC 5322 timestamps, parenthesized TLS comments, and IPv4/IPv6 addresses including `[IPv6:...]`).
- Highlights RFC 2047 encoded-words (`=?charset?B|Q?...?=` across charsets with Q-encoding escapes) and RFC 2231 parameter continuations / extended language tags (`filename*0*=utf-8'en'...`).
- Embeds syntax highlighting for MIME body types in both multipart and single-part messages (with automatic Base64 transfer-encoding override): HTML (`text/html`), XML (`text/xml`, `application/xml`, `*+xml`), JSON (`application/json`, `*+json`), Calendar invites (`text/calendar`, `.ics`), Diff / Patch (`text/x-diff`, `text/x-patch`, `application/x-patch`), nested emails (`message/rfc822`), and Delivery Status Notifications (`message/delivery-status`).
- Supports multi-message MBOX `From ` envelope highlighting and context resets across multiline boundaries and embedded bodies.
- Uses standard TextMate / Pulsar scope selectors compatible with both light and dark UI/syntax themes.

## Hover Previews (`lib/hover-previews.js` + `lib/hover-controller.js`)

Hover tooltips work out of the box using native Pulsar/Atom marker overlays (no third-party IDE packages required) and can be toggled via the **`Enable Hover Previews`** setting (`language-eml.hoverPreviewsEnabled`, enabled by default):

- **Base64 Inline Image Preview**: Hover over Base64-encoded `PNG`, `JPEG`, or `GIF` attachments to see an inline image preview with parsed pixel dimensions and byte size (up to a 1 MB inline cap).
- **Base64 Decoded Text Preview**: Hover over Base64 text blocks to preview the first 50 decoded lines with automatic `Content-Type` charset detection (UTF-8, Windows-1251, ISO-8859, etc.), binary payload safeguard, and strict HTML escaping.
- **RFC 2047 Encoded-Word Preview**: Hover over `=?charset?B|Q?...?=` sequences (including adjacent multi-word runs) to preview decoded Unicode text with charset and encoding metadata.
- **Timestamp Preview**: Hover over RFC 5322 (`Date:`, `Received:`) or MBOX `From ` timestamps to view **Local Time**, **UTC**, and **relative time** (e.g., *2 hours ago*).

## Live Email Preview

- **Side-by-Side HTML Preview** (`language-eml:email-preview`, <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>1</kbd>): Renders the selected HTML or extracted `<html>...</html>` body in a sandboxed split pane (`allow-same-origin`, scripts disabled).

## Commands & Keymaps

Access email actions from the **Command Palette** (`Email: ...`), the right-click **`Email`** menu, **`Packages > Email`**, or keyboard shortcuts:

- **Export Attachment to File** (`language-eml:export-attachment`): Extracts Base64, Quoted-Printable, or plain-text attachments from the active selection, contiguous Base64 block, or enclosing MIME part; decodes RFC 2047 and RFC 2231 `filename*` names, sanitizes path traversal and reserved characters, and writes to a non-clobbering destination via the save dialog.
- **Generate Delivery Report** (`language-eml:generate-delivery-report`): Parses chronological `Received:` headers and envelope metadata (`Subject`, `From`, `To`, `Cc`, `Delivered-To`, `Date`) into a split-pane Markdown report containing a fenced `eml` header summary, a Sender → Relay → Recipient delay table (with negative clock-skew warnings), a Mermaid `pie` chart, and a horizontal Mermaid `flowchart LR`.
- **Anonymize Emails and Names** (`language-eml:anonymize`): 2-pass identity-based redaction that consistently replaces unique email addresses and quoted, unquoted, or RFC 2047 encoded-word display names (plus standalone body mentions) while preserving CRLF/LF line endings, ID/MIME headers, MIME boundaries, Base64 payloads, and system role addresses (`noreply`, `postmaster`, `mailer-daemon`, etc.). Supports single-step Undo.
- **RFC 2047 Encoded-Words Decode** (`language-eml:encoded-words-decode`, <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>4</kbd>): Decodes Base64 (`B`) and Quoted-Printable (`Q`) encoded-words in place across UTF-8, Windows-1251, ISO-8859, KOI8-R, Shift-JIS, and more, collapsing adjacent linear whitespace per RFC 2047 §6.2.
- **Quoted-Printable Decode / Encode** (`language-eml:quoted-printable-decode`, <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>2</kbd>; `language-eml:quoted-printable-encode`): Charset-aware in-place decoding (auto-detecting preceding `Content-Type` charset with UTF-8 and Windows-1251 fallbacks) and encoding.
- **Base64 Decode / Encode** (`language-eml:base64-decode`, <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>3</kbd>; `language-eml:base64-encode`): Charset-aware in-place decoding and encoding.
- **Context-Aware Comment Toggling** (`language-eml:toggle-comment`, <kbd>Cmd</kbd>/<kbd>Ctrl</kbd>+<kbd>/</kbd>): Toggles RFC 5322 `( ... )` comments inside top-level and MIME part header blocks and `> ` reply quotes inside message bodies.

## Email Authoring Snippets

- Plain-Text email template
- HTML email template
- Multipart email template
- Attachments email template

## Performance, Security & Compatibility

- **Linear-Time ($O(N)$) ReDoS-Safe Parsing**: All parsers, decoders, hover detectors, and redactors avoid nested quantifiers and overlapping alternations, verified by automated performance tests (`npm test`).
- **Untrusted Input Safety**: Strict HTML escaping in hover tooltips, code-fence/table/Mermaid escaping in delivery reports, and path-traversal sanitization for exported attachments.
- **Pulsar & Legacy Atom Support**: Actively maintained for Pulsar (`>=1.0.0`) with `./scripts/link_pulsar.sh` for local `ppm` dev linking while remaining backwards-compatible with legacy Atom.
