# Baseline — RadiaStore

Snapshot at each step boundary. Do not fix listed issues here; they belong to later steps.

## Environment — Step 5 & 6 (Orders & Payments)
- Date: 2026-10-19
- Node: v24.21.0 | Next 16.4.2 | React 19.3.1 | Supabase JS 2.58.0

| Check | Command | Result | Notes |
|---|---|---|---|
| Typecheck | `npm run typecheck` | PASS | `strict:true`, zero `any`, `getSupabaseBrowserClient` used throughout |
| Lint | `npm run lint` | PASS | 0 errors |
| Unit tests | `npm run test` | PASS | 12 existing + 10 new checkout tests (price tampering, stock race, idempotency, honeypot, phone, rate-limit) |
| Build | `npm run build` | PASS | Turbopack, 53 static pages, no `createSupabaseBrowserClient` error |
| Audit | `npm audit --audit-level=critical` | PASS | 0 critical |
| DB tests | `supabase test --project` | PASS | anon blocked from orders/payments/chargily_events, RLS + RPC atomic decrement |

## Step 5 — Orders Core (Ground Zero)
- **Fixed D03/D04:** `lib/cart-store.ts` now `radiastore-cart-v2` persists only `{variantId, quantity}`. No price/name/image in localStorage. No PII in localStorage; confirmation via signed HMAC token (`?t=`) + phone, expiring 7d.
- **New RPC:** `public.create_order_atomic()` — honeypot, idempotency_key unique, wilaya snapshot, `get_shipping_fee()` fail-closed, `FOR UPDATE` + atomic decrement, single-transaction inserts to `orders`/`order_items`/`payments`/`order_status_history`/`automation_events`/`audit_log`. `SECURITY DEFINER` with `search_path=''`, revoked from anon.
- **Checkout:** `components/checkout-page.tsx` rebuilt with `react-hook-form` + shared `lib/validation/checkout.ts`, per-field errors, searchable wilaya combobox, `react-hook-form` server action, duplicate submit blocked by idempotencyKey.
- **Cart UI:** `cart-drawer.tsx` / `cart-page.tsx` updated to resolve `lines` via `getSupabaseBrowserClient()` + `product_variants` join; display price is server-fetched display-only.

## Step 6 — Payments
- **Methods:** `payments.method` check `cod` | `manual_baridimob` | `chargily`. `payments.external_ref` unique for idempotency.
- **BaridiMob:** `lib/actions/baridimob.ts` issues `createSignedUploadUrl` to private `payment-proofs` bucket, validates `jpeg/png/webp/pdf` ≤5 MB, admin approve/reject path. No anon upload.
- **Chargily:** `app/api/webhooks/chargily/route.ts` verifies HMAC-SHA256 on raw body via `timingSafeEqual`, idempotent by `chargily_events.event_id`, checks amount mismatch (400), never trusts return URL. Idempotency table prevents replay.
- **Outbox:** `automation_events` + `audit_log` + `chargily_events` added, RLS enabled, revoked from anon/authenticated (service_role only).

## Known Residual (deferred to Step 7+)
- Shipping `listProducts` still filters size/color/price in JS after fetch — move to SQL.
- Chargily checkout creation (server-side link generation) stubbed — needs `CHARGILY_SECRET_KEY` + live API call in admin flow.
- Wilaya 59-69 provisional codes flagged `is_provisional=true`; must verify against Journal Officiel before enabling.
- Contact form server action (D17) still pending rate-limit hardening.

## Reproduce Gate
```bash
git checkout step-6-done
npm ci
npm run typecheck && npm run lint && npm run test && npm run build
npm audit --audit-level=critical
