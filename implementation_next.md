# VyaktiFin — Next Implementation Roadmap (`implementation_next.md`)

> **Reviewed against:** [PRODUCT_SPEC.md](./PRODUCT_SPEC.md), [implementation.md](./implementation.md), and the live `src/` + `supabase/` codebase.  
> **Current baseline:** Commit `9810708` on `main` — 21 UI routes, 14 API routes, 8 deterministic intelligence engines, 13/13 Vitest tests passing, 0 typecheck errors, 0 ESLint errors, clean `next build` (29 static + 15 dynamic routes).

This document lists **what is genuinely left to build**, ordered from highest impact (security, data completeness, and hackathon demo polish) to production hardening.

---

## Priority Matrix

| Priority | Track | Goal | Estimated Effort |
|---|---|---|---|
| **P0** | Security & Supabase Completion | Wire `assertCustomerAccess` in API routes, finish RLS policies on all 24 tables, implement `SupabaseRepository` + `seed.sql` | 1–2 days |
| **P1** | Complete Spec Feature Gaps | Add missing filters/drawers, interactive goal creation, budget simulator, analyst notes input, fraud confirmation dialog | 1 day |
| **P1** | Full Vernacular i18n (`en` / `hi` / `gu`) | Translate the 6 remaining English-only customer pages + add voice input/read-aloud for accessibility | 1 day |
| **P2** | Multi-Provider LLM Adapter | Add Anthropic & Gemini adapters + multi-turn conversation memory + graceful fallback tests | 0.5 day |
| **P2** | UI Consistency & Route Boundaries | Align remaining inner `/customer/*` and `/bank/*` pages to OKLCH anti-slop system + add `error.tsx`, `not-found.tsx`, `loading.tsx` | 0.5–1 day |
| **P3** | Automated E2E Testing, CI & Security Headers | Playwright demo walkthrough test, API route tests, GitHub Actions CI, HTTP security headers in `next.config.ts` | 0.5–1 day |

---

## Phase 1 (P0): Security Enforcement & Complete Supabase Backend

### 1.1 Enforce Session-Scoped Authorization in API Routes
- **Current gap:** `assertCustomerAccess()` exists in `src/repositories/demo-repository.ts` and is unit-tested, **but** `/api/customer/[id]/*` and `/api/bank/*` do not currently verify the caller's active session cookie/role before serving or mutating data.
- **To build:**
  - Create `src/lib/security/session.ts` with signed `HttpOnly` demo session cookie (or Supabase Auth JWT when `VYAKTIFIN_DATA_PROVIDER=supabase`).
  - Enforce `assertCustomerAccess(session.role, session.customerId, params.id)` on every `/api/customer/[id]/*` route.
  - Enforce `session.role === "bank_admin"` on every `/api/bank/*` route.
  - Return HTTP `401`/`403` cleanly with safe error messages when unauthorized.

### 1.2 Complete RLS Policies on All Remaining Tables
- **Current gap:** `supabase/migrations/001_initial_schema.sql` enables RLS on all 24 tables, but explicit `CREATE POLICY` rules are only defined for 8 tables (`users`, `customer_profiles`, `consents`, `accounts`, `transactions`, `product_catalog`, `model_versions`, `audit_logs`).
- **To build (`supabase/migrations/002_complete_rls_and_indexes.sql`):**
  - Add `TO authenticated` ownership + `private.is_bank_staff()` policies (using `(select auth.uid())`, never deprecated `auth.role()`) for:
    - `staff_users`, `customer_preferences`, `financial_features`, `customer_segments`
    - `consent_history`, `recommendations`, `recommendation_reasons`
    - `stress_alerts`, `fraud_alerts`, `fraud_cases`
    - `assistant_conversations`, `assistant_messages`
    - `onboarding_journeys`, `kyc_sessions`, `loan_enquiries`, `support_requests`
  - Add explicit `INSERT`/`UPDATE` policies with both `USING` and `WITH CHECK` clauses (remembering Postgres `UPDATE` requires a matching `SELECT` policy).
  - Add `GRANT` statements scoped strictly to required operations for `authenticated`.
  - Add `supabase/seed.sql` seeding the same 5 fictional personas cleanly for Supabase local/cloud dev.

### 1.3 Implement `SupabaseRepository`
- **Current gap:** `src/repositories/supabase-client.ts` provides a client helper, **but** `getRepository()` always returns `DemoRepository`.
- **To build:**
  - Create `src/repositories/supabase-repository.ts` implementing the full `IVyaktiFinRepository` interface using server-side Supabase queries (batch queries to prevent N+1).
  - Switch `getRepository()` in `src/repositories/index.ts` based on `isSupabaseConfigured()` so setting env vars activates Supabase with zero UI changes.
  - Add contract tests verifying `DemoRepository` and `SupabaseRepository` return identical bundle shapes.

