[![GitHub release](https://img.shields.io/github/v/release/mariozaizar/language-eml?include_prereleases&style=flat-square)](https://github.com/mariozaizar/language-eml/releases)
[![CI Status](https://img.shields.io/github/actions/workflow/status/mariozaizar/language-eml/codeql-analysis.yml?branch=master&label=CodeQL&style=flat-square)](https://github.com/mariozaizar/language-eml/actions)
[![GitHub issues](https://img.shields.io/github/issues/mariozaizar/language-eml.svg?style=flat-square)](https://github.com/mariozaizar/language-eml/issues)
[![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](https://raw.githubusercontent.com/mariozaizar/language-eml/master/LICENSE.md)

# Email support for Atom & Pulsar

Adds syntax highlighting, snippets, shortcuts, and commands to Email files in Atom and Pulsar.

![screen shot 2017-03-15 at 4 04 39 pm](https://cloud.githubusercontent.com/assets/164819/23974678/b8134482-0999-11e7-8af7-a10b1cbd7711.png)

## Features

> :bulb: Sublime Text and `bat` users, check out [email.sublime-syntax](https://github.com/mariozaizar/email.sublime-syntax).

* Grammar:
  * [Syntax highlighting](#eml-grammar) for `.eml`, `.msg`, `.mbx` and `.mbox` files.
* Snippets:
  * [Plain-Text email template](#eml-snippets-basic).
  * HTML email template.
  * [Multipart email template](#eml-snippets-multipart).
  * Attachments email template.
* Commands:
  * [Preview email](#eml-preview).
  * [To decode/encode base64](#eml-decode-base64).
  * [To decode/encode quoted-printable](#eml-quote-printable-decode).
* Keymaps (shortcuts):
  * <kbd>ctrl-alt-1</kbd> for email preview.
  * <kbd>ctrl-alt-2</kbd> for quoted-printable decode.
  * <kbd>ctrl-alt-3</kbd> for base64 decode.

## Install

- **Pulsar**: Preferences → Install → Search `language-eml` (or run `ppm install language-eml`)
- **Atom**: Preferences → Install → Search `language-eml`

## Development

Contributions are greatly appreciated. Please follow our [Contributing Guide](CONTRIBUTING.md) and [Release Process](RELEASE.md). For security vulnerabilities, please consult our [Security Policy](SECURITY.md).
