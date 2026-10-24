# RADIASTORE — PROTOCOL & STEP PROMPTS

## The Loop
1. Paste the preamble.
2. Paste the step prompt.
3. DeepSeek replies with Read Receipt. You say PROCEED.
4. DeepSeek provides complete files.
5. Paste files here. Apply fixes.
6. Run gate: `npm run typecheck && npm run lint && npm run build`.
7. Commit and tag.

## STEP 8: Customer Account (Enhanced)
STEP 8: Customer account. Deliver: order history, order detail with tracking timeline (Order Placed -> Confirmed -> Shipped -> Delivered) and payment status, profile with saved address, linking of past guest orders ONLY after phone OTP verification, account deletion/export request stub.
**CRITICAL UX CONSTRAINT:** Guest checkout MUST remain the default. Do NOT force mandatory registration. The OTP linking flow must be available post-purchase.
**ADMIN GRID UPGRADE:** Integrate TanStack Table v8 for the admin orders and products lists to enable server-side pagination and virtual scrolling.
Tests: a customer can never read another customer's order (RLS + E2E). Guest can claim past orders via OTP. RLS prevents cross-customer access.

## STEP 9: Hardening (Enhanced)
STEP 9: Hardening against OWASP Top 10:2025. Deliver: security headers and a strict CSP (nonces; allow only Supabase, Chargily, needed image hosts), HSTS, rate limiting review, error boundaries (error.tsx, global-error.tsx, loading.tsx), logging + alerting (Sentry or equivalent), dependency audit and pinning, secret scan, robots/sitemap/OG assets, a written threat model (one page) and a table mapping each of A01..A10 to the exact file/policy that implements the control, plus the known residual risks.
**SYSTEM DESIGN UPGRADES:** Integrate Redis for caching expensive dashboard metrics. Integrate Meilisearch/Typesense for product search. Provide the exact implementation plan for both.
