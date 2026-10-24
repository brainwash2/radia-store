# RADIASTORE — PROTOCOL & STEP PROMPTS

## The Loop
1. Paste the preamble.
2. Paste the step prompt.
3. DeepSeek replies with Read Receipt. You say PROCEED.
4. DeepSeek provides complete files.
5. Paste files here. Apply fixes.
6. Run gate: `npm run typecheck && npm run lint && npm run build`.
7. Commit and tag.

## STEP 4: Auth
STEP 4: Authentication and authorization. Deliver: Supabase Auth email+password, cookie sessions through @supabase/ssr and the Next 16 proxy, profiles table with role (customer/admin) and its trigger, login/register/logout pages in FR/AR, a single server-side `requireAdmin()` / `requireUser()` helper used by EVERY admin page, server action and route handler (never UI-only checks), removal of the public /admin link for non-admins, rate limiting on auth endpoints. Tests: anonymous and customer are denied on every admin route/action (unit + E2E), session expiry, role escalation attempt via client-side tampering. OWASP: A01, A07.

## STEP 5: Orders Core
STEP 5: Orders core. Read Receipt for checkout-page.tsx, confirmation-page.tsx, cart-store.ts, lib/format.ts, contact page. Deliver: a shared Zod schema (client + server), a server action createOrder that (a) ignores any client price/shipping, (b) loads variants/prices/shipping from the DB, (c) validates stock and decrements atomically, (d) creates orders/order_items/order_status_history in one transaction, (e) rate-limits by IP and phone, rejects honeypot hits and detects duplicates, (f) generates an unguessable public reference, (g) returns a signed, expiring confirmation token. Rebuild checkout with react-hook-form + the shared schema, per-field errors, searchable wilaya combobox, no PII in localStorage (D03), cart persisting only {variantId, quantity} (D04), confirmation and guest tracking by token + phone (rate-limited, no enumeration), a real contact-form server action (D17), WhatsApp number/message from settings and translated (D12). Tests: price-tampering, negative/huge quantities, last-unit race, duplicate submit, tracking enumeration, phone validation. OWASP: A01, A04, A05, A06, A08, A10.

## STEP 6: Payments
STEP 6: Payments. FIRST output the Research Brief (VERIFIED / TO VERIFY / OPEN QUESTIONS) for Chargily Pay with official doc URLs, and STOP; wait for me to confirm. After my confirmation deliver: the PaymentProvider interface, `cod`, `manual-baridimob` (CCP/RIP + QR from settings, unique payment reference, proof upload to the private bucket with type/size checks, admin approve/reject, auto-cancel timeout) and `chargily` (server-side checkout creation, order id in metadata, webhook route that verifies the signature on the RAW body, idempotent by event id, never trusts the return URL). Tests: forged signature, replayed webhook, amount mismatch, out-of-order events, proof upload abuse. OWASP: A02, A04, A08, A09, A10.

## STEP 7: Admin Operations
STEP 7: Admin operations. Replace the mock admin page. Deliver: orders list/detail with filters (status, payment status, wilaya, date), status transitions validated server-side with order_status_history, printable order slip, payment verification queue, shipping rates editor (69 wilayas), users and roles page, dashboard (orders today, revenue, pending confirmations, low stock), audit_log entries for every sensitive action. Mobile-usable. Tests: transitions matrix (illegal transitions rejected), RLS, E2E admin flow.

## STEP 8: Customer Account (Enhanced)
STEP 8: Customer account. Deliver: order history, order detail with tracking timeline (Order Placed -> Confirmed -> Shipped -> Delivered) and payment status, profile with saved address, linking of past guest orders ONLY after phone OTP verification, account deletion/export request stub.
**CRITICAL UX CONSTRAINT:** Guest checkout MUST remain the default. Do NOT force mandatory registration. The OTP linking flow must be available post-purchase.
**ADMIN GRID UPGRADE:** Integrate TanStack Table v8 for the admin orders and products lists to enable server-side pagination and virtual scrolling.
Tests: a customer can never read another customer's order (RLS + E2E). Guest can claim past orders via OTP. RLS prevents cross-customer access.

## STEP 9: Hardening (Enhanced)
STEP 9: Hardening against OWASP Top 10:2025. Deliver: security headers and a strict CSP (nonces; allow only Supabase, Chargily, needed image hosts), HSTS, rate limiting review, error boundaries (error.tsx, global-error.tsx, loading.tsx), logging + alerting (Sentry or equivalent), dependency audit and pinning, secret scan, robots/sitemap/OG assets, a written threat model (one page) and a table mapping each of A01..A10 to the exact file/policy that implements the control, plus the known residual risks.
**SYSTEM DESIGN UPGRADES:** Integrate Redis for caching expensive dashboard metrics. Integrate Meilisearch/Typesense for product search. Provide the exact implementation plan for both.

## STEP 10: QA and UAT
STEP 10: Full QA. Deliver: Playwright suite (360px and 1280px, FR and AR/RTL) for browse -> cart -> COD checkout, Chargily test mode, BaridiMob proof flow, admin verification, guest tracking; axe accessibility checks; Lighthouse CI budgets (mobile > 85, desktop > 90); an OWASP ZAP baseline run guide against staging; a manual pentest checklist (IDOR, price tampering, webhook replay, rate limits, upload abuse); a UAT script the client can follow on a real phone.

## STEP 11: Launch
STEP 11: Launch. Deliver: production environment checklist (separate keys, redirect URLs, RLS verified in the production project), backups, monitoring and uptime alerts, domain/DNS, legal pages (terms, privacy, returns) in FR/AR with a note to verify Algerian personal-data law requirements, rollback plan, post-launch 7-day watch list.

## STEP 12: Automation
STEP 12: Automation (Phase 2). Using the automation_events outbox from Step 5: deliver n8n workflows (self-hosted) for WhatsApp order confirmation (Meta Cloud API, approved templates, human handoff), daily owner report, low-stock alert, then the support assistant. Research Brief first for WhatsApp Business onboarding. Security: HMAC verification, scoped API key, prompt-injection defenses (OWASP LLM Top 10) for any LLM step, PII minimization, no free-form model access to the database.
