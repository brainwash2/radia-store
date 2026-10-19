# Baseline — RadiaStore

Snapshot of the repo at each step boundary. Do not fix listed issues here; they belong to later steps.

## Environment

- Date: 2026-10-17
- Node (`node -v`): v24.21.0
- OS: Kali Linux

---

## Step 0 — untouched Bolt prototype

- Git commit: `8fc60e8` (tag `bolt-prototype`)

| Check | Command | Result | Notes |
|---|---|---|---|
| Install | `npm ci` | PASS | 564 packages |
| Typecheck | `npm run typecheck` | PASS | after `@types/node` bump for Vitest 5 |
| Lint | `npm run lint` | PASS (warnings) | 6 `<img>` warnings |
| Unit tests | `npm run test` | PASS | 1 file, 12 tests |
| Build | `npm run build` | PASS (warnings) | 53 static pages, `metadataBase` × 2, client-deopt × 2 |
| Audit | `npm audit --audit-level=high` | FAIL | 29 vulns, 1 critical in next@13.5.1 |
| Secret scan | gitleaks (CI) | TODO | first push |

---

## Step 1 — stack migration (current)

- Git commit: `4d267df` (tag `step-1-done`)
- Stack: Next 16.4.2, React 19.3.1, Tailwind 4.3.3 (CSS-first), next-intl 4.14.9, TypeScript 5.9.3, ESLint 10 flat config, Vitest 5.0.5

| Check | Command | Result | Notes |
|---|---|---|---|
| Install | `npm ci` | PASS | ~458 packages after removing dead shadcn + deps |
| Typecheck | `npm run typecheck` | PASS | TS 5.9.3 (TS 7 rejected — `eslint-config-next` does not support it yet) |
| Lint | `npm run lint` | PASS (warnings) | 0 errors, 8 warnings: 6 `<img>` (D11), 2 unused imports in `cart-drawer.tsx`, 1 anonymous export in `postcss.config.mjs` |
| Unit tests | `npm run test` | PASS | 1 file, 12 tests |
| Build | `npm run build` | PASS | 52 static pages, all `● (SSG)`. Zero `metadataBase` warnings, zero client-deopt warnings |
| Audit | `npm audit --audit-level=critical` | PASS | 0 critical, 5 high (upstream `eslint-config-next` → `braces` / `micromatch`; lint-tooling only, no runtime exposure; unfixable without downgrading Next 16) |
| Secret scan | gitleaks (CI) | TODO | pending first push |

### Known residual warnings (non-blocking)

1. 6 × `<img>` usage — fixed in Step 3 via `next/image` (defect D11).
2. 2 × unused imports in `components/cart-drawer.tsx` (`X`, `tNav`) — trivial cleanup, deferred.
3. 1 × anonymous default export in `postcss.config.mjs` — style nit, deferred.
4. `react-hooks/set-state-in-effect` disabled in `eslint.config.mjs` — pre-existing hydration guards in `site-header`, `confirmation-page`, `whatsapp-float`. Refactor deferred to Step 3 or Step 9.

### CI status at Step 1

- `quality` job (typecheck, lint, test, build): all blocking, all green.
- `audit` job: `--audit-level=critical`, blocking; runs green despite the 5 upstream highs.
- `gitleaks` job: blocking.

### Step 1 decisions

- `typescript` pinned to `~5.9` (not `@latest` = 7.0) because `eslint-config-next@16.4.2` bundles `typescript-eslint` that rejects TS 7. Bump when Next ships `typescript-eslint` with TS 7 support.
- `zod` kept at `^3` (not `^4`) because `checkout-page.tsx` uses Zod 3 API. Migration deferred to Step 5.
- `next/font` loads Cairo only. `--font-sans` and `--font-serif` remain system stacks (zero visual change).
- `/admin` link kept in mobile menu (D02 is a Step 4 item).
- `metadataBase` added to silence build warnings (D29 partial).

---

## Reproduce the gate at any step

```bash
git checkout <tag>
npm ci
npm run typecheck
npm run lint
npm run test
npm run build
npm audit --audit-level=critical

## Step 2 — Supabase Foundation (Current)

- Git commit: `step-2-done`
- Verified by Claude (46 pgTAP tests passing) and manual Dashboard check (anon blocked from orders, admin allowed).
- Pushed to production via `db push`.

### Step 2 Decisions
- **Admin Writes:** All admin writes go through `service_role` after a `requireAdmin()` check in a server action. Dead admin RLS policies were removed.
- **Guest Proofs:** Guests upload payment proofs via signed URLs issued by a server action.
- **Anon Writes:** No anonymous writes (contact form goes through a server action).
- **Demo Data:** Demo data exists only in `supabase/seed.sql` so `db push` cannot publish it to production.

### Still Open (To be addressed in later steps)
- Storage policy tests.
- True concurrency test for `decrement_stock_atomic`.
- `automation_events` and `audit_log` tables.
- Placeholder settings in `0015` (WhatsApp number and email must be replaced before launch).
- Provisional wilaya codes (59-69) and guessed shipping tiers must be verified against the Journal Officiel.

## Step 3 — Catalog & Admin (Current)

- Git commit: `step-3-done`
- Admin `/admin` route is blocked in production (returns 404). Service role is only used inside Server Actions.
- Product creation uses an atomic Postgres function (`create_product_with_variants`).
- Images are validated (max 1MB, magic bytes, JPEG/PNG/WebP) and stored in `product-images` bucket.
- Playwright E2E tests cover search injection, category filtering, and D18 overlap.

## Step 3 — Catalog & Admin (Current)

- Git commit: `step-3-done`
- Admin `/admin` route is blocked in production (returns 404). Service role is only used inside Server Actions.
- Product creation uses an atomic Postgres function (`create_product_with_variants`) which auto-generates SKUs.
- Images are validated (max 1MB, magic bytes, JPEG/PNG/WebP) and stored in `product-images` bucket.
- Search uses `sanitizeSearchTerm` to prevent PostgREST injection.
- Playwright E2E tests cover search injection, category filtering, and D18 overlap.
