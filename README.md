![social](https://raw.githubusercontent.com/mariozaizar/language-eml/main/demo/social.png)

[![Pulsar package](https://img.shields.io/badge/Pulsar-language--eml-5942f4?style=flat-square)](https://packages.pulsar-edit.dev/packages/language-eml)
[![GitHub release](https://img.shields.io/github/v/release/mariozaizar/language-eml?include_prereleases&style=flat-square)](https://github.com/mariozaizar/language-eml/releases)
[![CI Status](https://img.shields.io/github/actions/workflow/status/mariozaizar/language-eml/codeql-analysis.yml?branch=main&label=CodeQL&style=flat-square)](https://github.com/mariozaizar/language-eml/actions)
[![GitHub issues](https://img.shields.io/github/issues/mariozaizar/language-eml.svg?style=flat-square)](https://github.com/mariozaizar/language-eml/issues)
[![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](https://raw.githubusercontent.com/mariozaizar/language-eml/main/LICENSE.md)

# Language-eml

Email support for **Pulsar** and **Atom** (legacy) text editors, created by [@mariozaizar](https://about.me/mariozaizar).

Supports `.eml`, `.msg`, `.mbx`, and `.mbox` files.

---

## Features

> :bulb: Sublime Text and `bat` users, check out [email.sublime-syntax](https://github.com/mariozaizar/email.sublime-syntax).

* **Grammar**:
  * [Syntax highlighting](docs/screenshots.md#syntax-highlighting) for `.eml`, `.msg`, `.mbx`, and `.mbox` files based on [RFC 5322](https://tools.ietf.org/html/rfc5322).
* **Snippets**:
  * [Plain-Text email template](docs/screenshots.md#plain-text-email-template).
  * HTML email template.
  * [Multipart email template](docs/screenshots.md#multipart-email-template).
  * Attachments email template.
* **Hover Previews** *(configurable via `language-eml.hoverPreviewsEnabled`)*:
  * Inline image preview on hover for Base64-encoded `PNG`, `JPEG`, and `GIF` attachments (with dimensions and size).
  * Decoded text preview on hover for Base64 text blocks (first 50 lines, charset-aware).
  * RFC 2047 encoded-word Unicode preview with charset and encoding metadata.
  * Local time, UTC, and relative timestamp preview on hover for `Date:`, `Received:`, and MBOX `From ` headers.
* **Commands**:
  * [Preview email](docs/screenshots.md#email-preview) rendered live in a split pane.
  * [Base64 decoding](docs/screenshots.md#base64-decoding) for MIME encoded content.
  * [Quoted-Printable decoding](docs/screenshots.md#qp-quoted-printable-decoding) supporting UTF-8 and Windows-1251.
  * RFC 2047 Encoded-Words decoding (`language-eml:encoded-words-decode`).
  * Export Attachment to File (`language-eml:export-attachment`) for Base64, Quoted-Printable, and plain-text MIME attachments.
  * Generate Delivery Report (`language-eml:generate-delivery-report`) parsing `Received:` headers into a Markdown relay table, Mermaid `pie` chart, and horizontal Mermaid `flowchart LR`.
  * Anonymize Emails and Names (`language-eml:anonymize`) to consistently redact personal email addresses and display names for safe sharing.
* **Keymaps (Shortcuts)**:
  * <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>1</kbd>: Email preview.
  * <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>2</kbd>: Quoted-printable decode.
  * <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>3</kbd>: Base64 decode.
  * <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>4</kbd>: Encoded-words decode.

See [FEATURES.md](FEATURES.md) for the complete feature guide.

---

## Installation

### Pulsar (Recommended)

1. Open **Settings** / **Preferences** (<kbd>Cmd</kbd>/<kbd>Ctrl</kbd> + <kbd>,</kbd>).
2. Navigate to **Install** and search for `language-eml`.
3. Or install via terminal using the Pulsar Package Manager (`ppm`):
   ```bash
   ppm install language-eml
   ```

### Atom (Legacy / Archived)

> [!NOTE]
> GitHub officially sunset Atom on December 15, 2022. `language-eml` remains backwards-compatible with legacy Atom installations, but ongoing development and community support are focused on [Pulsar](https://pulsar-edit.dev).

1. Open **Settings** / **Preferences** (<kbd>Cmd</kbd>/<kbd>Ctrl</kbd> + <kbd>,</kbd>).
2. Navigate to **Install** and search for `language-eml`.
3. Or install via terminal using the Atom Package Manager (`apm`):
   ```bash
   apm install language-eml
   ```

---

## Demos

See [docs/screenshots.md](docs/screenshots.md) for full visual demonstrations and animated GIFs.

![Pulsar Email Syntax Highlighting in dark mode](https://raw.githubusercontent.com/mariozaizar/language-eml/main/demo/dark.png)

![Pulsar Email Syntax Highlighting in light mode](https://raw.githubusercontent.com/mariozaizar/language-eml/main/demo/light.png)

---

## Development

Contributions are greatly appreciated. Please follow our [Contributing Guide](CONTRIBUTING.md) and [Release Process](RELEASE.md). For security vulnerabilities, please consult our [Security Policy](SECURITY.md).

---

## Links

* Website: [mariozaizar.github.io/language-eml](https://mariozaizar.github.io/language-eml/)
* Full Feature Guide: [FEATURES.md](FEATURES.md)
* Installation Guide: [INSTALL.md](INSTALL.md)
* Architecture: [ARCHITECTURE.md](ARCHITECTURE.md)
* Accessibility: [ACCESSIBILITY.md](ACCESSIBILITY.md)
* Pulsar Package Registry: [packages.pulsar-edit.dev/packages/language-eml](https://packages.pulsar-edit.dev/packages/language-eml)
* Email on Sublime Text & bat: [email.sublime-syntax](https://github.com/mariozaizar/email.sublime-syntax)
* Email on TextMate: [eml-tmLanguage](https://github.com/mariozaizar/eml-tmLanguage)
* Email on Pulsar & Atom: [language-eml](https://github.com/mariozaizar/language-eml)
* Security Policy: [SECURITY.md](SECURITY.md)
* Contributing Guide: [CONTRIBUTING.md](CONTRIBUTING.md)
* Code of Conduct: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
* Release Process: [RELEASE.md](RELEASE.md)
