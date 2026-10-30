# RadiaStore — Project Progress & Architecture State

## 1. Where We Are Now (Current Reality) — 2026-10-30
- **Steps 0-9:** VERIFIED.
- **Step 10.5 (Payment Pivot): ✅ COMPLETED.** BaridiMob removed. Chargily Pay V2 (Test Mode) fully functional. WhatsApp checkout live. Checkout UI bugs fixed.
- **Step 10 (QA): ⏸️ ON HOLD.** E2E tests passed for guest, registered, and admin flows. Lighthouse and full QA paused to prioritize Step 9 (Hardening & UI Polish).
- **CURRENT TASK: Step 9 (Hardening & UI Polish) — ACTIVE.**
  - We are fixing the site speed (it is slower than `abc-store` and `openstore-dz`).
  - We are upgrading the Admin Dashboard and Customer Account UI.
  - We are fixing the RTL print slip bug.

## 2. What Step 10.5 changed
- Removed manual BaridiMob: action, proof upload, admin queue, review RPC, `payment-proofs` bucket policy; `manual_baridimob` dropped from `payments_method_check`; legacy rows converted to `cod`.
- Added Chargily Pay V2 (CIB/Edahabia), TEST mode by default. Server action `createChargilyCheckoutAction`; webhook binds events to attached checkout.
- Added WhatsApp checkout: redirect to `wa.me` with a server-built message.
- Checkout UI: single Wilaya `<select>`, COD box only when COD selected, payment methods as selectable cards (Chargily default), DB-sourced shipping fee.
- Fixed: migration 0024 regression, variant lock ordering, idempotency replay, spoofable client IP, unguarded JSON parse, CI env for order e2e.

## 3. Carried forward (To do in Step 9 or 11)
- Migration 0027 (contract): drop `payments.proof_path`, `reject_reason`, and proof counters in `admin_dashboard_metrics`.
- Schedule `expire_unpaid_online_orders(60)` every 10-15 min (pg_cron or n8n).
- Replace the placeholder WhatsApp number in `settings.whatsapp_number`.
- nginx: overwrite `X-Real-IP` and `X-Forwarded-For` with `$remote_addr`.
- Make `checkAndConsumeRateLimit` fail-closed for `login` / `register`.
- Remove dead `data/products.ts`, `data/shipping.ts`; fix literal `{count}` in root metadata.

## 4. What Step 9 Must Achieve
- **Speed:** Implement Next.js `'use cache'` for product grids, `<Suspense>` for the Admin Dashboard, and use TanStack Query for interactive client components.
- **Redis:** Wire up the existing `lib/cache/redis.ts` to cache dashboard metrics for 30 seconds.
- **UI Polish (Customer Account):** Add a "Reorder" button, a visual tracking timeline, and a cleaner layout to `/account`.
- **UI Polish (Admin Dashboard):** Add `recharts` to visualize Orders by Status and 30-day Revenue.
- **Print Slip:** Fix the RTL Arabic text mixing on the A5 print slip.
