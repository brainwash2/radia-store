# RADIASTORE — PROTOCOL & STEP PROMPTS (RESEARCHER EDITION)

## The Protocol (Token Efficient)
1. Read the attached `CODEBASE_GUIDE.md`, `Progress.md`, `ALGERIAN_MARKET_CONTEXT.md` and `gitingest_bundle.txt`.
2. DO NOT wait for a "PROCEED". Provide the complete code immediately.
3. Output full files in text blocks with exact file paths. No sandboxes, no terminal commands.
4. Structure: Audit, DB, Server, UI, QA, Docs.

## STEPS 4-10.5: [COMPLETED & VERIFIED]

## STEP 9: HARDENING & UI POLISH (CURRENT TASK)
**Objective:** Make RadiaStore as fast as `abc-store` / `openstore-dz` and polish the UI.
- **Speed:** Implement `'use cache'` for Next.js 16 Server Components (Product Grids, Homepage). Implement `<Suspense>` for the Admin Dashboard. Implement TanStack Query for the Cart Drawer and interactive filters.
- **Redis:** Wire up `getOrSetCache` in `lib/admin/orders.ts` to cache dashboard metrics for 30 seconds.
- **UI Polish:**
  - **Customer Account:** Redesign `/account` to include a "Reorder" button, order tracking timeline, and saved addresses.
  - **Admin Dashboard:** Replace the plain numbers with Recharts graphs.
  - **Print Slip:** Fix the RTL text mixing on the A5 slip.

## STEP 10: QA and UAT [ON HOLD]
Playwright, axe, Lighthouse, pgTAP. Resume after Step 9 is complete.

## STEP 11: Launch [NEXT FOCUS]
Production checklist, Algerian VPS (self-hosted Supabase, Redis, Meilisearch), Chargily live keys and `CHARGILY_MODE=live`, real WhatsApp number, expiry job scheduled, nginx real-IP headers, backups, monitoring, legal pages (Law 18-05), rollback plan, migration 0027.

## STEP 12: Automation
n8n workflows: WhatsApp, reports, low-stock alerts, Yalidine labels/tracking, expiry job.
