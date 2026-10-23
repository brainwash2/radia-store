# RadiaStore — CODEBASE_GUIDE (Part A: Architecture)

> Ground Zero reset at Step 5. This document is the source of truth.

## 1. Stack & Principles
- **Next.js 16.4.2 App Router + React 19.3.1** — Server Components by default, Server Actions for mutations.
- **TypeScript `strict: true`** — no `any`.
- **Supabase** — Postgres + Auth + Storage + RLS.
- **Trust boundary:** Never trust client price/shipping/stock. Cart persists only `{ variantId, quantity }`. Pricing is re-fetched server-side in `create_order_atomic`.

## 2. Hosting — Law 18-05 Compliance
Algeria Law 18-05 requires data localization.
- **Target:** Self-Hosted Supabase via Docker on Algerian VPS (Icosnet / Ayrade).
- **MVP allowance:** Managed Supabase Cloud may run temporarily with legal disclosure + migration plan <90 days.
- **No Vercel-only deploy for production** — would violate localization.

## 3. Auth & Security Invariants
- **Framework:** Supabase Auth via `@supabase/ssr` with `HttpOnly` cookies.
- **Admin Guard:** `requireAdmin()` runs before every admin page, action, and route. UI checks are UX only.
- **Secrets:** Checkout and Webhooks require `AUTOMATION_WEBHOOK_SECRET` and `CHARGILY_SECRET_KEY`. No fallbacks.
- **Storage:** `payment-proofs` bucket is private; uploads use signed URLs.

## 4. Payments — COD First
- **COD** (`cod`): Primary (95%). Payment set to `pending` until delivery.
- **Manual BaridiMob** (`manual_baridimob`): Customer uploads proof. Admin verifies via the queue. Status: `awaiting_verification` -> `paid`/`failed`.
- **Chargily Pay** (`chargily`): CIB/Edahabia. Webhook verifies HMAC on raw body. Amount mismatch fails.

## 5. Core Domain (Steps 5, 6, 7)
- **`create_order_atomic()`**: Atomic order creation with `FOR UPDATE` stock locks, idempotency keys, and honeypot checks. (Fixed in `0020_fix_create_order_atomic.sql`).
- **Admin Operations**: `/admin` is the dashboard. Product management moved to `/admin/products`. Orders at `/admin/orders`.
- **Print Slip**: `/admin/orders/[publicId]/print` is A5 bilingual (FR/AR).
- **Status Matrix**: `new -> confirmed -> shipped -> delivered/returned`. Restocks on cancel/return.

## 6. Directory Map
app/[locale]/admin/... # Dashboard, Orders, Products, Payments (all guarded)
app/api/webhooks/chargily/ # HMAC verification
lib/actions/admin-orders.ts # Status transitions & payment verification
lib/admin/orders.ts # Server queries & metrics
lib/orders/transitions.ts # Status matrix (shared by UI and tests)
lib/supabase/client.ts # getSupabaseBrowserClient

## 7. CURRENT TASK: Step 6.5 (Storefront Integration)
The Admin panel is complete, but the storefront has integration bugs that prevent real orders.
- **Variant ID Bug:** `components/product-detail.tsx` passes `product.id` instead of the true DB `variantId`. Must fix the UI to pass the correct UUID.
- **Token Verification:** `components/confirmation-page.tsx` must verify the HMAC `?t=` token instead of trusting `localStorage`.
- **DB Wilayas:** `components/checkout-page.tsx` must fetch all 69 wilayas from the DB (not the 58 hardcoded ones).
