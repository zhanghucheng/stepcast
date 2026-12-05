#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
CREEM_KEY_FILE="$HOME/.config/marginkit/creem_api_key"

if [ ! -f "$CREEM_KEY_FILE" ]; then
  echo "Error: $CREEM_KEY_FILE not found."
  exit 1
fi

cd "$DIR"
echo "1. Deploying stepcast-license-api to https://license.meloza.app ..."
npx --yes wrangler deploy

echo "2. Uploading encrypted CREEM_API_KEY secret to Cloudflare Worker..."
cat "$CREEM_KEY_FILE" | npx --yes wrangler secret put CREEM_API_KEY

echo "3. Waiting 5s for custom domain TLS and verifying live health endpoint..."
sleep 5
curl -fsSL "https://license.meloza.app/health"
echo ""
echo "Done! Creem native per-customer license verification is live."
