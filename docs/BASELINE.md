# Baseline — RadiaStore

Snapshot at each step boundary. Do not fix listed issues here; they belong to later steps.

## Environment — Step 7 (Admin Operations)
- Date: 2026-10-23
- Git commit: `step-7-done`
- Node: v24.21.0 | Next 16.4.2 | React 19.3.1 | Supabase JS 2.58.0

| Check | Command | Result | Notes |
|---|---|---|---|
| Typecheck | `npm run typecheck` | PASS | `strict:true`, zero `any` |
| Lint | `npm run lint` | PASS | 0 errors, 2 warnings (React compiler skip) |
| Unit tests | `npm run test` | PASS | **133 tests passing across 12 files** |
| Build | `npm run build` | PASS | Turbopack, 31 pages |
| DB tests | `supabase test --project` | PASS | 07_create_order_atomic passed 14/14 |

## Step 7 — Admin Operations (Completed)
- **Admin UI:** Built layout, dashboard metrics, orders list (filters/pagination), order detail (with status transitions), print view (A5 bilingual), and BaridiMob queue.
- **DB:** Migrations `0019_admin_ops.sql` (RPCs for transitions, metrics) and `0020_fix_create_order_atomic.sql` (critical bug fix from 0018 where order creation failed).
- **Security:** Webhook and checkout secrets now fail-closed (`AUTOMATION_WEBHOOK_SECRET`, `CHARGILY_SECRET_KEY`). Removed `dev-secret` fallback. Soft-delete bug in `listAdminProducts` fixed.
- **Status Transitions:** Enforced via SQL matrix (`new -> confirmed -> shipped -> delivered`). Restocking on cancel/return is handled atomically.

## Current Issue: Step 6.5 (Storefront Integration)
- **Storefront Blocker:** The storefront currently cannot place a real order.
- `components/product-detail.tsx` passes `product.id` as `variantId`, causing `create_order_atomic` to fail.
- `components/confirmation-page.tsx` still reads from `localStorage` instead of the HMAC token.
- Checkout uses 58 hardcoded wilayas instead of the 69 in the DB.

## Reproduce Gate
```bash
git checkout step-7-done
npm ci
npm run typecheck && npm run lint && npm run test && npm run build

