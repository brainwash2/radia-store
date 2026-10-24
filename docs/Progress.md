# RadiaStore — Project Progress & Architecture State

## 1. The "Ground Zero" Reality
- **Cart Store:** Only stores `{ variantId, quantity }`.
- **Atomic Orders:** `create_order_atomic` RPC with `FOR UPDATE` stock locks and server-side pricing.
- **Auth:** Supabase Auth with `@supabase/ssr` (HttpOnly cookies).
- **Storefront:** HMAC `?t=` token confirmation, 69 DB-driven wilayas.
- **Database:** 22 migrations. Migration `0022` applies surgical `service_role` grants (Principle of Least Privilege).
- **Security:** Hydration Error #441 fixed. `requireAdmin()` gates all admin routes.

## 2. AI Workflow & Tooling
- **Lead Researcher:** Claude Sonnet 5.5 (writes architectural code).
- **Lead Executor:** DeepSeek (formats `cat` commands, runs gates, fixes TS errors).
- **Deployment:** Vercel (staging). Supabase (production DB).

## 3. Where We Are Now (Current Reality)
- **Steps 0-6.5:** VERIFIED in production. Login, guest checkout, COD, HMAC confirmation, and storefront all work.
- **Step 7 (Admin):** **PARTIALLY COMPLETED.** Dashboard, Orders list/detail, BaridiMob queue, and Product Management are live and verified.
- **Step 7 (MISSING):** The Shipping Rates Editor (69 wilayas) and the Users/Roles management page were requested in the prompt but are **not in the codebase**. E2E admin tests are also missing (Playwright skipped).
- **Status:** 133/133 unit tests passing. Build successful.

## 4. Next Steps (The Final Stretch)
- **Current Focus:** Close the Step 7 gaps (Shipping Editor, Users page, E2E admin tests) AND build **Step 8 (Customer Account)**.
- **Step 8 Constraints:** Guest checkout remains the default. Do NOT force registration. Implement OTP linking for guest orders. Integrate TanStack Table v8 for admin grids.
- **Step 9:** Hardening (CSP, Redis caching, Meilisearch).
- **Step 10:** QA (Playwright E2E).
- **Step 11:** Launch (Algerian VPS).
- **Step 12:** Automation (WhatsApp API).
