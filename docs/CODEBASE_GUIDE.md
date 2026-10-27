# RadiaStore — CODEBASE_GUIDE (Part A: Architecture Constitution)

> Ground Zero reset at Step 5. This document encodes the **non-negotiable architectural rules**. For status and tasks, see `Progress.md` and `STEP_PROMPTS.md`.

## 1. Stack & Principles
- **Next.js 16.4.2 App Router + React 19.3.1** — Server Components by default, Server Actions for mutations.
- **TypeScript `strict: true`** — no `any`.
- **Supabase** — Postgres + Auth + Storage + RLS.
- **TanStack Table v8** — Server-side pagination for Admin grids.
- **Trust boundary:** Never trust client price/shipping/stock. Cart persists only `{ variantId, quantity }`. Pricing is re-fetched server-side in `create_order_atomic`.

## 2. Ground Zero Invariants (Never Break These)
1. **Server-side pricing only.** Client sends `{ variantId, quantity }`. The RPC re-fetches prices from `product_variants`.
2. **Atomic RPCs.** All state changes happen inside `SECURITY DEFINER` functions with `search_path = ''`.
3. **Fail-closed secrets.** `requireSecret()` throws on missing, empty, or placeholder values. No `dev-secret` fallback.
4. **HMAC confirmation tokens.** The `?t=` token is signed server-side, verified server-side. No `localStorage`.
5. **RLS-first reads.** The service-role client is only used after `requireAdmin()`. Never for user-facing reads.
6. **`requireAdmin()` before every admin page, action, and route.** UI hiding is not authorization.
7. **Transition matrix parity.** `lib/orders/transitions.ts` and the SQL function `order_transition_allowed()` must stay identical.
8. **Proof path prefix.** Payment proofs must live under `<order_id>/` in the private bucket.
9. **No token oracle.** Forged, expired, and wrong-order tokens return the same error.
10. **ODD-first (95% COD).** BaridiMob and Chargily are secondary. Prepaid confirmation is blocked until payment is verified.

## 3. Hosting — Law 18-05 Compliance
Algeria Law 18-05 requires data localization.
- **Target:** Self-Hosted Supabase via Docker on Algerian VPS (Icosnet / Ayrade).
- **MVP allowance:** Managed Supabase Cloud may run temporarily with legal disclosure + migration plan <90 days.
- **No Vercel-only deploy for production.**
- **Redis & Meilisearch:** Self-hosted on the VPS via `docker-compose.yml`. Never Upstash (US/EU regions violate Law 18-05).

## 4. Auth & Security Invariants
- **Framework:** Supabase Auth via `@supabase/ssr` with `HttpOnly` cookies.
- **Service Role:** Strictly surgical grants (Migrations `0022`, `0025`). No blanket `GRANT ALL`.
- **OTP Security:** 6-digit codes are HMAC-SHA256 hashed in Node before hitting Postgres.
- **CSP:** Nonce-based `script-src 'self' 'nonce-...' 'strict-dynamic'`. `style-src` allows `'unsafe-inline'` for Radix UI.
- **Logging:** Structured JSON with PII scrubbing (phone, email, address). No third-party SaaS by default (Law 18-05).

## 5. Payments
- **COD** (`cod`): Primary (95%). Payment set to `pending` until delivery.
- **Manual BaridiMob** (`manual_baridimob`): Customer uploads proof. Admin verifies via the queue.
- **Chargily Pay** (`chargily`): CIB/Edahabia. Webhook verifies HMAC on raw body. Amount mismatch fails.

## 6. Directory Map (High-Level)
app/[locale]/admin/... # Dashboard, Orders, Products, Shipping, Users (all guarded)
app/[locale]/account/... # Customer overview, orders, profile
app/api/webhooks/chargily/ # HMAC verification
lib/actions/... # Server Actions
lib/admin/orders.ts # Server queries & metrics
lib/cache/redis.ts # Circuit-breaker cache-aside
lib/search/meilisearch.ts # Circuit-breaker search ranking
