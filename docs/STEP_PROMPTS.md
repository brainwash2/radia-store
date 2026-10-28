# RADIASTORE — PROTOCOL & STEP PROMPTS (RESEARCHER EDITION)

## The Protocol (Token Efficient)
1. Read the attached `CODEBASE_GUIDE.md`, `Progress.md`, and `gitingest_bundle.txt`.
2. DO NOT wait for a "PROCEED" or "GATE PASSED". Provide the complete code immediately.
3. Output full files in text blocks with exact file paths. No sandboxes.

## STEPS 4-9: [COMPLETED & VERIFIED]
(Auth, Orders, Payments, Storefront, Admin, Customer Account, Hardening).

## STEP 10: QA and UAT [IN PROGRESS / BLOCKED]
Playwright, Axe, Lighthouse, Pentest Checklist. E2E tests failed locally due to app crashes (JSON corruption). Deleted BaridiMob tests. Will be re-run once the Payment Pivot (Step 10.5) is complete.

## STEP 10.5: PAYMENT PIVOT (CURRENT TASK)
**Objective:** Remove BaridiMob. Add automated Chargily Pay V2 (CIB/Edahabia) and WhatsApp checkout. Fix checkout UI bugs.
- **Remove:** `manual_baridimob` method, `lib/actions/baridimob.ts`, admin payment queue, proof upload form, DB columns.
- **Add Chargily:** Install `@chargily/chargily-pay`. Create `createChargilyCheckoutAction` (TEST MODE). Redirect to `checkout_url`.
- **Add WhatsApp:** New radio option. If selected, the confirm button redirects to `wa.me`.
- **UI Fixes:** Remove the double Wilaya input. Fix the hardcoded COD box. Set Chargily as the default selected payment method.

## STEP 11: Launch
Production checklist, backups, monitoring, domain/DNS, legal pages (FR/AR, Law 18-05), rollback plan.

## STEP 12: Automation
n8n workflows for WhatsApp (Meta Cloud API), daily reports, low-stock alerts. HMAC verification, PII minimization.
