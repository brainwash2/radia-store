#!/usr/bin/env bash
# RadiaStore -> DeepSeek source bundler.
# Packs the project's source into ONE text file you can upload to a chat model.
#
# Usage (run from the project root):
#   bash scripts/bundle.sh                 # full bundle  -> radiastore-codebase-bundle.md
#   bash scripts/bundle.sh --changed       # only files changed since last commit (+ new files)
#   bash scripts/bundle.sh --with-ar       # also include messages/ar.json (heavy in tokens)
#   bash scripts/bundle.sh --out my.md     # custom output file
#
# Safety: .env files are never included (only .env.example); lines that look like
# KEY=value secrets are masked; node_modules, .next, .git, lockfiles and stock
# shadcn components (components/ui) are excluded (only listed).
set -euo pipefail

OUT="radiastore-codebase-bundle.md"; CHANGED=0; WITH_AR=0
while [ $# -gt 0 ]; do
  case "$1" in
    --changed) CHANGED=1 ;;
    --with-ar) WITH_AR=1 ;;
    --out) shift; OUT="$1" ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac; shift
done

is_text_ext() { case "$1" in
  *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.json|*.css|*.md|*.sql|*.toml|*.yml|*.yaml|*.example|*.html) return 0 ;;
  *) return 1 ;; esac; }

excluded() { case "$1" in
  node_modules/*|.next/*|.git/*|dist/*|build/*|coverage/*|"$OUT"|scripts/bundle.sh) return 0 ;;
  package-lock.json|pnpm-lock.yaml|yarn.lock|*.tsbuildinfo|next-env.d.ts) return 0 ;;
  .env|.env.*) [ "$1" = ".env.example" ] && return 1 || return 0 ;;
  components/ui/*|hooks/use-toast.ts) return 0 ;;
  messages/ar.json) [ "$WITH_AR" -eq 1 ] && return 1 || return 0 ;;
  *) return 1 ;; esac; }

mask() { sed -E 's/^([[:space:]]*(export[[:space:]]+)?[A-Z][A-Z0-9_]*(KEY|SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE)[A-Z0-9_]*[[:space:]]*=[[:space:]]*).+$/\1***REDACTED***/'; }

if [ "$CHANGED" -eq 1 ]; then
  git rev-parse --git-dir >/dev/null 2>&1 || { echo "--changed needs a git repo" >&2; exit 1; }
  FILES=$( { git diff --name-only HEAD; git ls-files -o --exclude-standard; } | sort -u )
else
  FILES=$(find . -type f -not -path "./node_modules/*" -not -path "./.next/*" -not -path "./.git/*" | sed 's|^\./||' | sort)
fi

{
  echo "# RADIASTORE CODEBASE BUNDLE"
  echo "Generated: $(date -u +%Y-%m-%dT%H:%M:%SZ)  |  Mode: $([ "$CHANGED" -eq 1 ] && echo changed-files-only || echo full)"
  if git rev-parse --git-dir >/dev/null 2>&1; then echo "Git commit: $(git rev-parse --short HEAD 2>/dev/null || echo none)"; fi
  echo
  echo "## FILE TREE (excluding node_modules/.next/.git/lockfiles)"
  echo '```'
  find . -type f -not -path "./node_modules/*" -not -path "./.next/*" -not -path "./.git/*" -not -name "package-lock.json" | sed 's|^\./||' | sort
  echo '```'
  echo
  echo "## EXCLUDED FROM CONTENT (listed in the tree above)"
  echo "- components/ui/* and hooks/use-toast.ts: stock shadcn/ui boilerplate (47 UI files). Only button, dialog, input, sheet and sonner are imported by app code."
  echo "- package-lock.json, node_modules, .next, .git, any .env file."
  [ "$WITH_AR" -eq 0 ] && echo "- messages/ar.json: Arabic dictionary, identical key structure to messages/fr.json (verified). Ask for it if you need to edit Arabic text."
  echo
  echo "## FILE CONTENTS"
  count=0
  while IFS= read -r f; do
    [ -z "$f" ] && continue; [ -f "$f" ] || continue
    excluded "$f" && continue
    is_text_ext "$f" || continue
    count=$((count+1))
    echo
    echo "===== FILE: $f ====="
    mask < "$f"
    echo "===== END FILE: $f ====="
  done <<< "$FILES"
  echo
  echo "## END OF BUNDLE ($count files included)"
} > "$OUT"

BYTES=$(wc -c < "$OUT"); TOK=$((BYTES/4))
echo "Wrote $OUT: $BYTES bytes (~${TOK} tokens, rough estimate)."
[ "$BYTES" -gt 450000 ] && echo "WARNING: large bundle; upload it in parts or use --changed." >&2 || true
