# Release Process

This document details the release process for `language-eml`.

This package follows [Semantic Versioning (SemVer)](https://semver.org/). Releases are published as GitHub Releases and tagged with `v<version>`.

---

## Managing External Pull Requests

When receiving contributions from external contributors, follow **Clean Feature Merge & Post-Merge Release**:

1. **Review & Merge Cleanly**:
   - Review code for correctness, performance, and security.
   - Do **not** require contributors to update `CHANGELOG.md` or bump versions in their PR.
   - Merge the pull request directly into `main` as-is, ensuring the contributor receives full git commit authorship and credit on GitHub.
2. **Post-Merge Release Curation**:
   - On `main` (or in a release preparation PR), update `CHANGELOG.md` under `[Unreleased]` with clear user-facing descriptions and contributor credit.
   - When ready for release, bump `"version"` in `package.json` and move `[Unreleased]` changes into a versioned section in `CHANGELOG.md`.

---

## Pre-Release Checklist

Before cutting a new release:

1. **Update `package.json`**:
   - Bump `"version"` (e.g. `"1.2.6"`) according to SemVer.
2. **Update `CHANGELOG.md`**:
   - Move entries from `## [Unreleased]` into a new version section:
     ```markdown
     ## [v1.2.6](https://github.com/mariozaizar/language-eml/tree/v1.2.6) (YYYY-MM-DD)
     [Full Changelog](https://github.com/mariozaizar/language-eml/compare/v1.2.5...v1.2.6)
     ```
3. **Verify Tests**:
   - Run `npm test` locally to ensure all tests pass.
4. **Merge to `main`**:
   - Merge the release PR into `main`.

---

## Cutting a Release

### Method 1: Automatic on Merge to `main` (Default & Recommended)

The repository's release workflow (`.github/workflows/release.yml`) automatically monitors pushes to `main`:

1. When a PR is merged into `main` that modifies `"version"` in `package.json`:
   - GitHub Actions detects the new version (e.g., `1.2.6`).
   - Verifies that Git tag `v1.2.6` does not already exist.
   - Extracts the version's release notes from `CHANGELOG.md` (or falls back to `[Unreleased]`).
   - Creates and pushes the annotated Git tag (`v1.2.6`).
   - Publishes the **GitHub Release** combining the changelog notes and GitHub auto-generated release notes.
   - Publishes the new tag to the **Pulsar Package Registry** (`packages.pulsar-edit.dev`) when the `PULSAR_API_TOKEN` repository secret is configured.
2. If the tag already exists (or the version was not modified), the workflow cleanly skips without error.

---

### Method 2: Manual Trigger via GitHub Actions

If you need to trigger a release manually:

1. Navigate to the **Actions** tab on GitHub:
   - Select the **Release** workflow in the left sidebar.
   - Click **Run workflow** against the `main` branch.
2. Or trigger it via the GitHub CLI:
   ```bash
   gh workflow run release.yml
   ```

---

### Method 3: Manual Git Tag, Release & Pulsar Publish

If preferred, you can tag locally, create the GitHub Release via `gh`, and publish to the Pulsar Package Registry via `ppm`:

```bash
git checkout main
git pull origin main
git tag -a v1.2.6 -m "Release v1.2.6"
git push origin v1.2.6
gh release create v1.2.6 --generate-notes
ppm publish --tag v1.2.6
```

---

## Pulsar Package Registry Publishing

To enable automatic publishing to [`packages.pulsar-edit.dev`](https://packages.pulsar-edit.dev/packages/language-eml) from `.github/workflows/release.yml`:

1. Sign in with GitHub at [`web.pulsar-edit.dev`](https://web.pulsar-edit.dev) and copy your Pulsar API token from your account page.
2. Add it as a GitHub Actions repository secret named `PULSAR_API_TOKEN` under **Settings → Secrets and variables → Actions**.

To publish an already-tagged release manually from your machine:

```bash
ppm login
ppm publish --tag v1.7.0
ppm view language-eml
```
