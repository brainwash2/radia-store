# RADIASTORE — PROTOCOL & STEP PROMPTS (RESEARCHER EDITION)

## The Protocol (Token Efficient)
1. Read the attached `CODEBASE_GUIDE.md`, `Progress.md`, and `gitingest_bundle.txt`.
2. DO NOT wait for a "PROCEED". Provide the complete code immediately.
3. Output full files in text blocks with exact file paths. No sandboxes.

## STEPS 4-9: [COMPLETED & VERIFIED]

## STEP 10: QA and UAT [IN PROGRESS / BLOCKED]
Playwright, Axe, Lighthouse. Blocked due to Payment Pivot. Will be re-run after Step 10.5.

## STEP 10.5: PAYMENT PIVOT (CURRENT TASK)
**Objective:** Remove BaridiMob. Add Chargily Pay V2 (CIB/Edahabia) and WhatsApp. Fix UI bugs.
- **Remove:** `manual_baridimob` method, `lib/actions/baridimob.ts`, admin payment queue, proof upload form, DB columns.
- **Add Chargily:** Install `@chargily/chargily-pay`. Create `createChargilyCheckoutAction` (TEST MODE). Redirect to `checkout_url`.
- **Add WhatsApp:** New radio option. Redirects to `wa.me`.
- **UI Fixes:** Remove double Wilaya input. Fix hardcoded COD box. Default to Chargily.

## STEP 11: Launch
Production checklist, backups, monitoring, legal pages, rollback plan.

## STEP 12: Automation
n8n workflows for WhatsApp, reports, low-stock alerts.
