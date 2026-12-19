#!/usr/bin/env bash
set -euo pipefail

# Sync raw email fixtures from a GitHub Release of mariozaizar/emails into
# spec/fixtures/emails/ (extracting only the emails/ directory contents).
#
# Usage:
#   ./scripts/sync_fixtures.sh           # Sync the latest release
#   ./scripts/sync_fixtures.sh v1.0.0    # Sync a specific release tag

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
UPSTREAM_REPO="mariozaizar/emails"
FIXTURES_DIR="${REPO_ROOT}/spec/fixtures/emails"

CURL_AUTH_ARGS=()
if [ -n "${GITHUB_TOKEN:-}" ]; then
  CURL_AUTH_ARGS=(-H "Authorization: Bearer ${GITHUB_TOKEN}")
fi

if [ $# -ge 1 ] && [ -n "$1" ]; then
  RAW_VERSION="${1#v}"
  TAG="v${RAW_VERSION}"
else
  TAG="$(
    curl -fsSL \
      -H "Accept: application/vnd.github+json" \
      ${CURL_AUTH_ARGS[@]+"${CURL_AUTH_ARGS[@]}"} \
      "https://api.github.com/repos/${UPSTREAM_REPO}/releases/latest" \
    | python3 -c 'import json, sys; print(json.load(sys.stdin)["tag_name"])'
  )"
fi

if ! [[ "$TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "Error: Invalid release tag '${TAG}'. Expected SemVer format (e.g. v1.0.0)." >&2
  exit 1
fi

ARCHIVE="emails-${TAG}.tar.gz"
BASE_URL="https://github.com/${UPSTREAM_REPO}/releases/download/${TAG}"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "Downloading ${UPSTREAM_REPO}@${TAG} release archive and checksums..."
curl -fsSL ${CURL_AUTH_ARGS[@]+"${CURL_AUTH_ARGS[@]}"} -o "${TMP_DIR}/${ARCHIVE}" "${BASE_URL}/${ARCHIVE}"
curl -fsSL ${CURL_AUTH_ARGS[@]+"${CURL_AUTH_ARGS[@]}"} -o "${TMP_DIR}/SHA256SUMS.txt" "${BASE_URL}/SHA256SUMS.txt"

echo "Verifying SHA-256 checksum..."
(
  cd "$TMP_DIR"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum -c SHA256SUMS.txt
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 -c SHA256SUMS.txt
  else
    echo "Error: Neither sha256sum nor shasum was found in PATH." >&2
    exit 1
  fi
)

STAGE_DIR="${TMP_DIR}/extracted"
mkdir -p "$STAGE_DIR"
tar -xzf "${TMP_DIR}/${ARCHIVE}" -C "$STAGE_DIR" emails/

if [ ! -d "${STAGE_DIR}/emails" ]; then
  echo "Error: Archive ${ARCHIVE} did not contain an emails/ directory." >&2
  exit 1
fi

rm -rf "$FIXTURES_DIR"
mkdir -p "$FIXTURES_DIR"
cp -R "${STAGE_DIR}/emails/." "${FIXTURES_DIR}/"

FIXTURE_COUNT="$(find "$FIXTURES_DIR" -type f | wc -l | tr -d ' ')"
echo "Synced ${FIXTURE_COUNT} fixtures from ${UPSTREAM_REPO}@${TAG} into spec/fixtures/emails/."
