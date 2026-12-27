# Contributing to language-eml

Thank you for considering contributing to `language-eml`!

> :bulb: Sublime Text and `bat` users, check out [email.sublime-syntax](https://github.com/mariozaizar/email.sublime-syntax).

---

## Development Setup

1. Fork and clone this repository:
   ```bash
   git clone https://github.com/<your-username>/language-eml.git
   cd language-eml
   ```
2. Install dependencies:
   ```bash
   npm install
   ```

To test changes live in an editor (Pulsar or legacy Atom):
- Use the helper script to link/unlink via `ppm` (with automatic `apm` fallback):
  ```bash
  ./scripts/link_pulsar.sh              # Link for normal Pulsar sessions
  ./scripts/link_pulsar.sh --dev        # Link for 'pulsar --dev' sessions
  ./scripts/link_pulsar.sh --unlink     # Unlink normal package link
  ./scripts/link_pulsar.sh --dev --unlink
  ./scripts/link_pulsar.sh --status     # Show active links
  ```
- Or run `ppm link` / `ppm link --dev` directly (or symlink to `~/.pulsar/packages/language-eml`).

---

## Testing & Verifying Changes

### 1. Automated Tests
Run the unit test suite using Node's test runner:
```bash
npm test
```

### 2. Manual & Visual Verification
- Open any sample email fixture from `spec/fixtures/emails/` (e.g. `spec/fixtures/emails/multipart/multipart_8bit_html.eml`, `spec/fixtures/emails/multipart/basic_multipart.eml`).
- Verify syntax highlighting across headers, MIME boundaries, Base64 payloads, and Quoted-Printable text.
- Test preview commands and shortcuts:
  - <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>1</kbd>: Email Preview
  - <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>2</kbd>: Quoted-Printable Decode
  - <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>3</kbd>: Base64 Decode

### 3. Inspecting Grammar Scopes
In your editor, open the Command Palette (<kbd>Cmd</kbd>/<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd>) and run:
`Editor: Log Cursor Scope` to inspect the scope tree under the cursor.

---

## Guidelines & Best Practices

- **Grammar & Scope Naming**: Ensure scopes follow standard TextMate/Pulsar/Atom naming conventions (e.g. `constant.language.eml`, `keyword.other.header.eml`, `markup.raw.quoted-printable.eml`).
- **Regular Expressions & ReDoS Prevention**: Avoid unbounded quantifier nesting (`(a+)+`) or overlapping alternations (`(.|\s)*`) to prevent catastrophic backtracking (ReDoS). Prefer unambiguous character classes such as `[\s\S]*`.
- **Backward Compatibility**: Ensure email headers and MIME constructs comply with standard RFC formats.

---

## Submitting Pull Requests

1. Create a feature branch from `main`.
2. Keep PRs focused on a single change or fix.
3. Add or update tests in `spec/` for any new functionality or bug fixes.
4. Fill out the checklist in the [Pull Request Template](.github/PULL_REQUEST_TEMPLATE.md).
5. Attach **before / after screenshots** illustrating any visual changes in highlighting or previewing.

## AI Contribution Policy

AI-assisted contributions are welcome when backed by human review, local verification, and human communication; unattended automated pull requests are not permitted. See [AI_POLICY.md](AI_POLICY.md) and [AGENTS.md](AGENTS.md) for details.

### Pull Request Lifecycle & Review Strategy

- **External Contributors**: You can focus purely on code and tests — you do not need to manually update `CHANGELOG.md` or manage version tags in your PR. Maintainers will handle changelog curation and release versioning upon merge.
- **AI Coding Agents**: Must perform end-to-end release preparation as outlined in [AGENTS.md](AGENTS.md), proposing appropriate SemVer version bumps in `package.json` and staging release notes directly in `CHANGELOG.md`.
- **Clean Merge & Automated Release**: Maintainers review and merge PRs directly into `main`. Merging automatically triggers [`.github/workflows/release.yml`](.github/workflows/release.yml) to tag the release and publish it on GitHub.

---

## Security Vulnerabilities

If you discover or suspect a security vulnerability, please do not open a public issue. Please follow our confidential reporting process outlined in [SECURITY.md](SECURITY.md).

---

## Release Process

For versioning conventions, automated GitHub Actions release workflows, and changelog management, see [RELEASE.md](RELEASE.md).

---

## References

- [RFC 5322: Internet Message Format](https://tools.ietf.org/html/rfc5322)
- [RFC 2045: MIME Part One: Format of Internet Message Bodies](https://tools.ietf.org/html/rfc2045)
- [RFC 2047: MIME Part Three: Message Header Extensions for Non-ASCII Text](https://tools.ietf.org/html/rfc2047)
