#!/bin/bash
set -e

echo "🔍 Scanning codebase for secrets..."
# Exclude scripts/ and docs/ because they might contain regex examples or the bundle itself
if grep -rnE "(eyJhbGciOi|sk_live_|sk_test_|-----BEGIN PRIVATE KEY-----|SUPABASE_SERVICE_ROLE_KEY=)" . \
  --exclude-dir={node_modules,.git,.next,.next_types,docs,scripts} \
  --exclude="*.lock" \
  --exclude=".env*" \
  --exclude="*.example" 2>/dev/null; then
  echo "🚨 CRITICAL: Potential secrets found! Aborting."
  exit 1
fi
echo "✅ Codebase scan clean. Proceeding to gitingest."

rm -f docs/gitingest_bundle.txt
gitingest . -o docs/gitingest_bundle.txt -e "package-lock.json" -e "*.tsbuildinfo" -e "next-env.d.ts" -e "scripts/*" -e "docs/*" -e "gitingest_bundle.txt" -e ".env*"

echo "🔍 Scanning the final bundle for leaked secrets..."
if grep -qE "(eyJhbGciOi|sk_live_|sk_test_|-----BEGIN PRIVATE KEY-----)" docs/gitingest_bundle.txt; then
  echo "🚨 CRITICAL: Secrets leaked into the bundle! Deleting file."
  rm docs/gitingest_bundle.txt
  exit 1
fi
echo "✅ Bundle is safe. Size: $(du -h docs/gitingest_bundle.txt | cut -f1)"
