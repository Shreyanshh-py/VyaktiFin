# VyaktiFin — Phase 0 Repository & Database Audit

Generated as Phase 0 of the Complete System Implementation Master Prompt. Verified directly against the workspace files, live Supabase project `nocojkirvmuxhufcxryt` (`VyaktiFin`, Postgres `17.12.0.012`), and test suite at commit `822f4ed`.

## Classification Legend
- **Implemented & verified**: Code exists, connected to persistent data/runtime, and verified by tests/checks.
- **Partially implemented**: Working skeleton exists, but incomplete against enterprise target (e.g., `/tmp` fallback, missing RBAC/multi-tenancy, partial DB reads).
- **Implemented but not tested**: Code exists, lacks automated coverage.
- **Missing**: Required by Master Prompt but not yet present.
- **Broken**: Runtime or security defect found during audit.
- **Future integration**: Adapter contract only; external live provider intentionally simulated/unconfigured.

## Live Supabase Database Audit (`nocojkirvmuxhufcxryt`)
Tracked migrations applied:
1. `20261229092724_initial_schema` (`001_initial_schema.sql`) — 24 base tables + `private.is_bank_staff()`.
2. `20261229092744_complete_rls_and_indexes` (`002_complete_rls_and_indexes.sql`) — RLS policies, grants, indexes.
3. `20261229095005_add_kyc_fields_and_tier_constraints` (`003_kyc_fields.sql`) — masked/hashed PAN & Aadhaar columns + KYC status.

Actual persisted row counts:
- `public.users`: 7
- `public.staff_users`: 1 (`Demo Bank Analyst`, department `Responsible AI & Risk Ops`)
- `public.customer_profiles`: 6 (5 personas: Riya Sharma, Meera Patel, Arjun Verma, Kavita Desai, Aman Khan + 1 signup account `Shreyansh Soni`)
- `public.accounts`: 6
- `public.product_catalog`: 8
- `public.model_versions`: 5
- `public.consents`: 6
- `public.transactions`: **1** (only opening deposit for signup account; zero persona history seeded)
- `public.customer_preferences`: 1
- `public.audit_logs`: 1
- `public.financial_features`, `customer_segments`, `consent_history`, `recommendations`, `recommendation_reasons`, `stress_alerts`, `fraud_alerts`, `fraud_cases`, `assistant_conversations`, `assistant_messages`, `onboarding_journeys`, `kyc_sessions`, `loan_enquiries`, `support_requests`: **0 rows**

## Feature-by-Feature Audit Matrix

