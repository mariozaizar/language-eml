# language-eml

![language-eml](https://raw.githubusercontent.com/mariozaizar/language-eml/main/docs/images/social.png)

A feature-rich email toolkit for [Pulsar](https://packages.pulsar-edit.dev/packages/language-eml) and Atom (legacy), built on open RFC standards, created with ❤ by [@mariozaizar](https://about.me/mariozaizar) in California, US.

## Features

- Syntax highlighting (`.eml`, `.msg`, `.mbx`, `.mbox`, `.mboxz`, and extensionless RFC 5322 / Maildir files).
- Built-in navigation (message outline, cross-file `Message-ID` lookup) and structural code folding.
- Live email preview pane and hover previews (Base64 images/text, RFC 2047 encoded-words, timestamps).
- Decoding and encoding commands (Base64, Quoted-Printable, and RFC 2047 Encoded-Words).
- Save attachments to files.
- Delivery reports.
- Email address and display-name anonymization.
- Ready-to-use email templates (snippets).
- Keyboard shortcuts and context-aware reply-quote / header comment toggling.

See **[FEATURES.md](FEATURES.md)** for the full feature overview and keymaps.

## Screenshots

![Pulsar in dark mode](https://raw.githubusercontent.com/mariozaizar/language-eml/main/docs/images/dark.png)

![Pulsar in light mode](https://raw.githubusercontent.com/mariozaizar/language-eml/main/docs/images/light.png)

## Installation

Install **language-eml** directly from:

- **[Pulsar Package Registry](https://packages.pulsar-edit.dev/packages/language-eml)** (Pulsar)

Or via CLI:

```bash
ppm install language-eml
```

For legacy Atom installation (`apm`) and local development (`./scripts/link_pulsar.sh`) details, see **[INSTALL.md](INSTALL.md)**.

## References

- **Website**: [mariozaizar.github.io/language-eml](https://mariozaizar.github.io/language-eml/)
- **Documentation**:
  - [FEATURES.md](FEATURES.md)
  - [TODO.md](TODO.md)
  - [INSTALL.md](INSTALL.md)
  - [ARCHITECTURE.md](ARCHITECTURE.md)
  - [CHANGELOG.md](CHANGELOG.md)
  - [CONTRIBUTING.md](CONTRIBUTING.md)
  - [RELEASE.md](RELEASE.md)
- **Community & Policies**:
  - [ACCESSIBILITY.md](ACCESSIBILITY.md)
  - [SECURITY.md](SECURITY.md)
  - [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
  - [LICENSE.md](LICENSE.md)
- **Sibling Packages**:
  - [vscode-email](https://github.com/mariozaizar/vscode-email) *(VS Code & Open VSX)*
  - [email.sublime-syntax](https://github.com/mariozaizar/email.sublime-syntax) *(Sublime Text 4 & bat)*
  - [eml-tmLanguage](https://github.com/mariozaizar/eml-tmLanguage) *(Sublime Text 3 & TextMate 2)*
  - [zed-email](https://github.com/mariozaizar/zed-email) *(Zed)*
  - [emails](https://github.com/mariozaizar/emails) *(Shared test fixture corpus)*