### 1.4 Production Security Headers
- Add `headers()` in `next.config.ts`:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(self), geolocation=()` (allowing mic only for optional voice chat)
  - Strict `Content-Security-Policy` compatible with Next.js + Recharts.

---

## Phase 2 (P1): Missing Interactive Features from `PRODUCT_SPEC.md`

### 2.1 Customer Financial Wellness (`/customer/wellness`)
- **Current gap:** "Create a savings goal" and "Review budget" are static navigation links instead of live interactive tools.
- **To build:**
  - **Add Savings Goal Modal + API (`POST /api/customer/[id]/goals`)**: lets customers add/edit goals (title, target amount, target date, category), immediately recomputing recommendation `goalAlignment` scores!
  - **Interactive Monthly Budget Planner**: sliders for Essentials, Savings Target, and Flexible Spend calculated from actual income, persisted via preferences/budget state.

### 2.2 Suraksha Fraud Protection (`/customer/security`)
- **Current gap:** Simulated account protection confirmation dialog and optional feedback input are minimal.
- **To build:**
  - Add explicit confirmation modal when marking a transaction unrecognised or requesting simulated temporary freeze/protection (never actually freezes anything, logs to Audit Log).
  - Add customer feedback textarea before case creation so analysts see the customer's exact explanation.

### 2.3 Bank Portal Spec Gaps
- **Audit Logs (`/bank/audit`)**: Add **detail drawer/modal** on row click displaying structured `metadata`, actor, timestamp, and correlation ID (per Spec 8.8), plus date filter & CSV export.
- **Bank Overview (`/bank`)**: Add **date range filter** (`7d / 30d / 90d / All`) dynamically filtering activity counts and timeline (per Spec 8.1).
- **Recommendation Studio (`/bank/recommendations`)**: Add **Customer Segment filter** and **Active / Saved / Dismissed / Suppressed** status filter (per Spec 8.3).
- **Fraud Intelligence (`/bank/fraud`)**: Add editable **analyst notes** input when escalating/closing a fraud case (per Spec 8.5).
- **Stress Intelligence (`/bank/wellness`)**: Add reviewer notes field saved with status transitions (per Spec 8.4).
- **Responsible AI (`/bank/responsible-ai`)**: Add interactive **Fairness Cohort Table** comparing recommendation/suppression rates across `Tier 1 / Tier 2 / Tier 3` and `EN / HI / GU` personas (clearly labeled as illustrative demo sample size `n=5`).

### 2.4 Data Persistence Hardening for Vercel
- `/tmp/vyaktifin-demo-store-v1.json` is ephemeral across cold starts on serverless deployments like Vercel.
- **To build:** Document this clearly and support optional Upstash Redis / Vercel KV or Supabase persistence adapter via `VYAKTIFIN_DATA_PROVIDER`.

---

## Phase 3 (P1): Complete Vernacular Localization & Accessibility

- **Current gap:** `getTranslations(locale)` is wired into `CustomerShell`, `/customer`, `/customer/assistant`, and `/customer/security`. Six customer routes remain mostly English:
  1. `/customer/financial-life`
  2. `/customer/recommendations`
  3. `/customer/wellness`
  4. `/customer/banking`
  5. `/customer/privacy`
  6. `/customer/settings`
- **To build:**
  - Expand `src/lib/i18n/translations.ts` with typed section dictionaries for all 6 pages across `en`, `hi`, and `gu` (keeping `LOCALE_REGISTRY` extensible for Marathi `mr` / Tamil `ta`).
  - Add optional **Voice Input / Text-to-Speech** inside `/customer/assistant` using browser `SpeechRecognition` / `speechSynthesis` (`en-IN`, `hi-IN`, `gu-IN`) with graceful fallback if unsupported — huge impact for Tier 2/3 and first-time digital users!
  - Translate `formatCategoryLabel()` labels inside `en` / `hi` / `gu` so charts & transaction timelines match the active language.

---

## Phase 4 (P2): Multi-Provider LLM Adapter & Multi-Turn Memory

- **Current gap:** `src/services/intelligence/conversational-assistant.ts` currently wires only `openai` + deterministic fallback; `anthropic` and `gemini` env vars in `.env.example` are not implemented yet.
- **To build:**
  - Implement clean provider modules under `src/services/intelligence/llm-providers/`:
    - `openai.ts`
    - `anthropic.ts` (`ANTHROPIC_API_KEY`)
    - `gemini.ts` (`GEMINI_API_KEY`)
  - Pass the last 6 sanitized conversation turns for multi-turn coherence (respecting `assistant_context` consent).
  - Add strict response-length cap, timeout (`AbortController` 8s), and automatic fallback to the deterministic engine if any provider returns an error or times out.
  - Add unit tests mocking provider failures to prove fallback reliability.

---

## Phase 5 (P2): Inner-Page Anti-Slop Visual Consistency & Error Boundaries

- **Current gap:** `/`, `/demo`, `CustomerShell`, `BankShell`, `/customer`, `/customer/financial-life`, and `/bank` were upgraded to the OKLCH anti-slop design system. Inner pages still contain older `rounded-xl` / `bg-muted/50` / em-dash / multi-color idioms.
- **To build:**
  - Audit and align:
    - `/customer/recommendations`, `/customer/wellness`, `/customer/security`, `/customer/assistant`, `/customer/banking`, `/customer/privacy`, `/customer/settings`
    - `/bank/customers`, `/bank/customers/[id]`, `/bank/recommendations`, `/bank/wellness`, `/bank/fraud`, `/bank/journeys`, `/bank/responsible-ai`, `/bank/audit`, `/bank/settings`
  - Add missing Next.js App Router boundary files:
    - `src/app/not-found.tsx` (branded 404 with return links to `/`, `/customer`, `/bank`)
    - `src/app/error.tsx` (graceful error boundary with reset button)
    - `src/app/customer/loading.tsx` & `src/app/bank/loading.tsx` (layout-matched skeletons)
  - Remove remaining em dashes (`—`) from UI labels/prose and standardize `strokeWidth` on icons.

---

## Phase 6 (P3): Testing, E2E Verification & CI/CD

### 6.1 Expand Automated Tests
- **API Route Integration Tests (`tests/api.test.ts`)**: Verify Zod rejection (`400`), rate limiting (`429`), cross-customer block (`403`), consent withdrawal propagation, and reset endpoint.
- **Intelligence Edge Cases (`tests/intelligence.test.ts`)**: Add explicit tests for `SUPPRESSED_AFFORDABILITY`, `SUPPRESSED_FREQUENCY_LIMIT`, zero-transaction customer edge case, and LLM timeout fallback.
- **Playwright E2E Suite (`e2e/hackathon-walkthrough.spec.ts`)**: Automate the full 16-step judge walkthrough from `PRODUCT_SPEC.md` Section 19:
  1. Landing -> Customer Dashboard (Riya) -> Inspect "Why am I seeing this?"
  2. Switch to Meera -> Verify `SUPPRESSED_STRESS` hides all lending products
  3. Switch to Kavita -> Send Gujarati assistant prompt -> Assert Gujarati reply
  4. Switch to Aman -> Reject suspicious transaction -> Open `/bank/fraud` -> Verify case created & update status
  5. Withdraw consent in `/customer/privacy` -> Verify `/customer/recommendations` pauses immediately

### 6.2 GitHub Actions CI Workflow (`.github/workflows/ci.yml`)
Run on every push & PR to `main`:
1. `npm ci`
2. `npm run typecheck`
3. `npx eslint src tests`
4. `npm test`
5. `npm run build`

### 6.3 Deployment Verification Checklist
- Connect GitHub repo `Shreyanshh-py/VyaktiFin` to Vercel.
- Set env vars for Demo Mode (`VYAKTIFIN_DATA_PROVIDER=demo`, `VYAKTIFIN_LLM_PROVIDER=fallback`) or live Supabase + LLM keys.
- Verify direct-URL refresh across all 21 routes and mobile viewport (`375px`) usability.
- Add `LICENSE`, live demo URL, and screenshots to `README.md`.

---

## Recommended Execution Order (Next 3 Sprints)

1. **Sprint 1 (Hackathon Win Polish):** Complete Phase 2 (Audit detail drawer, segment/date filters, add goal & budget planner, fraud confirmation + feedback) + Phase 3 (full HI/GU translation across all 6 customer pages + voice input in Assistant).
2. **Sprint 2 (Production Readiness):** Complete Phase 1 (API session auth enforcement, `002_complete_rls_and_indexes.sql`, `SupabaseRepository`, `seed.sql`, security headers) + Phase 4 (Anthropic & Gemini adapters).
3. **Sprint 3 (Hardening & Polish):** Complete Phase 5 (inner-page anti-slop pass + `not-found.tsx`/`error.tsx`/`loading.tsx`) + Phase 6 (Playwright E2E, API tests, GitHub Actions CI, Vercel deploy).
