# RADIASTORE — PROTOCOL & STEP PROMPTS (RESEARCHER EDITION)

## The Protocol (Token Efficient)
1. Read the attached `CODEBASE_GUIDE.md`, `Progress.md`, `ALGERIAN_MARKET_CONTEXT.md` and `gitingest_bundle.txt`.
2. DO NOT wait for a "PROCEED". Provide the complete code immediately.
3. Output full files in text blocks with exact file paths. No sandboxes, no terminal commands.
4. Structure: Audit, DB, Server, UI, QA, Docs.

## STEPS 4-9: [COMPLETED & VERIFIED]

## STEP 10.5: PAYMENT PIVOT [COMPLETED — 2026-10-29]
Removed manual BaridiMob. Added Chargily Pay V2 (CIB/Edahabia, test mode) and WhatsApp checkout. Fixed checkout UI bugs. Migration 0026. Deliverables, exit checklist and carried-forward items: see `Progress.md`.

## STEP 10: QA and UAT [ACTIVE — re-run now]
Playwright (incl. `checkout-chargily.spec.ts`, updated a11y), axe, Lighthouse, pgTAP, `PENTEST_CHECKLIST.md` walkthrough on staging with Chargily TEST keys. Exit: all green, no serious/critical a11y violations on the new checkout, Lighthouse thresholds met, pentest items ticked or ticketed.

## STEP 11: Launch [NEXT FOCUS]
Production checklist, Algerian VPS (self-hosted Supabase, Redis, Meilisearch), Chargily live keys and `CHARGILY_MODE=live`, real WhatsApp number, expiry job scheduled, nginx real-IP headers, backups, monitoring, legal pages (Law 18-05), rollback plan, migration 0027 (drop BaridiMob columns).

## STEP 12: Automation
n8n workflows: WhatsApp, reports, low-stock alerts, Yalidine labels/tracking, expiry job.
