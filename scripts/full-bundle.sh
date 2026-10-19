#!/usr/bin/env bash
set -euo pipefail

OUT="docs/full_bundle.txt"

echo "=== FILE TREE ===" > "$OUT"
find . -type f -not -path "./node_modules/*" -not -path "./.next/*" -not -path "./.git/*" -not -name "package-lock.json" -not -name "full_bundle.txt" -not -name "*.tsbuildinfo" | sort >> "$OUT"

echo -e "\n\n=== FILE CONTENTS ===\n" >> "$OUT"

for f in $(find . -type f \( -name "*.ts" -o -name "*.tsx" -o -name "*.json" -o -name "*.css" -o -name "*.mjs" -o -name "*.md" -o -name "*.sql" -o -name "*.yml" \) -not -path "./node_modules/*" -not -path "./.next/*" -not -path "./.git/*" -not -path "./docs/full_bundle.txt" -not -name "package-lock.json" -not -name "*.tsbuildinfo" | sort); do
  echo -e "\n--- $f ---" >> "$OUT"
  cat "$f" >> "$OUT"
done

BYTES=$(wc -c < "$OUT")
echo "Generated $OUT: $BYTES bytes."
