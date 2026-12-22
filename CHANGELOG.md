# Change Log

## [v1.10.0](https://github.com/mariozaizar/language-eml/tree/v1.10.0) (2026-12-21)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.9.0...v1.10.0)

**Navigation & Editing:**

- Add Message Outline / Symbols support (`lib/outline.js`) implementing Pulsar's `symbol.provider` (`v1.0.0`) service for `symbols-view` (`Cmd+R` / `Ctrl+R`) and the `Email: Show Message Outline` command (`language-eml:message-outline`), surfacing MBOX envelopes, Header Sections, `Message-ID` headers, MIME parts (including nested `multipart/*` and embedded `message/rfc822`), and attachments [\#67](https://github.com/mariozaizar/language-eml/pull/67) ([mariozaizar](https://github.com/mariozaizar))
- Add cross-file `Message-ID` lookup (`lib/message-id-lookup.js`) for `In-Reply-To` and `References` headers via `Email: Go to Referenced Message-ID` (`language-eml:goto-message-id`) and `symbols-view` project symbols / Go to Declaration, searching the active MBOX file and workspace email files (`.eml`, `.msg`, `.mbx`, `.mbox`, `.mboxz`) with bounded file and byte caps [\#67](https://github.com/mariozaizar/language-eml/pull/67) ([mariozaizar](https://github.com/mariozaizar))
- Add structural code folding (`lib/folding.js`) for header blocks, MIME parts, Base64 payload blocks, and MBOX messages via `Email: Fold Header Blocks`, `Email: Fold MIME Parts`, `Email: Fold Base64 Blocks`, and `Email: Unfold All Email Regions` commands [\#67](https://github.com/mariozaizar/language-eml/pull/67) ([mariozaizar](https://github.com/mariozaizar))
- Add email template commands (`lib/templates.js`) under **Email > Templates** (`New Plain-Text Email`, `New HTML Email`, `New Multipart Email`) matching `vscode-email` with live RFC 5322 UTC `Date:` and `Message-ID:` headers [\#67](https://github.com/mariozaizar/language-eml/pull/67) ([mariozaizar](https://github.com/mariozaizar))
- Add unit and linear-time ReDoS test coverage in `spec/navigation.test.js`, register `providedServices['symbol.provider']` in `package.json`, streamline `menus/language-eml.cson` (removing shortcut/UI-only items, reordering groups, renaming labels to `Preview Contents`, `Encoded-Words > Decode`, `Save Attachment`, `See Delivery Report`, and `Anonymize Email Addresses`, and renaming command IDs `language-eml:save-attachment` and `language-eml:see-delivery-report`), and update `FEATURES.md`, `README.md`, and `TODO.md` [\#67](https://github.com/mariozaizar/language-eml/pull/67) ([mariozaizar](https://github.com/mariozaizar))
- Update light/dark Pulsar screenshots (`docs/images/light.png`, `docs/images/dark.png`), add the Pulsar app badge (`docs/images/app.png`) overlay in the bottom-right corner of the promo site hero screenshot, remove the duplicate `demo/` directory, and align `README.md` with `vscode-email` [\#67](https://github.com/mariozaizar/language-eml/pull/67) ([mariozaizar](https://github.com/mariozaizar))

## [v1.9.0](https://github.com/mariozaizar/language-eml/tree/v1.9.0) (2026-12-21)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.8.1...v1.9.0)

**Syntax Highlighting:**

- Highlight authentication and security headers (`DKIM-Signature`, `ARC-Seal`, `ARC-Message-Signature`, `ARC-Authentication-Results`, `Authentication-Results`, `Received-SPF`, `DMARC`, `BIMI`, and `X-*-DKIM-Signature`) with a dedicated `support.type.header.auth.eml` scope in `grammars/language-eml.cson` [\#66](https://github.com/mariozaizar/language-eml/pull/66) ([mariozaizar](https://github.com/mariozaizar))
- Highlight custom `X-*` headers with a dedicated `entity.other.attribute-name.header.x-header.eml` scope [\#66](https://github.com/mariozaizar/language-eml/pull/66) ([mariozaizar](https://github.com/mariozaizar))
- Add structured `Received:` delivery trace highlighting for `from`, `by`, `via`, `with`, `id`, `for`, and `tls` clauses, relay domains, MTA protocols, queue IDs, parenthesized TLS/metadata comments, RFC 5322 timestamps, and IPv4/IPv6 addresses (including RFC 5321 `[IPv6:...]` literals) [\#66](https://github.com/mariozaizar/language-eml/pull/66) ([mariozaizar](https://github.com/mariozaizar))
- Expand RFC 2047 encoded-word highlighting (`=?charset?B|Q?...?=`) to support both Base64 (`B`) and Quoted-Printable (`Q`) encodings across arbitrary charsets and optional language tags, and add RFC 2231 parameter continuation and extended language-tag highlighting (`filename*0*=utf-8'en'...`) with `%XX` escape scopes [\#66](https://github.com/mariozaizar/language-eml/pull/66) ([mariozaizar](https://github.com/mariozaizar))
- Embed syntax highlighting for additional MIME body types in both multipart and single-part messages (with `Content-Transfer-Encoding: base64` overrides): XML (`text.xml`), JSON (`source.json`), Calendar invites (`text/calendar` / `.ics`), Diff / Patch (`source.diff`), nested emails (`message/rfc822`), and RFC 3464 Delivery Status Notifications (`message/delivery-status`) [\#66](https://github.com/mariozaizar/language-eml/pull/66) ([mariozaizar](https://github.com/mariozaizar))
- Add multi-message MBOX `From ` envelope highlighting (`meta.envelope.mbox.eml`), closing MIME boundary matching (`keyword.control.boundary.end.eml`), and MBOX `From ` context resets across multiline grammar rules [\#66](https://github.com/mariozaizar/language-eml/pull/66) ([mariozaizar](https://github.com/mariozaizar))
- Add unit and linear-time ReDoS test coverage (`< 10ms`) for all new grammar rules in `spec/grammar.test.js`, relax CI ReDoS timing assertions to `< 10ms`, and update `FEATURES.md` and `TODO.md` [\#66](https://github.com/mariozaizar/language-eml/pull/66) ([mariozaizar](https://github.com/mariozaizar))

## [v1.8.1](https://github.com/mariozaizar/language-eml/tree/v1.8.1) (2026-12-19)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.8.0...v1.8.1)

**Menus, Commands & Grammar Naming:**

- Rename user-facing menu labels (`menus/language-eml.cson`) and grammar display name (`grammars/language-eml.cson`) from `Email (EML)` to `Email` while preserving `scopeName: 'text.eml.basic'` and the `language-eml` package name per Pulsar conventions [\#65](https://github.com/mariozaizar/language-eml/pull/65) ([mariozaizar](https://github.com/mariozaizar))
- Add explicit `Email: ...` Command Palette `displayName` descriptors in `lib/language-eml.js` while keeping all `language-eml:*` command IDs stable for backwards-compatible user keymaps [\#65](https://github.com/mariozaizar/language-eml/pull/65) ([mariozaizar](https://github.com/mariozaizar))
- Fix preview menu entries in `menus/language-eml.cson` to invoke the registered `language-eml:email-preview` command instead of `language-eml:html-preview` [\#65](https://github.com/mariozaizar/language-eml/pull/65) ([mariozaizar](https://github.com/mariozaizar))
- Migrate `EMLView` (`lib/language-eml-view.js`) from legacy `atom-space-pen-views` / `space-pen` to native DOM (`document.createElement` + `getElement()`), removing `atom-space-pen-views` from `package.json` and eliminating Pulsar's `document.registerElement` Deprecation Cop warning [\#65](https://github.com/mariozaizar/language-eml/pull/65) ([mariozaizar](https://github.com/mariozaizar))
- Fix `Failed to construct 'URL': Invalid URL` warning when opening files in Pulsar by guarding `emlOpener(uri)` in `lib/language-eml.js` to ignore non-`eml-preview:` URIs and filesystem paths [\#65](https://github.com/mariozaizar/language-eml/pull/65) ([mariozaizar](https://github.com/mariozaizar))
- Add unit tests in `spec/grammar.test.js` verifying menu/grammar labels, `Email: ` Command Palette display names, and menu/keymap command registration parity, and update `FEATURES.md` and `TODO.md` [\#65](https://github.com/mariozaizar/language-eml/pull/65) ([mariozaizar](https://github.com/mariozaizar))

## [v1.8.0](https://github.com/mariozaizar/language-eml/tree/v1.8.0) (2026-12-18)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.7.2...v1.8.0)

**New Features & Editing:**

- Add `.mboxz` file extension support in `grammars/language-eml.cson` (`fileTypes`) and `package.json` (`keywords`) [\#64](https://github.com/mariozaizar/language-eml/pull/64) ([mariozaizar](https://github.com/mariozaizar))
- Add linear-time `firstLineMatch` auto-detection in `grammars/language-eml.cson` for extensionless RFC 5322 / Maildir files (`From <sender> <day>`, `Return-Path:`, `Delivered-To:`, `Received:`, `MIME-Version:`, `Message-ID:`, `From:`, `To:`, `Subject:`, `Date:`) [\#64](https://github.com/mariozaizar/language-eml/pull/64) ([mariozaizar](https://github.com/mariozaizar))
- Add context-aware reply-quote (`> `) and RFC 5322 header comment (`( ... )`) toggling (`lib/comment-toggle.js`, `language-eml:toggle-comment`, `Cmd+/` / `Ctrl+/` keymap, and `commentStart: '> '` in `settings/language-eml.cson`) [\#64](https://github.com/mariozaizar/language-eml/pull/64) ([mariozaizar](https://github.com/mariozaizar))
- Migrate package entry point from CoffeeScript (`lib/language-eml.coffee`) and legacy `'use babel'` preview (`lib/language-eml-view.js`) to strict CommonJS JavaScript (`lib/language-eml.js`, `lib/language-eml-view.js`), removing `coffeelint.json` and unused `spec/language-eml-spec.coffee` [\#64](https://github.com/mariozaizar/language-eml/pull/64) ([mariozaizar](https://github.com/mariozaizar))
- Add ESLint flat config (`eslint.config.mjs`), `npm run lint` (`eslint . && bash -n scripts/*.sh`), and run linting in `.github/workflows/tests.yml` [\#64](https://github.com/mariozaizar/language-eml/pull/64) ([mariozaizar](https://github.com/mariozaizar))
- Add unit and ReDoS test suites in `spec/grammar.test.js` and `spec/comment-toggle.test.js` and update `README.md`, `FEATURES.md`, `ARCHITECTURE.md`, `AGENTS.md`, `docs/index.html`, and `TODO.md` [\#64](https://github.com/mariozaizar/language-eml/pull/64) ([mariozaizar](https://github.com/mariozaizar))

## [v1.7.2](https://github.com/mariozaizar/language-eml/tree/v1.7.2) (2026-12-18)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.7.1...v1.7.2)

**CI & Release Automation:**

- Add automatic Pulsar Package Registry (`packages.pulsar-edit.dev`) publishing step to `.github/workflows/release.yml` using the `PULSAR_API_TOKEN` repository secret (skipping cleanly if unset) and document setup and manual `ppm publish --tag` instructions in `RELEASE.md` [\#63](https://github.com/mariozaizar/language-eml/pull/63) ([mariozaizar](https://github.com/mariozaizar))
- Remove legacy `docs/screenshots.md` and its references from `docs/index.html` and `README.md` (with the site's feature CTA pointing to `FEATURES.md`) [\#63](https://github.com/mariozaizar/language-eml/pull/63) ([mariozaizar](https://github.com/mariozaizar))

## [v1.7.1](https://github.com/mariozaizar/language-eml/tree/v1.7.1) (2026-12-18)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.7.0...v1.7.1)

**Documentation & Promotional Site:**

- Add comprehensive [FEATURES.md](FEATURES.md), [INSTALL.md](INSTALL.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [ACCESSIBILITY.md](ACCESSIBILITY.md) documentation matching sister email repositories [\#62](https://github.com/mariozaizar/language-eml/pull/62) ([mariozaizar](https://github.com/mariozaizar))
- Add GitHub Actions unit test workflow (`.github/workflows/tests.yml`) running `npm test` on Node.js 20 and 22, and modernize `.github/ISSUE_TEMPLATE/` to structured YAML GitHub Issue Forms (`bug_report.yml`, `feature_request.yml`, `config.yml`) [\#62](https://github.com/mariozaizar/language-eml/pull/62) ([mariozaizar](https://github.com/mariozaizar))
- Update `docs/index.html` promotional site hero copy, 8-card feature grid (highlighting hover previews, attachment export, delivery reports, and PII anonymization), and link to `FEATURES.md` [\#62](https://github.com/mariozaizar/language-eml/pull/62) ([mariozaizar](https://github.com/mariozaizar))
- Update `README.md` (`Ctrl+Alt+4` shortcut and documentation links) and `AGENTS.md` (updated repository layout), and remove completed items from `TODO.md` [\#62](https://github.com/mariozaizar/language-eml/pull/62) ([mariozaizar](https://github.com/mariozaizar))

## [v1.7.0](https://github.com/mariozaizar/language-eml/tree/v1.7.0) (2026-12-18)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.6.0...v1.7.0)

**New Features & Hover Previews:**

- Add hover preview engine (`lib/hover-previews.js`) matching `zed-email` and `email.sublime-syntax` [\#61](https://github.com/mariozaizar/language-eml/pull/61) ([mariozaizar](https://github.com/mariozaizar)):
  - Inline image previews for Base64-encoded `PNG`, `JPEG`, and `GIF` attachments with magic-byte dimension detection and a 1 MB inline cap
  - Charset-aware decoded text previews for Base64 text blocks (first 50 lines with truncation notice, binary safeguard, and strict HTML escaping)
  - RFC 2047 encoded-word Unicode hover previews with charset and encoding metadata
  - Local time, UTC, and relative timestamp hover previews for `Date:`, `Received:`, and MBOX `From ` headers
- Add native Pulsar/Atom marker overlay hover controller (`lib/hover-controller.js`) scoped to `text.eml*` grammars with `language-eml.hoverPreviewsEnabled` setting (`lib/language-eml.coffee`) and theme-aware light/dark tooltip styles (`styles/language-eml.less`) [\#61](https://github.com/mariozaizar/language-eml/pull/61) ([mariozaizar](https://github.com/mariozaizar))
- Add unit and linear-time ReDoS test coverage in `spec/hover-previews.test.js` [\#61](https://github.com/mariozaizar/language-eml/pull/61) ([mariozaizar](https://github.com/mariozaizar))

## [v1.6.0](https://github.com/mariozaizar/language-eml/tree/v1.6.0) (2026-12-18)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.5.3...v1.6.0)

**New Features & Commands:**

- Add `Export Attachment to File` (`language-eml:export-attachment`) command with linear-time MIME structural parsing (`lib/email-parser.js`) and attachment extraction (`lib/attachments.js`) supporting Base64, Quoted-Printable, and plain-text attachments, RFC 2047 / RFC 2231 filename decoding, path-traversal sanitization, and non-clobbering save paths [\#60](https://github.com/mariozaizar/language-eml/pull/60) ([mariozaizar](https://github.com/mariozaizar))
- Add `Generate Delivery Report` (`language-eml:generate-delivery-report`) command (`lib/delivery-report.js`) matching `zed-email` and `email.sublime-syntax`, parsing chronological `Received:` headers into a split-pane Markdown report with a fenced `eml` header summary, Sender/Relay/Recipient delay table (with clock-skew indicators), Mermaid `pie` chart, and horizontal Mermaid `flowchart LR` [\#60](https://github.com/mariozaizar/language-eml/pull/60) ([mariozaizar](https://github.com/mariozaizar))
- Add `Anonymize Emails and Names` (`language-eml:anonymize`) command (`lib/anonymizer.js`) with 2-pass identity-based redaction for quoted, unquoted, and RFC 2047 encoded-word display names plus body mentions, while preserving CRLF/LF line endings, ID/MIME headers, MIME boundaries, Base64 payloads, and system role addresses [\#60](https://github.com/mariozaizar/language-eml/pull/60) ([mariozaizar](https://github.com/mariozaizar))
- Expose all three new commands in Pulsar/Atom context and `Packages > Email (EML)` menus (`menus/language-eml.cson`) and register command disposables cleanly in `lib/language-eml.coffee` [\#60](https://github.com/mariozaizar/language-eml/pull/60) ([mariozaizar](https://github.com/mariozaizar))
- Add comprehensive unit and linear-time ReDoS test coverage in `spec/commands.test.js` [\#60](https://github.com/mariozaizar/language-eml/pull/60) ([mariozaizar](https://github.com/mariozaizar))
- Add `scripts/link_pulsar.sh` helper script to link, unlink, and inspect local development installations in Pulsar/Atom via `ppm` (`--dev`, `--unlink`, `--status`) [\#60](https://github.com/mariozaizar/language-eml/pull/60) ([mariozaizar](https://github.com/mariozaizar))

## [v1.5.3](https://github.com/mariozaizar/language-eml/tree/v1.5.3) (2026-12-18)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.5.2...v1.5.3)

**Testing & Infrastructure:**

- Add `scripts/sync_fixtures.sh` and `.github/workflows/sync-fixtures.yml` to automatically download, SHA-256-verify, and sync the centralized raw email fixture corpus from [`mariozaizar/emails`](https://github.com/mariozaizar/emails) (`v2.1.0`, 36 fixtures) into `spec/fixtures/emails/` [\#59](https://github.com/mariozaizar/language-eml/pull/59) ([mariozaizar](https://github.com/mariozaizar))
- Replace legacy unsanitized `.eml` fixtures in `spec/fixtures/` with the sanitized `mariozaizar/emails` corpus and update unit tests (`spec/language-eml-view.test.js`, `spec/decoders.test.js`, `spec/language-eml-spec.coffee`) and documentation (`AGENTS.md`, `CONTRIBUTING.md`, `TODO.md`) [\#59](https://github.com/mariozaizar/language-eml/pull/59) ([mariozaizar](https://github.com/mariozaizar))
- Add `.gitattributes` to preserve exact raw bytes (including RFC 5322 `CRLF` line endings) in `spec/fixtures/emails/**` and exclude `scripts` and `.gitattributes` in `.npmignore` [\#59](https://github.com/mariozaizar/language-eml/pull/59) ([mariozaizar](https://github.com/mariozaizar))

## [v1.5.2](https://github.com/mariozaizar/language-eml/tree/v1.5.2) (2026-12-15)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.5.1...v1.5.2)

**Documentation & Promotional Site:**

- Add a single-page GitHub Pages promotional website in `docs/` (`index.html`, `styles.css`, `theme.js`, `.nojekyll`, and `docs/images/`) featuring Pulsar cosmic violet accents, top navigation (`Get Started`, `News`, `Sponsor`, dark/light theme toggle, GitHub link), Pulsar Package Registry & `ppm install language-eml` install CTAs, theme-switching light/dark editor screenshots (`light.png`, `dark.png`) with a full-resolution lightbox modal, an 8-card feature highlight grid, and footer links [\#54](https://github.com/mariozaizar/language-eml/pull/54) ([mariozaizar](https://github.com/mariozaizar))
- Replace `demo/demo.png` with separate high-resolution `demo/dark.png` and `demo/light.png` Pulsar screenshots (plus `demo/tool.png`) and update `README.md` accordingly [\#54](https://github.com/mariozaizar/language-eml/pull/54) ([mariozaizar](https://github.com/mariozaizar))
- Update `package.json` (`homepage`), `README.md`, `AGENTS.md`, and `docs/resources.md` to reference `https://mariozaizar.github.io/language-eml/`, and align `.github/PULL_REQUEST_TEMPLATE.md` with a `### Screenshots` section [\#54](https://github.com/mariozaizar/language-eml/pull/54) ([mariozaizar](https://github.com/mariozaizar))

## [v1.5.1](https://github.com/mariozaizar/language-eml/tree/v1.5.1) (2026-12-09)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.5.0...v1.5.1)

**Documentation:**

- Expand `TODO.md` with planned file format detection, syntax highlighting, navigation, hover preview, command, and fixture synchronization items [\#53](https://github.com/mariozaizar/language-eml/pull/53) ([mariozaizar](https://github.com/mariozaizar))

## [v1.5.0](https://github.com/mariozaizar/language-eml/tree/v1.5.0) (2026-11-29)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.4.6...v1.5.0)

**New Features & Standards Conformance:**

- Add comprehensive RFC 2047 Encoded-Words decoding (`language-eml:encoded-words-decode`) supporting Base64 (`B`) and Quoted-Printable (`Q`) encodings across non-UTF-8 character sets (`windows-1251`, `iso-8859-*`, `koi8-r`, `shift_jis`, etc.) via native `TextDecoder` [\#52](https://github.com/mariozaizar/language-eml/pull/52) ([mariozaizar](https://github.com/mariozaizar))
- Implement linear white-space collapsing between adjacent RFC 2047 encoded-words per RFC 2047 §6.2 [\#52](https://github.com/mariozaizar/language-eml/pull/52) ([mariozaizar](https://github.com/mariozaizar))
- Enhance Quoted-Printable and Base64 decoding (`language-eml:quoted-printable-decode`, `language-eml:base64-decode`) with MIME `Content-Type` charset detection from preceding buffer headers and editor encoding fallbacks [\#52](https://github.com/mariozaizar/language-eml/pull/52) ([mariozaizar](https://github.com/mariozaizar))
- Add dedicated `lib/decoders.js` module with strict non-backtracking, ReDoS-safe linear regex evaluations (< 5ms) and unit test coverage in `spec/decoders.test.js` [\#52](https://github.com/mariozaizar/language-eml/pull/52) ([mariozaizar](https://github.com/mariozaizar))
- Add explicit branch protection rules in `AGENTS.md` and `.github/copilot-instructions.md` forbidding AI agents from pushing directly or merging PRs into default branch (`master`) [\#52](https://github.com/mariozaizar/language-eml/pull/52) ([mariozaizar](https://github.com/mariozaizar))

## [v1.4.6](https://github.com/mariozaizar/language-eml/tree/v1.4.6) (2026-11-29)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.4.5...v1.4.6)

**Documentation & Visual Assets:**

- Replace legacy 2017 demo image in `README.md` Demos section with updated high-resolution Pulsar dark-theme screenshot (`demo/demo.png`) [\#51](https://github.com/mariozaizar/language-eml/pull/51) ([mariozaizar](https://github.com/mariozaizar))

## [v1.4.5](https://github.com/mariozaizar/language-eml/tree/v1.4.5) (2026-11-29)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.4.4...v1.4.5)

**Bug Fixes & Compatibility:**

- Fix `ERR_REQUIRE_ESM` package crash on Pulsar startup by pinning `windows-1251` to CommonJS release `^1.1.0` [\#50](https://github.com/mariozaizar/language-eml/pull/50) ([mariozaizar](https://github.com/mariozaizar))
- Add safe import and native `TextDecoder('windows-1251')` fallback in `lib/language-eml.coffee` [\#50](https://github.com/mariozaizar/language-eml/pull/50) ([mariozaizar](https://github.com/mariozaizar))
- Add `utf8` explicitly to `dependencies` in `package.json` [\#50](https://github.com/mariozaizar/language-eml/pull/50) ([mariozaizar](https://github.com/mariozaizar))
- Configure Dependabot to ignore major bumps on `windows-1251` that drop CommonJS support [\#50](https://github.com/mariozaizar/language-eml/pull/50) ([mariozaizar](https://github.com/mariozaizar))
- Add automated decoder test suite in `spec/decoders.test.js` validating CommonJS loading and Quoted-Printable decoding [\#50](https://github.com/mariozaizar/language-eml/pull/50) ([mariozaizar](https://github.com/mariozaizar))

## [v1.4.4](https://github.com/mariozaizar/language-eml/tree/v1.4.4) (2026-11-29)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.4.3...v1.4.4)

**Platform Focus & Modernization:**

- Transition primary editor focus from Atom to Pulsar across documentation, package metadata, and community guidelines [\#49](https://github.com/mariozaizar/language-eml/pull/49) ([mariozaizar](https://github.com/mariozaizar))
- Add Pulsar package registry badge and canonical links (`packages.pulsar-edit.dev/packages/language-eml`) in `README.md` and `docs/resources.md` [\#49](https://github.com/mariozaizar/language-eml/pull/49) ([mariozaizar](https://github.com/mariozaizar))
- Add explicit `"pulsar": ">=1.0.0"` engine compatibility, keywords (`pulsar`, `pulsar-package`, `rfc5322`), and updated description in `package.json` [\#49](https://github.com/mariozaizar/language-eml/pull/49) ([mariozaizar](https://github.com/mariozaizar))
- Document Atom sunset context while maintaining full backward-compatibility for legacy Atom installations [\#49](https://github.com/mariozaizar/language-eml/pull/49) ([mariozaizar](https://github.com/mariozaizar))
- Update GitHub repository About metadata: description, canonical Pulsar homepage URL, and Pulsar discovery topics [\#49](https://github.com/mariozaizar/language-eml/pull/49) ([mariozaizar](https://github.com/mariozaizar))

## [v1.4.3](https://github.com/mariozaizar/language-eml/tree/v1.4.3) (2026-11-29)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.4.2...v1.4.3)

**Documentation & Visual Assets:**

- Add official Open Graph social preview banner (`demo/social.png`) featuring Atom & Pulsar dark-mode syntax highlighting and RFC 5322 grammar badges [\#48](https://github.com/mariozaizar/language-eml/pull/48) ([mariozaizar](https://github.com/mariozaizar))
- Modernize `README.md` with social banner, Pulsar installation instructions, sister project links, and fix broken feature screenshot anchors [\#48](https://github.com/mariozaizar/language-eml/pull/48) ([mariozaizar](https://github.com/mariozaizar))
- Overhaul `docs/resources.md` with RFC standards (RFC 5322, RFC 2045, RFC 2047), modern Pulsar documentation, and secure HTTPS references [\#48](https://github.com/mariozaizar/language-eml/pull/48) ([mariozaizar](https://github.com/mariozaizar))
- Update `TODO.md` roadmap tracking completed unit test suite [\#48](https://github.com/mariozaizar/language-eml/pull/48) ([mariozaizar](https://github.com/mariozaizar))

## [v1.4.2](https://github.com/mariozaizar/language-eml/tree/v1.4.2) (2026-11-29)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.4.1...v1.4.2)

**Security & Documentation:**

- Add official open-source security policy in [`SECURITY.md`](SECURITY.md) covering supported versions, confidential vulnerability reporting channels, and response timelines [\#46](https://github.com/mariozaizar/language-eml/pull/46) ([mariozaizar](https://github.com/mariozaizar))
- Reference security policy in [`README.md`](README.md) and [`CONTRIBUTING.md`](CONTRIBUTING.md) [\#46](https://github.com/mariozaizar/language-eml/pull/46) ([mariozaizar](https://github.com/mariozaizar))

## [v1.4.1](https://github.com/mariozaizar/language-eml/tree/v1.4.1) (2026-11-29)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.4.0...v1.4.1)

**Documentation & Repository Hygiene:**

- Add comprehensive AI agent context, architecture guidelines, and end-to-end SemVer release preparation rules in [`AGENTS.md`](AGENTS.md), [`.github/copilot-instructions.md`](.github/copilot-instructions.md), and [`CONTRIBUTING.md`](CONTRIBUTING.md) [\#47](https://github.com/mariozaizar/language-eml/pull/47) ([mariozaizar](https://github.com/mariozaizar))
- Modernize README status badges with live GitHub release and CodeQL CI status [\#47](https://github.com/mariozaizar/language-eml/pull/47) ([mariozaizar](https://github.com/mariozaizar))
- Remove obsolete Travis CI configuration (`.travis.yml`) [\#47](https://github.com/mariozaizar/language-eml/pull/47) ([mariozaizar](https://github.com/mariozaizar))
- Remove redundant macOS install scripts (`osx_install.sh`, `osx_uninstall.sh`) in favor of standard editor package manager linking (`ppm link` / `apm link`) [\#47](https://github.com/mariozaizar/language-eml/pull/47) ([mariozaizar](https://github.com/mariozaizar))

## [v1.4.0](https://github.com/mariozaizar/language-eml/tree/v1.4.0) (2026-11-29)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.3.1...v1.4.0)

**Security & Dependency Updates:**

- Remove legacy Ruby toolchain (`Gemfile`, `Gemfile.lock`, `.ruby-version`) and bundler Dependabot configuration, resolving 4 ActiveSupport Dependabot security alerts (CVE-2026-126080, CVE-2026-33176, CVE-2026-33169, CVE-2026-33170) [\#45](https://github.com/mariozaizar/language-eml/pull/45) ([mariozaizar](https://github.com/mariozaizar))
- Bump `windows-1251` from 1.1.0 to 3.0.4 [\#44](https://github.com/mariozaizar/language-eml/pull/44) ([dependabot[bot]](https://github.com/apps/dependabot))

**CI & Maintenance:**

- Bump `github/codeql-action` from 1 to 4 across CodeQL and OSSAR workflows [\#43](https://github.com/mariozaizar/language-eml/pull/43) ([dependabot[bot]](https://github.com/apps/dependabot))
- Bump `actions/checkout` from 2 to 7 across CI and release workflows [\#42](https://github.com/mariozaizar/language-eml/pull/42) ([dependabot[bot]](https://github.com/apps/dependabot))
- Add explicit `permissions` and branch filtering on push triggers in CodeQL and OSSAR workflows to ensure secure SARIF uploads and eliminate unauthorized push scan failures [\#42](https://github.com/mariozaizar/language-eml/pull/42) ([mariozaizar](https://github.com/mariozaizar))

## [v1.3.1](https://github.com/mariozaizar/language-eml/tree/v1.3.1) (2026-11-29)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.3.0...v1.3.1)

**Security Fixes:**

- Fix Code Scanning Alert No. 1: Eliminate catastrophic regular expression backtracking (ReDoS) in HTML body extraction by replacing `/<html(.|\s)*<\/html>/` with non-backtracking `/<html[\s\S]*<\/html>/` in `lib/language-eml-view.js` [\#40](https://github.com/mariozaizar/language-eml/pull/40) ([mariozaizar](https://github.com/mariozaizar), [github-advanced-security[bot]](https://github.com/apps/github-advanced-security))
- Add automated unit test suite validating regex correctness and ReDoS attack resilience in `spec/language-eml-view.test.js`

## [v1.3.0](https://github.com/mariozaizar/language-eml/tree/v1.3.0) (2026-11-29)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.2.5...v1.3.0)

**Security & Dependency Updates:**

- Bump `activesupport` to 6.1.7.10, `concurrent-ruby` to 1.3.8, and `addressable` to 2.9.1 (resolves 12 CVE advisories) [\#37](https://github.com/mariozaizar/language-eml/pull/37) ([mariozaizar](https://github.com/mariozaizar), [dependabot[bot]](https://github.com/apps/dependabot))
- Bump addressable from 2.5.1 to 2.8.0 [\#33](https://github.com/mariozaizar/language-eml/pull/33) ([dependabot[bot]](https://github.com/apps/dependabot))
- Bump activesupport from 5.0.2 to 6.0.3.1 [\#27](https://github.com/mariozaizar/language-eml/pull/27) ([dependabot[bot]](https://github.com/apps/dependabot))
- Bump rake from 12.0.0 to 13.0.1 [\#26](https://github.com/mariozaizar/language-eml/pull/26) ([dependabot[bot]](https://github.com/apps/dependabot))

**Maintenance & Repository Improvements:**

- Maintenance fixes: automated tagging and release workflows, documentation modernization, and template updates [\#41](https://github.com/mariozaizar/language-eml/pull/41) ([mariozaizar](https://github.com/mariozaizar))
- Remove ~30 MB directory of unused screenshots [\#32](https://github.com/mariozaizar/language-eml/pull/32) ([Alhadis](https://github.com/Alhadis))
- Create ossar-analysis.yml [\#29](https://github.com/mariozaizar/language-eml/pull/29) ([mariozaizar](https://github.com/mariozaizar))
- Create codeql-analysis.yml [\#28](https://github.com/mariozaizar/language-eml/pull/28) ([mariozaizar](https://github.com/mariozaizar))

## [v1.2.5](https://github.com/mariozaizar/language-eml/tree/v1.2.5) (2019-06-17)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.2.4...v1.2.5)

**Fixed bugs:**

- HTML value and closing brace partially highlighted on Github [\#22](https://github.com/mariozaizar/language-eml/issues/22)

**Merged pull requests:**

- Fixes \#22 by adding single-part email detection \(HTML\) [\#25](https://github.com/mariozaizar/language-eml/pull/25) ([mariozaizar](https://github.com/mariozaizar))

## [v1.2.4](https://github.com/mariozaizar/language-eml/tree/v1.2.4) (2019-06-14)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.1.2...v1.2.4)

**Merged pull requests:**

- Fix package repo url [\#20](https://github.com/mariozaizar/language-eml/pull/20) ([wesinator](https://github.com/wesinator))

## [v1.1.2](https://github.com/mariozaizar/language-eml/tree/v1.1.2) (2019-06-14)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.1.1...v1.1.2)

**Fixed bugs:**

- Quoted-printable encoding unrecognized on GitHub [\#15](https://github.com/mariozaizar/language-eml/issues/15)
- IPv6 matching fix [\#23](https://github.com/mariozaizar/language-eml/pull/23) ([mariozaizar](https://github.com/mariozaizar))

**Closed issues:**

- IPv6 matching incomplete [\#21](https://github.com/mariozaizar/language-eml/issues/21)

**Merged pull requests:**

- Update issue templates [\#19](https://github.com/mariozaizar/language-eml/pull/19) ([mariozaizar](https://github.com/mariozaizar))
- Update issue templates [\#18](https://github.com/mariozaizar/language-eml/pull/18) ([mariozaizar](https://github.com/mariozaizar))
- Create CODE\_OF\_CONDUCT.md [\#17](https://github.com/mariozaizar/language-eml/pull/17) ([mariozaizar](https://github.com/mariozaizar))

## [v1.1.1](https://github.com/mariozaizar/language-eml/tree/v1.1.1) (2018-09-25)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.8.0...v1.1.1)

**Merged pull requests:**

- Refactor grammar and improve HTML highlighting [\#16](https://github.com/mariozaizar/language-eml/pull/16) ([Alhadis](https://github.com/Alhadis))

## [v0.8.0](https://github.com/mariozaizar/language-eml/tree/v0.8.0) (2017-09-13)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.7.1...v0.8.0)

**Merged pull requests:**

- Detect and decode headers with encoded-words [\#14](https://github.com/mariozaizar/language-eml/pull/14) ([mariozaizar](https://github.com/mariozaizar))

## [v0.7.1](https://github.com/mariozaizar/language-eml/tree/v0.7.1) (2017-08-17)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.7.0...v0.7.1)

**Fixed bugs:**

- User Pref: Invisibles \(spaces, line endings\) are overridden and disappear. [\#11](https://github.com/mariozaizar/language-eml/issues/11)

**Merged pull requests:**

- 🐞 Don't modify all show-invisibles preferences [\#13](https://github.com/mariozaizar/language-eml/pull/13) ([mariozaizar](https://github.com/mariozaizar))

## [v0.7.0](https://github.com/mariozaizar/language-eml/tree/v0.7.0) (2017-08-17)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.6.1...v0.7.0)

## [v0.6.1](https://github.com/mariozaizar/language-eml/tree/v0.6.1) (2017-04-19)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.6.0...v0.6.1)

**Fixed bugs:**

- Fallback to Windows1251 when UTF8 decoding fails [\#10](https://github.com/mariozaizar/language-eml/pull/10) ([mariozaizar](https://github.com/mariozaizar))

## [v0.6.0](https://github.com/mariozaizar/language-eml/tree/v0.6.0) (2017-04-18)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.5.0...v0.6.0)

**Merged pull requests:**

- Cleaning and refactoring [\#9](https://github.com/mariozaizar/language-eml/pull/9) ([mariozaizar](https://github.com/mariozaizar))

## [v0.5.0](https://github.com/mariozaizar/language-eml/tree/v0.5.0) (2017-03-16)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.4.2...v0.5.0)

**Merged pull requests:**

- Preview email's HTML [\#7](https://github.com/mariozaizar/language-eml/pull/7) ([mariozaizar](https://github.com/mariozaizar))

## [v0.4.2](https://github.com/mariozaizar/language-eml/tree/v0.4.2) (2017-02-22)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.4.1...v0.4.2)

**Merged pull requests:**

- Adds quoted-printable decode/encode [\#6](https://github.com/mariozaizar/language-eml/pull/6) ([mariozaizar](https://github.com/mariozaizar))

## [v0.4.1](https://github.com/mariozaizar/language-eml/tree/v0.4.1) (2017-02-16)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.4.0...v0.4.1)

**Closed issues:**

- N/A [\#1](https://github.com/mariozaizar/language-eml/issues/1)

**Merged pull requests:**

- Updated README images after Labday1 work. [\#5](https://github.com/mariozaizar/language-eml/pull/5) ([mariozaizar](https://github.com/mariozaizar))

## [v0.4.0](https://github.com/mariozaizar/language-eml/tree/v0.4.0) (2017-02-15)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.3.0...v0.4.0)

**Merged pull requests:**

- Adding a base64 text email inside the fixtures. [\#4](https://github.com/mariozaizar/language-eml/pull/4) ([mariozaizar](https://github.com/mariozaizar))
- Decode multiparts feature [\#3](https://github.com/mariozaizar/language-eml/pull/3) ([mariozaizar](https://github.com/mariozaizar))

## [v0.3.0](https://github.com/mariozaizar/language-eml/tree/v0.3.0) (2017-02-08)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.1.3...v0.3.0)

**Merged pull requests:**

- Cleaning and refactoring [\#2](https://github.com/mariozaizar/language-eml/pull/2) ([mariozaizar](https://github.com/mariozaizar))

## [v0.1.3](https://github.com/mariozaizar/language-eml/tree/v0.1.3) (2016-07-26)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.1.2...v0.1.3)

## [v0.1.2](https://github.com/mariozaizar/language-eml/tree/v0.1.2) (2016-07-22)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.1.1...v0.1.2)

## [v0.1.1](https://github.com/mariozaizar/language-eml/tree/v0.1.1) (2016-07-16)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.1.0...v0.1.1)

## [v0.1.0](https://github.com/mariozaizar/language-eml/tree/v0.1.0) (2016-07-14)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.0.6...v0.1.0)

## [v0.0.6](https://github.com/mariozaizar/language-eml/tree/v0.0.6) (2016-07-14)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.0.5...v0.0.6)

## [v0.0.5](https://github.com/mariozaizar/language-eml/tree/v0.0.5) (2016-07-14)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.0.4...v0.0.5)

## [v0.0.4](https://github.com/mariozaizar/language-eml/tree/v0.0.4) (2016-07-14)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.0.3...v0.0.4)

## [v0.0.3](https://github.com/mariozaizar/language-eml/tree/v0.0.3) (2016-07-14)
[Full Changelog](https://github.com/mariozaizar/language-eml/compare/v0.0.2...v0.0.3)

## [v0.0.2](https://github.com/mariozaizar/language-eml/tree/v0.0.2) (2016-07-11)


\* *This Change Log was automatically generated by [github_changelog_generator](https://github.com/skywinder/Github-Changelog-Generator)*