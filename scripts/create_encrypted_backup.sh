#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

# Creates an encrypted logical PostgreSQL dump locally.
# Requires pg_dump, openssl, and DATABASE_URL in the environment.
# Never commit the resulting dump or your DATABASE_URL.

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "Error: pg_dump is required (install the PostgreSQL client tools)." >&2
  exit 1
fi
if ! command -v openssl >/dev/null 2>&1; then
  echo "Error: openssl is required." >&2
  exit 1
fi
if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Error: set DATABASE_URL in your local shell before running this script." >&2
  exit 1
fi

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
output="${1:-./kingshot-db-${timestamp}.dump.enc}"
tmp_dump="$(mktemp "${TMPDIR:-/tmp}/kingshot-db.XXXXXX.dump")"
cleanup() { rm -f "$tmp_dump"; }
trap cleanup EXIT HUP INT TERM

echo "Creating PostgreSQL logical dump..."
pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl --file="$tmp_dump"

echo "Encrypting backup. OpenSSL will prompt for a strong passphrase."
openssl enc -aes-256-cbc -salt -pbkdf2 -iter 600000 -md sha256 \
  -in "$tmp_dump" -out "$output"

chmod 600 "$output"
echo "Encrypted database backup created: $output"
echo "Store the passphrase separately. Do not commit or publicly upload this file."