| Area | Status | Audit Finding |
| --- | --- | --- |
| Next.js 15 App Router + React 19 + TS strict + Tailwind | Implemented & verified | Compiles cleanly (`typecheck`, `eslint`, `build`, 21/21 Vitest pass). |
| Separate Consumer UI routes (`/customer/*`) | Implemented & verified | 11 routes exist. Zero links to `/bank/*` found in `src/app/customer/` or `customer-shell.tsx`. |
| Separate Bank UI routes (`/bank/*`) | Partially implemented | 10 routes exist (`/bank`, `/login`, `/customers`, `/customers/[id]`, `/recommendations`, `/wellness`, `/fraud`, `/journeys`, `/responsible-ai`, `/audit`, `/settings`). Missing `/bank/staff`. |
| Separate Auth Cookies (`vf_customer_session` / `vf_bank_session`) | **Broken / Missing** | Single cookie `vf_demo_session` shared across both portals (`src/lib/security/session.ts`). No server-side session revocation or expiration enforcement. |
| Fail-closed API authorization | **Broken** | `authorizeCustomerRequest()` returns `{ allowed: true }` when no cookie is present. `authorizeBankRequest()` allows non-admin access unless `VYAKTIFIN_STRICT_ROLE_COOKIES === "true"`. |
| Multi-tenancy (`tenants`, `tenant_id`) | Missing | No `tenants` table, no `tenant_memberships`, no `tenant_id` scoping on domain tables or queries. |
| DB-backed Staff Auth & RBAC | Missing | `/api/auth/bank-login` compares against single env-var credentials (`EMP-VF-001` / `analyst@vyaktifin.demo`). No `staff_roles` or `staff_permissions`. |
| Cross-customer data isolation via `/api/demo/state` | **Broken** | `GET /api/demo/state` returns all customer profiles without auth, and `CustomerShell` loads it via `VyaktiFinProvider`. |
| PostgreSQL persistence (eliminate `/tmp` JSON) | **Broken / Partially implemented** | `DemoRepository` (`/tmp/vyaktifin-demo-store-v1.json`) is the real source of truth. `SupabaseRepository` delegates almost every method to `this.fallback`. |
| 6–12 month deterministic synthetic DB seed | Missing | Only 1 row exists in `public.transactions`. Rich persona transactions live only in `src/data/seed-data.ts`. |
| Canonical Transaction Ingestion Pipeline | Missing | No `NormalizedTransaction` pipeline, no `ingestion_batches`, no idempotency/dedupe/reversal/own-transfer exclusion at ingestion boundary, no `/api/v1/internal/transactions/ingest`. |
| Feature Engineering Snapshots (`7d/30d/90d/180d`) | Partially implemented | Pure TS calculation exists (`transaction-intelligence.ts`), but snapshots are not persisted to `feature_snapshots` or `financial_features`. |
| 8 Intelligence Engines | Partially implemented | All 8 modular TS services exist under `src/services/intelligence/` and pass unit tests, but do not persist immutable `decision_records`, do not prevent duplicate alerts, and do not enforce DB-backed consent/suppression on persisted entities. |
| Recommendation Lifecycle | Partially implemented | Statuses currently `active/saved/dismissed/explored/suppressed`; missing full audit lifecycle (`GENERATED → ELIGIBLE → PRESENTED → VIEWED → SAVED/DISMISSED/EXPLORED`), policy version, and expiration. |
| Conversational AI Tool Calling | Partially implemented | Deterministic multilingual fallback (EN/HI/GU) + OpenAI/Anthropic/Gemini adapters exist, but no explicit allowlisted tool-call dispatch contract. |
| Transactional Outbox (`event_outbox` / `event_inbox`) | Missing | No outbox/inbox tables, no event claiming/retries/DLQ worker, no `/api/v1/internal/events/process`. |
| Standardised `/api/v1/*` APIs | Missing | Current routes live under `/api/customer/[id]/*`, `/api/bank/*`, `/api/auth/*`, `/api/demo/*`. No `/api/v1/me/*`, `/api/v1/bank/*`, or `/api/v1/internal/*`. |
| Integration Adapters & Honest Statuses | Partially implemented | LLM providers exist; missing unified adapter interfaces/status registry for Banking Data, Account Aggregator, KYC, Speech/STT, and Notifications. |
| Bank Case Assignment & Internal Notes | Missing | Stress review and fraud case updates exist in `/tmp` only; no `review_assignments`, no `review_notes` (strictly isolated from consumer APIs). |
| Browser E2E Tests (Playwright) | Missing | `e2e/hackathon-walkthrough.spec.ts` contains only descriptive strings, not executable tests. |
| Live Real Bank / AA / Regulatory KYC / Payments | Future integration | Intentionally simulated with discreet `SIMULATED BANKING DATA` indicators. |
| Speech-to-Text server adapter | Future integration | Client Web Speech hook (`use-voice-speech.ts`) works in Chromium; Brave blocks backend. Server STT adapter contract to be added as honestly `NOT CONFIGURED`. |

## Key Risks & Immediate Actions
1. **Cross-portal & unauthenticated API exposure** — Fixed in Phase 1 by splitting cookies (`vf_customer_session` / `vf_bank_session`), backing sessions with DB expiration + revocation (`app_sessions`), enforcing strict `401`/`403` across all protected APIs, and adding RBAC permissions.
2. **Volatile `/tmp` state & single DB transaction** — Fixed in Phase 2 by migration `004_enterprise_platform.sql`, deterministic 8-month PostgreSQL seed for all 5 personas (+ existing Shreyansh Soni account preserved), and full Supabase-backed repositories.
3. **Persona alignment note**: Live DB already contains Riya (`healthy_savings`), Meera (`financial_stress`), Arjun (`irregular_income`), Kavita (`vernacular_banking`, Gujarati), and Aman (`suspicious_transaction`) — preserving existing seeded UUIDs and `seed-data.ts` contracts avoids breaking existing tests/UI while enriching their 8-month transaction histories with own-account transfers, refunds, reversals, UPI, subscriptions, EMIs, and cash withdrawals.
