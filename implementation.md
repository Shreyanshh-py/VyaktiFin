# VyaktiFin — Implementation Specification & Execution Plan

> **Product:** VyaktiFin — *Your money. Understood.*  
> **Category:** AI-powered hyper-personalized banking for Bharat  
> **Status:** Implementation Blueprint (Phase 1 -> Phase 10)

---

## 1. Architectural Vision & Core Principles

VyaktiFin is built around a **Customer-First Intelligence Engine** serving two distinct, connected experiences from a single unified codebase, domain model, and repository layer:

1. **Customer Application (`/customer/*`)**: Mobile-first, approachable, multilingual (English, Hindi, Gujarati) personal banking companion with transparent AI explanations, supportive wellness guidance, Suraksha fraud verification, guided Easy Banking journeys, and granular DPDP-aligned consent controls.
2. **Bank Intelligence Portal (`/bank/*`)**: Enterprise-density operations, risk, compliance, and explainability cockpit for authorised bank employees (Customer 360, Recommendation Studio, Financial Stress Intelligence, Fraud Intelligence, Journey Analytics, Responsible AI, and Audit Logs).

### Non-Negotiable Technical & Ethical Guardrails
- **Zero-dependency Demo Mode**: Full end-to-end execution with deterministic seeded data and deterministic multilingual conversational fallback even when zero external API keys or Supabase credentials are configured.
- **Repository Abstraction**: `IVyaktiFinRepository` defines the contract implemented by `DemoRepository` (in-memory + JSON persistence in `/tmp/vyaktifin-demo-store.json` or `.vyaktifin-store.json` with instant reset) and `SupabaseRepository` (PostgreSQL + RLS).
- **Explainable AI First**: Every recommendation, stress indicator, and fraud alert renders structured `ExplanationObject` telemetry derived directly from the deterministic TypeScript algorithms—never fabricated UI strings.
- **Privacy & Consent Enforcement**: Withdrawing a consent purpose immediately suppresses corresponding intelligence processing (e.g., withdrawing `personalised_recommendations` suppresses recommendations with reason code `SUPPRESSED_CONSENT`; withdrawing `assistant_context` limits assistant personalisation).
- **Responsible Lending**: Financial stress (`Elevated`) suppresses all promotional lending/credit recommendations (`SUPPRESSED_STRESS`) and shifts the UI to supportive guidance.
- **Security & Regulatory Readiness**: No real Aadhaar/PAN/OTP/password/biometric collection; clear demonstration disclaimers on every page; server-side Zod validation, rate limiting, cross-customer isolation, and safe Markdown rendering.

---

## 2. Technology Stack

| Layer | Choice | Purpose |
|---|---|---|
| Framework | Next.js (App Router, TypeScript strict mode) | SSR, App Router pages, Server API routes |
| UI & Styling | Tailwind CSS, Radix UI / shadcn-style primitives, Lucide React | Consistent design tokens, accessible components, light & dark modes |
| Charts & Motion | Recharts, Framer Motion (minimal, purposeful transitions) | Real-data visualizations, subtle hero intelligence graphic |
| Validation | Zod | API input validation, form validation, schema safety |
| Database / Auth | Supabase (`@supabase/supabase-js`) + PostgreSQL SQL migrations with RLS + Demo Repository fallback | Dual-mode persistence (zero-config Demo + Supabase) |
| AI / ML | Pure TypeScript modular intelligence engines + Provider-independent LLM Adapter (`OpenAI` / `Anthropic` / `Gemini` via `fetch` + deterministic fallback) | Zero vendor lock-in, reproducible math, offline resilience |
| Testing | Vitest | Fast unit and integration tests for all intelligence engines & workflows |

---

## 3. Visual Design System

- **Palette**:
  - Primary Dark Teal: `#102B38` (`--vf-teal-900`)
  - Primary Green: `#197B62` (`--vf-green-600`)
  - Secondary Soft Green: `#D8EEE0` (`--vf-green-100`)
  - Background Light: `#F7F8F5` (`--vf-bg`)
  - Surface: `#FFFFFF` (`--vf-surface`)
  - Primary Text: `#182C32` (`--vf-text`)
  - Secondary Text: `#718087` (`--vf-muted`)
  - Semantic Warning (Warm Amber): `#C27803` / `#FEF3C7`
  - Semantic Danger (Restrained Red): `#B91C1C` / `#FEE2E2`
  - Semantic Success (Accessible Green): `#15803D` / `#DCFCE7`
