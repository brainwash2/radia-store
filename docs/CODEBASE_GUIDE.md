# RadiaStore — CODEBASE_GUIDE (Part A: Architecture)

> Ground Zero reset at Step 5. Steps 0-4 archived to `legacy/steps-0-4`. This document is source of truth.

## 1. Stack & Principles
- **Next.js 16.4.2 App Router + React 19.3.1** — Server Components by default, Server Actions for mutations, `zod` shared schemas, `react-hook-form` + `zodResolver`.
- **TypeScript `strict: true`** — no `any`, no unused `@ts-expect-error`.
- **Supabase** — Postgres + Auth + Storage + RLS. All reads via RLS-bound client, all writes via `SECURITY DEFINER` RPC with `search_path=''`.
- **Trust boundary:** Never trust client price/shipping/stock. Cart persists only `{ variantId, quantity }` (D04 fixed). Pricing re-fetched server-side in `create_order_atomic`.

## 2. Hosting — Law 18-05 Compliance
Algeria Law 18-05 Art.13/31: commercial `.dz` + e-payment requires data localization in Algeria.

**Decision (from Gemini research VERBATIM):**
- **Target:** Self-Hosted Supabase via Docker on Algerian VPS (Icosnet / Ayrade / Algérie Télécom / Host.dz / WebServices.dz). Hybrid architecture: Next.js on VPS, `.dz` domain mapped there.
- **MVP allowance:** Managed Supabase Cloud may run temporarily with legal disclosure + migration plan <90 days to VPS. Code is Docker-portable (`supabase/config.toml` is Docker-ready).
- **Budget:** .dz 0-4,000 DA/yr + VPS 30k-70k DA/yr + Chargily 0 DA setup + SMS 5k-15k DA/yr = ~35k-85k DA/yr infra.
- **No Vercel-only deploy for production** — would violate localization.

## 3. Auth — Decoupled (4 Pillars)
- Framework: **Supabase Auth** via `@supabase/ssr` with `HttpOnly` cookies, refreshed in `proxy.ts`. No `localStorage` tokens.
- `lib/auth/session.ts:getCurrentUser()` + `lib/auth/admin.ts:requireAdmin()` / `require-user.ts:requireUser()` — **every** admin page/action/route must call these before `service_role`. UI checks are UX only (OWASP A01/A07).
- Rate-limited via `consume_auth_rate_limit` RPC (buckets `login` 10/15min, `register` 5/60min, `checkout_ip`/`checkout_phone`).
- Checkout is guest-capable and decoupled from session. Cart merging on login is via idempotency key, not auto-merge.

## 4. Payments — COD First
Stripe/PayPal do not work for DZ cards. Stack:
1. **COD** (`cod`) — primary, 95% of orders. `payments.status='pending'` until delivery.
2. **Manual BaridiMob/CCP** (`manual_baridimob`) — RIP + QR from `settings`, customer uploads proof to private `payment-proofs` bucket via signed URL (`lib/actions/baridimob.ts`). Admin approve/reject, auto-cancel timeout.
3. **Chargily Pay** (`chargily`) — CIB/Edahabia, server-side checkout creation with `order_id` in metadata, webhook verifies HMAC on **raw body**, idempotent by `event_id`, never trusts return URL (`app/api/webhooks/chargily/route.ts`).

No client-side Chargily SDK. Amount mismatch → 400.

## 5. Orders Core (Steps 5/6)
- `supabase/migrations/0018_orders_payments_update.sql`: `create_order_atomic()` does honeypot, idempotency, wilaya snapshot + `get_shipping_fee()` (fail-closed), `FOR UPDATE` stock lock + atomic decrement, inserts `orders`/`order_items`/`payments`/`order_status_history`/`automation_events`/`audit_log` in one transaction. Public ID `RS-YYYYMMDD-8HEX` via `gen_random_uuid()`.
- `lib/validation/checkout.ts`: shared Zod schema (client + server).
- `lib/actions/checkout.ts`: `createOrderAction` validates, rate-limits, calls RPC, returns signed expiring HMAC token (`AUTOMATION_WEBHOOK_SECRET`) instead of guessable ID. Confirmation page verifies token + phone, rate-limited, no enumeration. No PII in `localStorage` (D03).
- `lib/cart-store.ts`: `radiastore-cart-v2` persists only `lines: {variantId, quantity}[]`.
- `supabase/tests/database/`: anon/customer/admin/rpcs/schema_rules — anon blocked from orders/payments, stock race covered.

## 6. Directory Map
app/[locale]/... # Server Components
lib/validation/checkout.ts # Shared Zod
lib/actions/checkout.ts # createOrder (server)
lib/actions/baridimob.ts # Signed proof URLs
lib/cart-store.ts # {variantId, quantity}
lib/supabase/client.ts # getSupabaseBrowserClient
lib/supabase/server.ts # createSupabaseServiceRoleClient / ServerClient
supabase/migrations/0018_* # Atomic order + payments
app/api/webhooks/chargily/ # HMAC + idempotency
components/checkout-page.tsx # react-hook-form + combobox


## 7. Security Invariants
- All `SECURITY DEFINER` functions set `search_path=''` and are `REVOKE`d from `anon/authenticated`, `GRANT`ed to `service_role` only.
- Storage `payment-proofs` is private. Upload via `createSignedUploadUrl`, validated `image/jpeg|png|webp|pdf` ≤5 MB.
- Orders readable only via signed token or `requireUser()` matching phone/user.
