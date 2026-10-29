# RadiaStore — Project Progress & Architecture State

## 1. Where We Are Now (Current Reality) — 2026-10-29
- **Steps 0-9:** VERIFIED.
- **Step 10.5 (Payment Pivot): ✅ COMPLETED** (code delivered 2026-10-29). Tag `step-10.5-done` once the gate is green.
- **Step 10 (QA): ▶ ACTIVE — unblocked, re-run now.** Playwright, axe, Lighthouse against the new checkout.
- **Next focus: Step 11 — Launch** (Algerian VPS, production checklist, Chargily live switch).
- **Step 12:** Automation (n8n: WhatsApp, reports, low-stock alerts, expiry job).

## 2. What Step 10.5 changed
- Removed manual BaridiMob: action, proof upload, admin queue, review RPC, `payment-proofs` bucket policy; `manual_baridimob` dropped from `payments_method_check`; legacy rows converted to `cod` (original data kept in `audit_log`).
- Added Chargily Pay V2 (CIB/Edahabia), TEST mode by default (`CHARGILY_MODE=live` required to go live; key/mode mismatch fails closed). Server action `createChargilyCheckoutAction`; webhook binds events to the attached checkout, ignores other-mode events, handles paid / failed / expired.
- Added WhatsApp checkout: order created in DB, redirect to `wa.me` with a server-built message; number from `settings.whatsapp_number`.
- COD unchanged. WhatsApp orders settle like COD on delivery.
- Checkout UI: single Wilaya `<select>`, COD box only when COD selected, payment methods as selectable cards (Chargily default + security badge), DB-sourced shipping fee, form no longer resets on error.
- Fixed: migration 0024 regression (payment status cast), variant lock ordering, idempotency replay, spoofable client IP, unguarded JSON parse, CI env for order e2e.
- New: `expire_unpaid_online_orders()` (unpaid Chargily orders release stock), `attach_chargily_checkout()`, pgTAP `08_payment_pivot`, `tests/unit/messages.test.ts`.

## 3. Exit checklist for 10.5 (verify, then tag)
- Migration `0026` applied; `npx tsx --env-file=.env.local scripts/remove-payment-proofs-bucket.ts` run.
- pgTAP 05/06/07 patched, 08 added: green.
- `npm run typecheck && npm run lint && npm run test && npm run build`: green.
- Chargily TEST keys set; one real test-mode payment end to end (redirect → webhook → order confirmed).
- `messages/ar.json`, `0010_seed_wilayas.sql`, `03_admin.test.sql` checked for NUL bytes / encoding.

## 4. Carried forward
- Migration 0027 (contract): drop `payments.proof_path`, `reject_reason`, the proof counters in `admin_dashboard_metrics`, and the proof code in `lib/admin/orders.ts` — after Step 10 QA passes.
- Schedule `expire_unpaid_online_orders(60)` every 10-15 min (pg_cron or n8n).
- Replace the placeholder WhatsApp number (settings row + 4 hardcoded places: footer, contact page, float button, legacy confirmation) before launch.
- nginx: overwrite `X-Real-IP` and `X-Forwarded-For` with `$remote_addr`.
- Make `checkAndConsumeRateLimit` fail-closed for `login` / `register` (currently fails open on DB error).
- Remove dead `data/products.ts`, `data/shipping.ts`; fix the literal `{count}` in root layout metadata.

## 5. Pending tasks
- Re-run and fix the E2E suite (Step 10).
- Lighthouse on /fr/checkout with a populated cart.
- Step 11: VPS, backups, monitoring, legal pages, Chargily live keys + `CHARGILY_MODE=live`, rollback plan.
