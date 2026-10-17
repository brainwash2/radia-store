# Baseline — untouched Bolt prototype

Recorded before any code change. Do not fix these here; they are addressed in later steps.

## Environment

- Date: 2026-10-17
- Node (`node -v`): v24.21.0
- npm (`npm -v`): (record)
- OS: Kali Linux
- Git commit (`git rev-parse --short HEAD`): 8fc60e8 (`bolt-prototype`)

## Results on the untouched code

| Check | Command | Result | Notes |
|---|---|---|---|
| Install | `npm ci` | PASS | 564 packages. 29 vulns reported by postinstall audit (see below). |
| Typecheck | `npm run typecheck` | PASS | After `@types/node` bump and vitest install. |
| Lint | `npm run lint` | PASS (warnings) | 6 `<img>` warnings (about, home, cart-page, product-detail×2). Non-blocking, exit 0. |
| Unit tests | `npm run test` | PASS | `lib/format.test.ts` — 1 file, 12 tests. |
| Build | `npm run build` | PASS (warnings) | 53 static pages. 2 `metadataBase` warnings (D29). 2 `deopted into client-side rendering` warnings for `/[locale]/order-confirmation` and `/[locale]/shop` (D16 / D22). |
| Audit | `npm audit --audit-level=high` | FAIL | 29 vulns: 6 moderate, 22 high, 1 critical (next@13.5.1). Expected; cleared at Step 1. |
| Secret scan | gitleaks (CI) | TODO | First run on push. |

## Known baseline failures

1. `npm audit`: critical vulnerability in `next@13.5.1`. Do not fix in Step 0 — Step 1 migrates the stack.

## Baseline notes

- Bolt pins `@types/node@20.6.2`. Step 0 bumped it to `^22.12.0` to satisfy Vitest 5's peer `vite@8` requirement. Step 1 will bump to `^24.x` alongside TypeScript.
- Lint warnings are the expected `<img>` advisories (D11). No lint errors.
- Build warnings are the expected `metadataBase` (D29) and client-side-deopt (D16/D22) advisories.

## CI status at Step 0

- `quality` job (typecheck, lint, test, build): all blocking.
- `audit` job: blocking by design; expected red until Step 1.
- `gitleaks` job: blocking.

## Step 1 prerequisites

- `npm view next dist-tags` must be re-checked at the start of Step 1; if a major newer than 16 is stable, confirm before upgrading.
