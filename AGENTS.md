# AI Agent Guidelines & Project Architecture (AGENTS.md)

Welcome to `language-eml`. This document provides essential context, architectural rules, security constraints, and operational workflows for AI coding assistants and autonomous agents (such as GitHub Copilot, Cursor, Claude, Antigravity, Gemini CLI, and Codex) working within this repository.

---

## 1. Project Overview & Scope

- **Repository**: [`mariozaizar/language-eml`](https://github.com/mariozaizar/language-eml)
- **Website**: [`mariozaizar.github.io/language-eml`](https://mariozaizar.github.io/language-eml/)
- **Purpose**: Email file support (EML, MSG, MBX, MBOX) for Pulsar and Atom text editors.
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
│   └── language-eml.cson      # TextMate/Pulsar grammar definitions in CSON format
├── lib/
│   ├── language-eml.js        # Main package entry point, config, commands, hover lifecycle
│   ├── language-eml-view.js   # Preview renderer view and HTML body extraction logic
│   ├── email-parser.js        # Linear-time RFC 5322 / MIME / MBOX structural parser
│   ├── decoders.js            # Charset-aware Base64, Quoted-Printable, and RFC 2047 decoders
│   ├── attachments.js         # Attachment extraction, filename sanitization, non-clobbering save
│   ├── delivery-report.js     # Received: header parser and Markdown/Mermaid delivery report builder
│   ├── anonymizer.js          # 2-pass identity-based email and display-name anonymizer
│   ├── hover-previews.js      # Base64 image/text, RFC 2047, and timestamp hover HTML builders
│   └── hover-controller.js    # Native Pulsar/Atom marker overlay hover controller
├── keymaps/
│   └── language-eml.cson      # Default keyboard shortcuts (Ctrl+Alt+1, 2, 3, 4)
├── menus/
│   └── language-eml.cson      # Context and application menu registrations
├── snippets/
│   └── language-eml.cson      # Email authoring templates (basic, html, multipart, attachments)
├── styles/
│   └── language-eml.less      # Theme-aware preview and hover tooltip styles
├── scripts/
│   ├── link_pulsar.sh         # Helper to link/unlink local dev checkout via ppm/apm
│   └── sync_fixtures.sh       # Downloads & SHA-256-verifies fixture archives from mariozaizar/emails
├── spec/
│   ├── fixtures/emails/       # Synced raw email corpus from mariozaizar/emails (preserved raw bytes via .gitattributes)
│   └── *.test.js              # Unit & ReDoS tests (using Node.js native test runner)
├── docs/                      # Documentation, resources, and GitHub Pages promotional site (excluded via .npmignore)
├── .github/
│   ├── workflows/             # GitHub Actions CI (Tests, CodeQL, OSSAR, fixture sync, automated release)
│   ├── ISSUE_TEMPLATE/        # Structured YAML GitHub Issue Forms (bug_report.yml, feature_request.yml, config.yml)
│   ├── dependabot.yml         # Monthly dependency updates for npm and github-actions
│   ├── copilot-instructions.md# GitHub Copilot instructions pointer
│   └── PULL_REQUEST_TEMPLATE.md
├── ACCESSIBILITY.md           # Accessibility guidelines and feedback channel
├── ARCHITECTURE.md            # Internal module architecture and security/performance invariants
├── CHANGELOG.md               # Curated changelog following Keep a Changelog conventions
├── FEATURES.md                # Full feature reference guide
├── INSTALL.md                 # Installation and local development linking guide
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
- Direct production dependencies should remain minimal (`quoted-printable`, `utf8`, `windows-1251`).
- Legacy Ruby toolchains (`Gemfile`, `bundler`) are deliberately removed. Do not reintroduce them; release notes and testing are handled via modern Node.js and GitHub Actions.

---

## 4. Development & Verification Workflow

### Running Tests
Automated tests use Node.js's native test runner (no heavy framework dependencies required):

```bash
npm test
```

### Adding New Tests & Fixtures
- Raw email fixtures in `spec/fixtures/emails/` are synced from [`mariozaizar/emails`](https://github.com/mariozaizar/emails) via `./scripts/sync_fixtures.sh` (and weekly via `.github/workflows/sync-fixtures.yml`). Never edit synced fixtures directly; contribute fixture changes upstream to `mariozaizar/emails`.
- Add test cases under `spec/` asserting both positive match behavior and resistance to malformed/unclosed input.

---

## 5. Pull Requests & Release Conventions

### Pull Request Rules & Branch Protection
- **AI Contribution Policy**: All AI-assisted contributions must follow [AI_POLICY.md](AI_POLICY.md) (human accountability, local verification, human communication, and no unattended bot submissions).
- **Never Push Directly to Default Branch**: AI agents must never push commits directly to the default branch (`main`). Always create and push to a dedicated topic branch (e.g., `feat/*`, `fix/*`, `docs/*`).
- **Never Merge Pull Requests**: AI agents must never merge pull requests into the default branch (`main`). Merging is strictly reserved for human maintainers after reviewing changes, CI status, and release staging.
- All PRs must follow the structure defined in [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md) (`Description of the Change`, `Tasks`, `Benefits`, `Possible Drawbacks`, `References`).
- Keep PRs focused on a single change, bug fix, or dependency update.

### Changelog & Full Release Preparation by AI Agents
- AI coding agents **must** do all the work required to prepare a complete release in their PRs.
- Determine and propose the appropriate [Semantic Versioning (SemVer)](https://semver.org/) bump based on the scope of changes:
  - **Patch** (`1.4.x` -> `1.4.x+1`): Backwards-compatible bug fixes, test additions, documentation updates, or non-breaking regex optimizations.
  - **Minor** (`1.4.x` -> `1.5.0`): Backwards-compatible new features, dependency upgrades across major versions, new commands, snippets, or new MIME decoders.
  - **Major** (`1.4.x` -> `2.0.0`): Breaking grammar scope changes, removed commands, or dropped editor compatibility.
- Bump `"version"` in `package.json` to the proposed version.
- Stage the proposed version directly in `CHANGELOG.md` with today's date in `YYYY-MM-DD` (e.g., `## [v1.5.0](https://github.com/mariozaizar/language-eml/tree/v1.5.0) (YYYY-MM-DD)`), document all added/changed/fixed features under standard subheadings with PR links, and update the full changelog comparison link.
- Keep these entries synchronized and accurate as the PR evolves across commits and reviews.
- *Release Automation*: Agents propose the version bump in `package.json` and stage the release notes in `CHANGELOG.md`; the maintainer reviews and merges the PR. Merging into `main` automatically triggers [`.github/workflows/release.yml`](.github/workflows/release.yml), which extracts release notes from `CHANGELOG.md`, tags the commit (`vX.Y.Z`), and publishes the GitHub Release.
