# RadiaStore — Project Progress & Architecture State

## 1. The "Ground Zero" Reality
- **Cart Store:** Only stores `{ variantId, quantity }`.
- **Atomic Orders:** `create_order_atomic` RPC with `FOR UPDATE` stock locks and server-side pricing.
- **Auth:** Supabase Auth with `@supabase/ssr` (HttpOnly cookies).
- **Storefront:** HMAC `?t=` token confirmation, 69 DB-driven wilayas.
- **Database:** 26 migrations.
- **Security:** Strict CSP with nonces, HSTS, X-Frame-Options. Custom structured logger with PII scrubbing (Law 18-05 compliant). Redis circuit breakers.

## 2. AI Workflow & Tooling
- **Lead Researcher:** Claude Sonnet 5.5.
- **Lead Executor:** DeepSeek.
- **Deployment:** Vercel (staging). Supabase Cloud (production).

## 3. Where We Are Now (Current Reality)
- **Steps 0-9:** VERIFIED in production.
- **Step 10 (QA):** COMPLETED (Tests written, but E2E is skipped locally due to JSON corruption which is now fixed).
- **Step 10.5 (Current Focus):** **PAYMENT PIVOT**. We are removing the manual BaridiMob proof upload. We are implementing automated Chargily Pay V2 (CIB/Edahabia) and adding a WhatsApp checkout option. We are fixing checkout UI bugs.
- **Step 11:** Launch (Algerian VPS).
- **Step 12:** Automation.

## 4. Pending Tasks
- Implement Chargily Pay V2 integration.
- Remove all BaridiMob code and DB references.
- Fix checkout UI (Remove double Wilaya input, fix hardcoded COD box, reorder payment methods).
