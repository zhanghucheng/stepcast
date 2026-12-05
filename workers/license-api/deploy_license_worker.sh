#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
CREEM_KEY_FILE="$HOME/.config/marginkit/creem_api_key"

if [ ! -f "$CREEM_KEY_FILE" ]; then
  echo "Error: $CREEM_KEY_FILE not found."
  exit 1
fi

cd "$DIR"
echo "1. Uploading encrypted CREEM_API_KEY secret to Cloudflare Worker..."
cat "$CREEM_KEY_FILE" | npx --yes wrangler secret put CREEM_API_KEY

echo "2. Deploying stepcast-license-api to https://license.stepcast.meloza.app ..."
npx --yes wrangler deploy

echo "3. Verifying live health endpoint..."
curl -fsSL "https://license.stepcast.meloza.app/health"
echo ""
echo "Done! Creem native per-customer license verification is live."