- **Dark Mode**: Deep slate-teal (`#0B1920` canvas, `#122630` surface, `#1C3642` borders, `#EBF2F0` primary text, `#94A9B0` secondary text, `#2BA383` accessible emerald).
- **Typography**: `Inter` (plus Noto Sans Devanagari & Noto Sans Gujarati fallback stack) with tabular numerals (`tabular-nums`) for all currency/percentage metrics.
- **Responsive Layout**:
  - Customer App: Clean desktop sidebar + top context bar (language, persona switcher, scenario trigger, notifications, theme toggle); mobile compact bottom navigation (`Home`, `Life`, `Smart`, `Assistant`, `More`).
  - Bank Portal: Collapsible enterprise left sidebar + dense operational header with global demo reset & cross-portal switcher.

---

## 4. Database Schema & Domain Entities (`supabase/migrations/001_initial_schema.sql` & `src/types/domain.ts`)

All 23 requested entities implemented with UUIDs, `created_at` / `updated_at`, indexes, and RLS policies:
- `users`, `customer_profiles`, `accounts`, `transactions`, `customer_preferences`
- `financial_features`, `customer_segments`, `consents`, `consent_history`
- `product_catalog`, `recommendations`, `recommendation_reasons`
- `stress_alerts`, `fraud_alerts`, `fraud_cases`
- `assistant_conversations`, `assistant_messages`
- `onboarding_journeys`, `kyc_sessions`, `loan_enquiries`, `support_requests`
- `staff_users`, `audit_logs`, `model_versions`

---

## 5. Deterministic Intelligence Services (`src/services/intelligence/`)

1. **`transaction-intelligence.ts`**:
   - Computes monthly income, income variability (CV), monthly expenditure, category breakdown, monthly savings, savings rate, EMI commitments, EMI-to-income ratio, 30-day vs prior-30-day expense growth, balance trend, recurring patterns, and transaction frequency across 14 categories (`Salary`, `Housing`, `Groceries`, `Transport`, `Utilities`, `Healthcare`, `Education`, `Entertainment`, `Shopping`, `EMI`, `Savings`, `Business income`, `Transfers`, `Other`).
2. **`customer-segmentation.ts`**:
   - Assigns multi-label behavioural segments (`Consistent Saver`, `Growing Spender`, `Irregular Income Earner`, `Goal-Oriented Planner`, `Financially Stretched`, `New Digital User`) purely from financial features & explicit preferences (never protected attributes), with plain-language explanations.
3. **`consent-and-suppression-engine.ts`**:
   - Evaluates granular consent permissions (`transaction_analysis`, `personalised_recommendations`, `financial_wellness`, `assistant_context`, `fraud_analysis`, `communication_preferences`) and enforces hard gates.
4. **`financial-stress-engine.ts`**:
   - Evaluates 6 interpretable signals (income variability, expense growth >= 25–30%, declining savings rate, EMI burden >= 35%, low available balance buffer, recurring pattern disruption).
   - Requires multi-signal corroboration (a single isolated indicator cannot trigger `Elevated`).
   - Outputs `Normal`, `Watch`, or `Elevated` with observed value, baseline, trend, severity contribution, and supportive non-judgmental interventions.
