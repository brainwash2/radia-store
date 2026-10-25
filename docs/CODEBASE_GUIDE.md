# RadiaStore — CODEBASE_GUIDE (Part A: Architecture)

> Ground Zero reset at Step 5. This document is the source of truth.

## 1. Stack & Principles
- **Next.js 16.4.2 App Router + React 19.3.1** — Server Components by default, Server Actions for mutations.
- **TypeScript `strict: true`** — no `any`.
- **Supabase** — Postgres + Auth + Storage + RLS.
- **TanStack Table v8** — Server-side pagination for Admin grids.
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
- **Service Role:** Strictly surgical grants (Migrations `0022` & `0025`). The `service_role` only has privileges on specific tables needed by the backend.
- **OTP Security:** 6-digit codes are HMAC-SHA256 hashed in Node before hitting Postgres. Postgres only compares the hashes.

## 4. Payments — COD First
- **COD** (`cod`): Primary (95%). Payment set to `pending` until delivery.
- **Manual BaridiMob** (`manual_baridimob`): Customer uploads proof. Admin verifies via the queue. Status: `awaiting_verification` -> `paid`/`failed`.
- **Chargily Pay** (`chargily`): CIB/Edahabia. Webhook verifies HMAC on raw body. Amount mismatch fails.

## 5. Core Domain
- **`create_order_atomic()`**: Atomic order creation with `FOR UPDATE` stock locks, idempotency keys, honeypot checks, and soft-auth `customer_id` linking for logged-in users.
- **Admin Operations**: `/admin` is the dashboard. `/admin/products`, `/admin/orders`, `/admin/shipping` (69 wilayas), `/admin/users` (RBAC).
- **Customer Account**: `/account` handles order history, tracking timeline, saved address, and OTP claiming of guest orders.
- **Status Matrix**: `new -> confirmed -> shipped -> delivered/returned`. Restocks on cancel/return.
- **Hydration:** Next.js 16 requires `suppressHydrationWarning` on dynamic admin tables to prevent React Error #441.

## 6. Directory Map
app/[locale]/admin/... # Dashboard, Orders, Products, Shipping, Users (all guarded)
app/[locale]/account/... # Customer overview, orders, profile
app/api/webhooks/chargily/ # HMAC verification
lib/actions/... # Server Actions (admin-orders, customer-account, checkout, etc.)
lib/customer/orders.ts # RLS-bound customer order queries
lib/auth/otp.ts # Node-side OTP generation and hashing

## 7. CURRENT TASK: Step 9 (Hardening)
The baseline (Steps 0-8) is fully verified. The current task is Hardening.
- **Security Headers:** CSP with nonces, HSTS, strict transport policies.
- **Error Boundaries:** `error.tsx`, `global-error.tsx`, Sentry logging.
- **Caching (Redis):** Scaffolding is in `lib/cache/redis.ts`. Cache expensive dashboard metrics.
- **Search (Meilisearch):** Scaffolding is in `lib/search/meilisearch.ts`. Replace `ilike` for product search.
