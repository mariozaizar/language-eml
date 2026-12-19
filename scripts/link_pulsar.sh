#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

ACTION="link"
DEV_FLAG=""

usage() {
  cat <<'EOF'
Usage: ./scripts/link_pulsar.sh [options]

Link or unlink this language-eml working copy in Pulsar (or legacy Atom)
using ppm (with automatic fallback to apm).

Options:
  --dev       Link/unlink in dev mode (~/.pulsar/dev/packages/language-eml)
  --unlink    Unlink language-eml from Pulsar/Atom
  --status    List currently linked packages (ppm links)
  -h, --help  Show this help message

Examples:
  ./scripts/link_pulsar.sh              # Link for normal Pulsar sessions
  ./scripts/link_pulsar.sh --dev        # Link for 'pulsar --dev' sessions
  ./scripts/link_pulsar.sh --unlink     # Unlink normal package link
  ./scripts/link_pulsar.sh --dev --unlink
  ./scripts/link_pulsar.sh --status     # Show active links
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    link)
      ACTION="link"
      ;;
    unlink|--unlink)
      ACTION="unlink"
      ;;
    status|--status)
      ACTION="status"
      ;;
    --dev|-d)
      DEV_FLAG="--dev"
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Error: Unknown option '$1'" >&2
      echo >&2
      usage >&2
      exit 1
      ;;
  esac
  shift
done

if command -v ppm >/dev/null 2>&1; then
  PKG_MGR="ppm"
elif command -v apm >/dev/null 2>&1; then
  PKG_MGR="apm"
else
  echo "Error: Neither 'ppm' (Pulsar) nor 'apm' (Atom) was found in PATH." >&2
  echo "Install Pulsar from https://pulsar-edit.dev/ or enable its shell commands." >&2
  exit 1
fi

cd "$REPO_ROOT"

case "$ACTION" in
  status)
    "$PKG_MGR" links
    ;;
  link)
    if [[ -n "$DEV_FLAG" ]]; then
      echo "Linking language-eml in dev mode via $PKG_MGR..."
      "$PKG_MGR" link --dev
      echo "Done! Launch Pulsar in dev mode to test:"
      echo "  pulsar --dev spec/fixtures/emails/"
    else
      echo "Linking language-eml via $PKG_MGR..."
      "$PKG_MGR" link
      echo "Done! Reload Pulsar (Window: Reload) or open a fixture to test:"
      echo "  pulsar spec/fixtures/emails/"
    fi
    ;;
  unlink)
    if [[ -n "$DEV_FLAG" ]]; then
      echo "Unlinking language-eml (dev mode) via $PKG_MGR..."
      "$PKG_MGR" unlink --dev
    else
      echo "Unlinking language-eml via $PKG_MGR..."
      "$PKG_MGR" unlink
    fi
    echo "Done!"
    ;;
esac
