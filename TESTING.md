# VyaktiFin — Testing & Verification Guide

## Automated Test Suite (`npm test`)
27 passing Vitest assertions across:
- `tests/intelligence.test.ts` (13 tests): transaction intelligence, segmentation, recommendation hybrid formula, stress detection corroboration, MAD fraud anomaly scoring, explainability objects, consent/suppression gates, multilingual grounded assistant safeguards.
- `tests/api-and-security.test.ts` (14 tests):
  - All 12 Master Prompt §3 auth/isolation/RBAC/session/expiry/tenant cases (`401`/`403` enforcement).
  - Separate `vf_customer_session` vs `vf_bank_session` isolation.
  - `scrypt` password hashing & timing-safe verification.
  - Budget/goal validation & recommendation frequency caps.
  - `REVERSED` exclusion, own-account transfer exclusion, and refund expense-offsetting.
  - Canonical ingestion validation, refund/transfer detection, outbox backoff math.
  - Allowlisted assistant tool consent enforcement & LLM fallback resilience.

## Typecheck, Lint & Build
```bash
npm run typecheck
npx eslint src tests
npm test
npm run build
```

## Browser E2E Status
`e2e/hackathon-walkthrough.spec.ts` remains a walkthrough blueprint; Playwright browser binaries are not installed in this environment. Real Playwright execution is recorded as a remaining hardening item in `IMPLEMENTATION_STATUS.md`.
