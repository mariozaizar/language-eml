# Architecture

This document outlines the internal architecture of `language-eml`, a Pulsar and legacy Atom package for reading, previewing, decoding, inspecting, and authoring raw email messages based on **RFC 5322**, **RFC 2045–2049 (MIME)**, and **RFC 2047 (Encoded-Words)**.

## Standards & Scope

- **RFC 5322**: Internet Message Format (headers, folding, addresses, timestamps, `Received:` delivery traces, Message-IDs)
- **RFC 2045–2049**: Multipurpose Internet Mail Extensions (MIME boundaries, multipart bodies, Base64 & Quoted-Printable encodings)
- **RFC 2047 / RFC 2231**: Internationalized header encoded-words (`=?charset?B|Q?...?=`) and extended parameter filenames (`filename*=`)
- **Target Formats**: `.eml`, `.msg`, `.mbx`, `.mbox`, `.mboxz`, and extensionless RFC 5322 / Maildir files

## Module Overview

Core parsing, decoding, redaction, and preview formatting are isolated in pure CommonJS Node.js modules under `lib/` so they can be verified directly with Node's native test runner (`npm test`) without requiring a running Pulsar/Electron process.

```mermaid
flowchart TD
    Entry["lib/language-eml.coffee<br/>(Package Lifecycle, Config & Commands)"]

    subgraph Core["Pure Node.js Core Modules (Zero Editor Runtime Deps)"]
        Parser["lib/email-parser.js<br/>(Linear-Time RFC 5322 / MIME / MBOX Parser)"]
        Decoders["lib/decoders.js<br/>(Base64, Quoted-Printable, RFC 2047)"]
        Attachments["lib/attachments.js<br/>(Extraction, Sanitization, Non-Clobbering Save)"]
        Delivery["lib/delivery-report.js<br/>(Received: Hop Parser, Markdown + Mermaid)"]
        Anon["lib/anonymizer.js<br/>(2-Pass Identity & PII Redactor)"]
        HoverCore["lib/hover-previews.js<br/>(Image/Text Base64, RFC 2047, Timestamp HTML)"]
    end

    subgraph EditorUI["Pulsar / Atom UI Integration"]
        HoverUI["lib/hover-controller.js<br/>(Native Marker Overlay Controller)"]
        HtmlView["lib/language-eml-view.js<br/>(Sandboxed Split-Pane HTML Preview)"]
        Grammar["grammars/language-eml.cson<br/>(TextMate Grammar)"]
        Assets["menus/, keymaps/, snippets/, styles/"]
    end

    Entry --> Decoders
    Entry --> Attachments
    Entry --> Delivery
    Entry --> Anon
    Entry --> HoverUI
    Entry --> HtmlView
    Attachments --> Parser
    Attachments --> Decoders
    Delivery --> Parser
    Delivery --> Decoders
    Anon --> Decoders
    HoverUI --> HoverCore
    HoverCore --> Decoders
```

## Key Components

- **`grammars/language-eml.cson`**: TextMate/Pulsar grammar (`scopeName: text.eml.basic`) highlighting RFC 5322 headers, MIME boundaries, Quoted-Printable, Base64, IPv4/IPv6 addresses, and embedded HTML.
- **`lib/language-eml.coffee`**: Package entry point registering commands, workspace opener (`eml-preview://`), `HoverController`, and the `language-eml.hoverPreviewsEnabled` setting.
- **`lib/email-parser.js`**: Linear-time $O(N)$ structural parser for MBOX envelopes, folded headers, nested MIME parts (capped at depth 8), and Base64 blocks (header scan capped at 5,000 lines).
- **`lib/decoders.js`**: Charset-aware Base64, Quoted-Printable, and RFC 2047 encoded-word decoders with `TextDecoder` and `windows-1251` fallbacks.
- **`lib/attachments.js`**: Extracts Base64, Quoted-Printable, or plain-text attachments, decodes RFC 2047/2231 filenames, strips path traversal/control characters, and resolves non-clobbering save paths.
- **`lib/delivery-report.js`**: Parses chronological `Received:` hops into Markdown relay tables, Mermaid `pie` charts, and horizontal Mermaid `flowchart LR` diagrams with code-fence/table escaping.
- **`lib/anonymizer.js`**: 2-pass identity-based anonymizer preserving CRLF/LF endings, ID/MIME headers, MIME boundaries, Base64 blocks, and system role addresses.
- **`lib/hover-previews.js` & `lib/hover-controller.js`**: Builds HTML-escaped hover cards (PNG/JPEG/GIF inline images, 50-line Base64 text, RFC 2047 Unicode, Local/UTC/relative timestamps) and renders them via native Pulsar/Atom marker overlays.
- **`lib/language-eml-view.js`**: Sandboxed split-pane HTML preview view (`sandbox="allow-same-origin"`, scripts disabled).
- **`spec/`**: Native Node.js unit and ReDoS performance test suite (`spec/*.test.js`) backed by sanitized fixtures synced from [`mariozaizar/emails`](https://github.com/mariozaizar/emails) via `scripts/sync_fixtures.sh`.

## Security & Performance Invariants

- **Linear-Time ($O(N)$) Regexes**: All parsers and transforms avoid nested quantifiers and overlapping alternations, verified by automated $< 5\text{ ms}$ pathological input tests.
- **Untrusted Input Escaping**: All untrusted email headers and decoded Base64 text are strictly HTML-escaped in hover tooltips and code-fence/table-escaped in delivery reports.
- **Safe File Writes**: Exported attachment filenames are sanitized to a single path segment and never overwrite existing files without user confirmation.
