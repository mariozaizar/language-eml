# AI Agent Guidelines & Project Architecture (AGENTS.md)

Welcome to `language-eml`. This document provides essential context, architectural rules, security constraints, and operational workflows for AI coding assistants and autonomous agents (such as GitHub Copilot, Cursor, Claude, Antigravity, Gemini CLI, and Codex) working within this repository.

---

## 1. Project Overview & Scope

- **Repository**: [`mariozaizar/language-eml`](https://github.com/mariozaizar/language-eml)
- **Purpose**: Email file support (EML, MSG, MBX, MBOX) for Atom and Pulsar text editors.
- **Standards Conformance**:
  - [RFC 5322](https://tools.ietf.org/html/rfc5322): Internet Message Format
  - [RFC 2045](https://tools.ietf.org/html/rfc2045): MIME Part One (Format of Internet Message Bodies)
  - [RFC 2047](https://tools.ietf.org/html/rfc2047): MIME Part Three (Message Header Extensions for Non-ASCII Text)
- **Sister Project**: [`mariozaizar/email.sublime-syntax`](https://github.com/mariozaizar/email.sublime-syntax) (Sublime Text and `bat` syntax highlighting).

---

## 2. Repository Layout

```
.
├── grammars/
│   └── email.cson             # TextMate/Atom grammar definitions in CSON format
├── lib/
│   ├── language-eml.coffee    # Main package entry point, command registrations, decoders
│   └── language-eml-view.js   # Preview renderer view and HTML body extraction logic
├── keymaps/
│   └── language-eml.json      # Default keyboard shortcuts (Ctrl+Alt+1, 2, 3)
├── menus/
│   └── language-eml.json      # Context and application menu registrations
├── snippets/
│   └── language-eml.cson      # Email authoring templates (basic, html, multipart)
├── spec/
│   ├── fixtures/              # Sample .eml fixtures (basic, multipart, windows-1251)
│   └── *.test.js              # Unit tests (using Node.js native test runner)
├── docs/                      # Documentation and resources
├── .github/
│   ├── workflows/             # GitHub Actions CI (CodeQL, OSSAR, automated release)
│   ├── ISSUE_TEMPLATE/        # Standardized issue templates
│   ├── dependabot.yml         # Monthly dependency updates for npm and github-actions
│   ├── copilot-instructions.md# GitHub Copilot instructions pointer
│   └── PULL_REQUEST_TEMPLATE.md
├── CHANGELOG.md               # Curated changelog following Keep a Changelog conventions
├── package.json               # Package manifests, dependencies, scripts, engines
└── SECURITY.md                # Responsible disclosure and security policy
```

---

## 3. Critical Security & Engineering Invariants

### A. Strict Regular Expression Denial of Service (ReDoS) Prevention
- **Forbid Overlapping Alternations**: Never use patterns such as `/(.|\s)*/`, `/(a|a+)*/`, or `/(.*)*/`.
- **Use Deterministic Character Classes**: Always use explicit non-backtracking character classes such as `[\s\S]*` when capturing multiline blocks.
- **Execution Performance**: Any regular expression extracting HTML or MIME headers must evaluate in deterministic linear time ($O(N)$) and complete in $< 5\text{ ms}$ even on pathological unclosed inputs.
- **Automated Validation**: Always run or add tests in `spec/language-eml-view.test.js` to assert that pathological inputs do not cause exponential backtracking.

### B. Grammar Scopes & Backward Compatibility
- Grammars in `grammars/email.cson` must use standard TextMate scope names (e.g., `keyword.other.header.eml`, `constant.language.eml`, `markup.raw.quoted-printable.eml`).
- Do not make breaking renames to existing grammar scope selectors without maintainer coordination, as user editor themes depend on these identifiers.

### C. Dependency Hygiene
- Direct production dependencies should remain minimal (`atom-space-pen-views`, `quoted-printable`, `windows-1251`).
- Legacy Ruby toolchains (`Gemfile`, `bundler`) are deliberately removed. Do not reintroduce them; release notes and testing are handled via modern Node.js and GitHub Actions.

---

## 4. Development & Verification Workflow

### Running Tests
Automated tests use Node.js's native test runner (no heavy framework dependencies required):

```bash
npm test
```

### Adding New Tests & Fixtures
- Place sample email files under `spec/fixtures/`.
- Add test cases under `spec/` asserting both positive match behavior and resistance to malformed/unclosed input.

---

## 5. Pull Requests & Release Conventions

### Pull Request Rules
- All PRs must follow the structure defined in [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md) (`Description of the Change`, `Tasks`, `Benefits`, `Possible Drawbacks`, `References`).
- Keep PRs focused on a single change, bug fix, or dependency update.

### Versioning & Automated Releases
This project follows [Semantic Versioning (SemVer)](https://semver.org/):
- **Patch (`1.4.x`)**: Bug fixes, security patches, docs, or non-breaking regex optimizations.
- **Minor (`1.x.0`)**: Dependency upgrades across major versions, new commands, snippets, or new MIME decoders.
- **Major (`x.0.0`)**: Breaking grammar scope changes, dropped engine compatibility.

When a PR bumping `"version"` in `package.json` is merged into `master`, [`.github/workflows/release.yml`](.github/workflows/release.yml) automatically extracts the release notes from `CHANGELOG.md`, tags the commit (`vX.Y.Z`), and publishes the GitHub release.
