# GitHub Copilot Instructions for language-eml

This repository follows the architectural rules, security constraints, and conventions specified in [AGENTS.md](../AGENTS.md).

## Key Guidelines for Copilot Suggestions

1. **Security & ReDoS Immunity**:
   - Never generate regular expressions with overlapping alternations like `/(.|\s)*/`.
   - Always use deterministic classes like `[\s\S]*` for multiline content extraction.
   - Verify regex complexity is linear ($O(N)$).

2. **Language & Environment**:
   - `lib/language-eml.coffee` is written in CoffeeScript for Pulsar/Atom package lifecycle and commands.
   - `lib/language-eml-view.js` and `spec/*.test.js` are written in modern JavaScript (ES6+ / Node.js).
   - `grammars/email.cson` is written in CSON (CoffeeScript Object Notation) following TextMate grammar conventions.

3. **Testing**:
   - Tests run with Node.js built-in test runner: `npm test` (`node --test spec/*.test.js`).
   - When introducing or altering regexes or parsers, always add unit tests in `spec/` verifying both valid parsing and pathological unclosed input resilience.

4. **PR, Versioning & Release Guidelines**:
   - **Never push directly to default branch**: Never push commits directly to `master`. Always create and push to a topic branch (`feat/*`, `fix/*`, `docs/*`).
   - **Never merge PRs to default branch**: Never merge pull requests into `master`. Merging is strictly reserved for human maintainers.
   - Keep pull requests aligned with [.github/PULL_REQUEST_TEMPLATE.md](PULL_REQUEST_TEMPLATE.md).
   - Perform end-to-end release preparation for every PR: determine the appropriate SemVer bump (Major, Minor, or Patch), bump `"version"` in `package.json`, stage the new version block in `CHANGELOG.md` with the current date (`YYYY-MM-DD`), and update comparison links.
   - Keep changelog entries and PR descriptions synchronized as the PR evolves.
   - The maintainer reviews and merges; merging to `master` automatically tags and publishes the release via `.github/workflows/release.yml`.

5. **Standards Compliance**:
   - RFC 5322, RFC 2045, and RFC 2047 compliance.
