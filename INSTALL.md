# Installation

## Pulsar Package Registry (Recommended)

1. Open **Settings** / **Preferences** (<kbd>Cmd</kbd>/<kbd>Ctrl</kbd> + <kbd>,</kbd>) in [Pulsar](https://pulsar-edit.dev).
2. Navigate to **Install** and search for `language-eml`.
3. Click **Install**, or install from the terminal using the Pulsar Package Manager (`ppm`):
   ```bash
   ppm install language-eml
   ```

## Atom (Legacy / Archived)

> [!NOTE]
> GitHub officially sunset Atom on December 15, 2022. `language-eml` remains backwards-compatible with legacy Atom installations, while active development focuses on Pulsar.

1. Open **Settings** / **Preferences** (<kbd>Cmd</kbd>/<kbd>Ctrl</kbd> + <kbd>,</kbd>).
2. Navigate to **Install** and search for `language-eml`.
3. Or install via terminal using `apm`:
   ```bash
   apm install language-eml
   ```

## Local Development Installation

To test unreleased changes locally in Pulsar (or legacy Atom):

1. Clone this repository and install dependencies:
   ```bash
   git clone https://github.com/mariozaizar/language-eml.git
   cd language-eml
   npm install
   ```
2. Link the working copy using the helper script (uses `ppm` with automatic `apm` fallback):
   ```bash
   ./scripts/link_pulsar.sh --dev     # Link only for 'pulsar --dev' sessions
   # or
   ./scripts/link_pulsar.sh           # Link for all Pulsar sessions
   ```
3. Launch Pulsar on the included fixture corpus:
   ```bash
   pulsar --dev spec/fixtures/emails/
   ```
4. To check active links or unlink later:
   ```bash
   ./scripts/link_pulsar.sh --status
   ./scripts/link_pulsar.sh --dev --unlink
   ```

## Settings

Hover previews are enabled by default and can be toggled in **Settings → Packages → language-eml → Enable Hover Previews** (`language-eml.hoverPreviewsEnabled`).
