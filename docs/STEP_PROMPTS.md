# RADIASTORE — PROTOCOL & STEP PROMPTS (RESEARCHER EDITION)

## The Protocol (Token Efficient)
1. Read the attached `CODEBASE_GUIDE.md`, `Progress.md`, and `gitingest_bundle.txt`.
2. DO NOT wait for a "PROCEED" or "GATE PASSED". Provide the complete code immediately.
3. Output full files in text blocks with exact file paths. No sandboxes.

## STEP 4-6.5: [COMPLETED & VERIFIED IN PRODUCTION]
(Auth, Orders Core, Payments, Storefront integration. All live. Do not rewrite.)

## STEP 7: Admin Operations [PARTIALLY COMPLETED - MISSING FEATURES]
The Dashboard, Orders, BaridiMob queue, and Products are live. 
**MISSING:**
1. Shipping Rates Editor (for all 69 wilayas).
2. Users and Roles Management page (listing users, changing roles).
3. Admin E2E Tests (Playwright).

## STEP 8: Customer Account (CURRENT TASK)
Deliver: order history, order detail with tracking timeline (Order Placed -> Confirmed -> Shipped -> Delivered) and payment status, profile with saved address, linking of past guest orders ONLY after phone OTP verification, account deletion/export request stub.
**CRITICAL UX CONSTRAINT:** Guest checkout MUST remain the default. Do NOT force mandatory registration. The OTP linking flow must be available post-purchase.
**ADMIN GRID UPGRADE:** Integrate TanStack Table v8 for the admin orders and products lists to enable server-side pagination and virtual scrolling.
Tests: a customer can never read another customer's order (RLS + E2E). Guest can claim past orders via OTP. RLS prevents cross-customer access.

## STEP 9: Hardening
Deliver: security headers, strict CSP, HSTS, rate limiting review, error boundaries (error.tsx), logging (Sentry), dependency audit, secret scan, robots/sitemap. Threat model and A01-A10 OWASP mapping.
**SYSTEM DESIGN UPGRADES:** Provide the exact architectural plan and code for integrating **Redis** (caching dashboard metrics) and **Meilisearch/Typesense** (product search).

## STEP 10: QA and UAT
Playwright suite (360px/1280px, FR/AR/RTL), axe accessibility, Lighthouse budgets, OWASP ZAP baseline, manual pentest checklist, UAT script.

## STEP 11: Launch
Production checklist, backups, monitoring, domain/DNS, legal pages (FR/AR, Law 18-05), rollback plan.

## STEP 12: Automation
n8n workflows for WhatsApp (Meta Cloud API), daily reports, low-stock alerts. HMAC verification, PII minimization.
