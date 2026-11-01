# RadiaStore — CODEBASE_GUIDE (Part A: Architecture Constitution)

> Ground Zero reset at Step 5. This document encodes the **non-negotiable architectural rules**.

## 1. Stack & Principles
- **Next.js 16.4.2 App Router + React 19.3.1** — Server Components by default. `'use cache'` for heavy reads (product grids). `<Suspense>` for streaming admin metrics.
- **TanStack Query** — Client-side caching for interactive components (Cart, Shop filters).
- **TanStack Table v8** — Server-side pagination for Admin grids.
- **Recharts** — Data visualization for the Admin Dashboard.
- **TypeScript `strict: true`** — no `any`.
- **Supabase** — Postgres + Auth + Storage + RLS.
- **Trust boundary:** Never trust client price/shipping/stock. Cart persists only `{ variantId, quantity }`. Pricing is re-fetched server-side in `create_order_atomic`.

## 2. Ground Zero Invariants (Never Break These)
1. **Server-side pricing only.** Client sends `{ variantId, quantity }`. The RPC re-fetches prices.
2. **Atomic RPCs.** All state changes happen inside `SECURITY DEFINER` functions with `search_path = ''`.
3. **Fail-closed secrets.** `requireSecret()` throws on missing/placeholder values. No fallbacks.
4. **HMAC confirmation tokens.** The `?t=` token is signed server-side, verified server-side.
5. **RLS-first reads.** Service-role client only after `requireAdmin()`.
6. **`requireAdmin()` before every admin page/action.** UI hiding is not authorization.
7. **Transition matrix parity.** `lib/orders/transitions.ts` and SQL `order_transition_allowed()` must match.
8. **No token oracle.** Forged/expired/wrong tokens return same error.
9. **Automated Payments First.** Chargily (CIB/Edahabia) is the default. WhatsApp and COD are secondary. BaridiMob is completely removed.

## 3. Hosting — Law 18-05 Compliance
- **Target:** Self-Hosted Supabase via Docker on Algerian VPS (Icosnet / Ayrade).
- **No Vercel-only deploy for production.**
- **Redis & Meilisearch:** Self-hosted on VPS. Never Upstash.

## 4. Auth & Security Invariants
- **Framework:** Supabase Auth via `@supabase/ssr` with `HttpOnly` cookies.
- **Service Role:** Strictly surgical grants. No blanket `GRANT ALL`.
- **OTP Security:** HMAC-SHA256 hashed in Node before hitting Postgres.
- **CSP:** Nonce-based `script-src`. `style-src` allows `'unsafe-inline'`.
- **Logging:** Structured JSON with PII scrubbing (Law 18-05 compliant).

## 5. Payments
- **Chargily Pay** (`chargily`): Primary automated. CIB/Edahabia. Webhook verifies HMAC.
- **WhatsApp** (`whatsapp`): Direct order link. Redirects to `wa.me`.
- **COD** (`cod`): Payment `pending` until delivery.

## 6. Caching & Performance
- **Redis:** Circuit breaker pattern in `lib/cache/redis.ts`. Used to cache heavy dashboard metrics (TTL: 30s).
- **Next.js `'use cache'`:** Used for static/public reads (e.g., Product Grids, Homepage). Revalidated on admin mutations.
- **TanStack Query:** Used for client-side interactive state to prevent full-page reloads.
