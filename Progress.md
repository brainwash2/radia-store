# RadiaStore — Project Progress & Architecture State

## 1. The "Ground Zero" Reality
Steps 0 through 4 were originally built as a standard prototype. At Step 5, a Lead Researcher discovered critical vulnerabilities (client-trusted prices, localStorage PII, insecure order IDs). We executed a "Ground Zero" rewrite:
- **Cart Store:** Now only stores `{ variantId, quantity }` in localStorage.
- **Atomic Orders:** Orders are created via a Postgres `SECURITY DEFINER` RPC (`create_order_atomic`), which checks stock (`FOR UPDATE`), calculates prices server-side, prevents duplicates (`idempotency_key`), and blocks bots (`honeypot`).
- **Auth:** Supabase Auth with `@supabase/ssr` (HttpOnly cookies).
- **Storefront Integration (Step 6.5):** The `variantId` bug was fixed. The confirmation page now uses a secure HMAC `?t=` token (`verifyConfirmationToken` server action) instead of localStorage.
- **Database:** 22 migrations. `0019` added Admin operations. `0020` fixed order creation. `0021` added public read access for wilayas. `0022` fixed service_role grants.

## 2. AI Workflow & Tooling
- **Lead Executor:** You (the AI reading this).
- **Rate Limits:** The owner uses multiple accounts. You *must* output complete files in text blocks. **DO NOT** use sandbox tools, run terminal commands, or typecheck. Just output the code.
- **Current Deployment:** Vercel (staging/demo only). GitHub repo is private (`brainwash2/radia-store`).

## 3. Where We Are Now (Verified)
- **Steps 0-7 + 6.5:** Code is fully written, pushed to Vercel, and **VERIFIED END-TO-END** in production.
- **Verification passed:** Registered live user -> confirmed email -> promoted to admin via SQL -> loaded admin dashboard -> confirmed hydration fix -> confirmed product management -> confirmed service_role surgical grants.
- **Status:** 133/133 tests passing locally. Build successful. Deployed on Vercel.

## 4. What's Left (The Final Stretch)
- **Step 8 (Current):** Customer Account (Order history, tracking timeline, saved addresses, OTP linking for guest orders).
- **Step 9:** Hardening (CSP, error boundaries, rate-limit review).
- **Step 10:** QA (Playwright E2E, axe accessibility, Lighthouse).
- **Step 11:** Launch (Algerian VPS deployment, legal pages).
- **Step 12:** Automation (WhatsApp API, n8n webhooks).

## 5. Pending Architectural Research (For Lead Researcher)
- **Data Grids:** Evaluate TanStack Table v8 vs Refine.dev for future admin scaling.
- **System Design:** Plan caching layer (Redis) and search layer (Meilisearch/Typesense).
- **Auth Strategy:** Implement Guest Checkout + OTP linking (DO NOT force mandatory registration).
- **Competitor Analysis:** Review OpenStore DZ (https://openstore-dz.vercel.app/ and https://github.com/Meykiio/openstore-dz) for UX inspiration.
