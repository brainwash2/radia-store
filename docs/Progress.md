# RadiaStore — Project Progress & Architecture State

## 1. The "Ground Zero" Reality
- **Cart Store:** Only stores `{ variantId, quantity }`.
- **Atomic Orders:** `create_order_atomic` RPC with `FOR UPDATE` stock locks and server-side pricing.
- **Auth:** Supabase Auth with `@supabase/ssr` (HttpOnly cookies).
- **Storefront:** HMAC `?t=` token confirmation, 69 DB-driven wilayas.
- **Database:** 25 migrations.
- **Security:** Hydration Error #441 fixed. `requireAdmin()` gates all admin routes. Surgical `service_role` grants. Node-side OTP hashing.

## 2. AI Workflow & Tooling
- **Lead Researcher:** Claude Sonnet 5.5.
- **Lead Executor:** DeepSeek.
- **Deployment:** Vercel (staging). Supabase Cloud (production).

## 3. Where We Are Now (Current Reality)
- **Steps 0-6.5:** VERIFIED in production.
- **Step 7 (Admin):** FULLY COMPLETE. Shipping Rates Editor, Users/Roles page, and TanStack Table v8 integrated and tested. E2E admin tests are pending in Step 10.
- **Step 8 (Customer Account):** FULLY COMPLETE. Guest checkout remains default. OTP linking flow built (SMS gateway stubbed for Step 12). 
- **Status:** 133+ unit tests passing. Build successful. Migrations 0023, 0024, and 0025 applied to production.

## 4. What's Left (The Final Stretch)
- **Step 9 (Current Focus):** Hardening (CSP, HSTS, Error Boundaries, Sentry, Redis caching, Meilisearch).
- **Step 10:** QA (Playwright E2E, axe accessibility, Lighthouse).
- **Step 11:** Launch (Algerian VPS deployment, legal pages).
- **Step 12:** Automation (WhatsApp API, n8n webhooks).