5. **`recommendation-engine.ts`**:
   - Hard eligibility & suitability gates BEFORE scoring (`consent`, `stress suppression of credit/loan products`, `affordability ceiling`, `dismissed cooldown`, `frequency limit`, `no relevant product`).
   - Hybrid scoring formula: $S = 0.30R + 0.25A + 0.20G + 0.15T + 0.10P$ (each normalized 0–100).
   - Reason codes: `RECOMMENDED`, `NOT_SUITABLE`, `SUPPRESSED_STRESS`, `SUPPRESSED_CONSENT`, `SUPPRESSED_AFFORDABILITY`, `SUPPRESSED_FREQUENCY_LIMIT`, `NO_RELEVANT_PRODUCT`.
   - Deliberately returns "No product recommendation at this time..." when appropriate (e.g., Meera Patel's elevated stress / dismissed items / missing consent).
6. **`fraud-detection-engine.ts`**:
   - Statistical anomaly detection using Median Absolute Deviation (MAD) on historical debits, amount deviation ratio, merchant novelty, unusual hour timing (e.g., 00:00–05:00), and short-window frequency deviation.
   - Normalizes to a 0–100 anomaly score with structured feature contributions and statuses (`Monitoring`, `Alerted`, `Customer confirmation pending`, `Under investigation`, `Recognised`, `Closed`).
7. **`explainability-engine.ts`**:
   - Produces dual-audience `ExplanationObject` (customer-friendly plain language + bank technical feature contributions, baseline comparisons, rules applied, and model version `vyaktifin-intel-v1.4.0`).
8. **`conversational-assistant.ts`**:
   - Server-side provider-independent adapter (uses `OPENAI_API_KEY` / `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` if configured via env, otherwise deterministic intent-based multilingual engine in English, Hindi, and Gujarati).
   - Grounded strictly in current customer's calculated features, transactions, product catalog, and FAQ knowledge base.
   - Prompt injection guardrails + strict prohibition of invented balances/rates, OTP/password requests, or transaction execution.

---

## 6. Seeded Personas & Demo Scenarios (`src/data/`)

1. **Riya Sharma (27, Salaried, English)** — *Healthy Savings Scenario*: Regular ₹78,000 salary, ~32% savings rate, long-term wealth goal -> positive insights + Recurring Deposit / Mutual Fund Education recommendation, zero unnecessary loans.
2. **Meera Patel (34, Salaried, English/Hindi)** — *Financial Stress Scenario*: +34% household/healthcare expense spike, savings rate dropped from 22% to 4%, high EMI-to-income (~44%) -> `Elevated` stress signal, supportive budget & EMI guidance, **all lending/credit promotions suppressed**.
3. **Arjun Verma (25, Self-employed Freelancer, English)** — *Irregular Income Scenario*: Variable project receipts (₹28k–₹95k), irregular timing -> `Irregular Income Earner` segment, cautious affordability guardrails, no false distress assumption.
4. **Kavita Desai (42, Small-business Owner, Gujarati)** — *Vernacular Banking Scenario*: Frequent business receipts, Gujarati default UI & assistant, business continuity & savings recommendations.
5. **Aman Khan (30, Salaried, English)** — *Suspicious Transaction Scenario*: Predictable ₹200–₹3,500 transactions + one ₹48,500 electronics merchant transaction at 02:18 AM from a new device/merchant -> 88/100 anomaly alert, "Did you make this payment?" verification workflow, live fraud case creation.

---

## 7. Route Map

- **Public**: `/` (Landing), `/demo` (Demo Access & Scenario Launcher)
- **Customer**: `/customer`, `/customer/financial-life`, `/customer/recommendations`, `/customer/wellness`, `/customer/security`, `/customer/assistant`, `/customer/banking`, `/customer/privacy`, `/customer/settings`
- **Bank Portal**: `/bank`, `/bank/customers`, `/bank/customers/[id]`, `/bank/recommendations`, `/bank/wellness`, `/bank/fraud`, `/bank/journeys`, `/bank/responsible-ai`, `/bank/audit`, `/bank/settings`

---

## 8. Execution Phases

1. **Phase 1 — Bootstrap**: Preserve `readme.md` as `PRODUCT_SPEC.md`, initialize Next.js + TypeScript + Tailwind + Recharts + Lucide + Zod + Vitest.
2. **Phase 2 — Core Types, Seed Data & Repository**: Define domain types, 5 personas × 6 months transactions, product catalog, FAQ KB, i18n dictionaries (`en`, `hi`, `gu`), SQL migration, and `DemoRepository`.
3. **Phase 3 — Intelligence Engines & Tests**: Build all 8 intelligence modules and write comprehensive Vitest unit/integration tests.
4. **Phase 4 — API Layer**: Build validated Next.js Route Handlers with rate limiting, role/customer scoping, consent checks, assistant endpoint, and reset endpoint.
5. **Phase 5 — Design System & Navigation Shells**: Shared UI primitives, Customer mobile-first + sidebar shell, Bank enterprise shell, Demo Scenario bar, light/dark mode.
6. **Phase 6 — Public & Customer Application**: Implement `/` + `/demo` + all 9 `/customer/*` pages with interactive charts, filters, modals, and live state updates.
7. **Phase 7 — Bank Intelligence Portal**: Implement all 10 `/bank/*` routes with live metrics, human review workflows, fraud case management, explainability drawers, Responsible AI & regulatory readiness controls, and audit logs.
8. **Phase 8 — Verification & Docs**: Run Vitest, TypeScript (`tsc --noEmit`), ESLint, `next build`, smoke-test live server routes, and author `README.md`, `ARCHITECTURE.md`, `AI_ML_DOCUMENTATION.md`, `RESPONSIBLE_AI.md`, `DEMO_GUIDE.md`, and `PITCH.md`.
