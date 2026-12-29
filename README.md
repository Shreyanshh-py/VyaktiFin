# VyaktiFin — Your money. Understood.

> AI-powered hyper-personalized banking for Bharat with transparent explanations, financial wellness alerts, Suraksha fraud detection, vernacular conversational banking (English, Hindi, Gujarati), granular DPDP-aligned consent controls, and a Bank Intelligence Portal.

> **Disclaimer:** Demonstration environment using **fictional customer data only**. VyaktiFin is NOT a licensed bank, Account Aggregator, RBI-certified entity, or DPDP-certified product. Original specification is preserved in [PRODUCT_SPEC.md](./PRODUCT_SPEC.md).

## Key Features

### Customer Application (`/customer`)
- **Dashboard**: Calculated balance, monthly income/expenses/savings, savings rate, upcoming EMIs, activity area chart, wellness badge, security alerts, and top recommendation (or deliberate "no recommendation").
- **My Financial Life**: 7d/30d/90d/6m filters, Income vs Expense comparison, interactive Spending Distribution pie chart, savings trajectory, goals, recurring EMIs, and transaction timeline.
- **Smart Recommendations**: Hybrid relevance scoring (`S = 0.30R + 0.25A + 0.20G + 0.15T + 0.10P`), "Why am I seeing this?" explainability modal, Explore/Save/Dismiss actions, Suppressed tab, and responsible "No recommendation" state.
- **Financial Wellness**: Multi-signal supportive early-warning system (`Normal` / `Watch` / `Elevated`), baseline comparisons, supportive next steps, and Support Check-in modal.
- **Suraksha — Fraud Protection**: Statistical MAD anomaly detection with customer verification (`Yes, this was me` / `I don't recognise this` / `Contact support`), one-click suspicious transaction simulator, and case history.
- **VyaktiFin Assistant**: Multilingual conversational assistant (English, हिन्दी, ગુજરાતી) grounded in the active customer's live profile, prompt chips, consent enforcement, prompt-injection guardrails, and zero external API dependency fallback.
- **Easy Banking**: Step-by-step simulated Onboarding (6 steps), Simulated KYC (4 steps — zero real Aadhaar/PAN/OTP), and Illustrative Loan Enquiry (5 steps).
- **Privacy & Consent**: 6 granular, revocable purpose toggles wired directly into the intelligence engines, consent history, data-sharing transparency, and simulated access/correction/deletion requests.
- **Profile & Settings**: Language switching, Light/Dark mode, communication frequency, recommendation cap, and full demo reset.

### Bank Intelligence Portal (`/bank`)
- **Overview**: Live metrics computed from seeded demo data with Recharts analytics and recent audit activity.
- **Customer 360**: Directory and deep individual views (`/bank/customers/[id]`).
- **Recommendation Studio**: Active and suppressed recommendations with technical formula breakdowns and reason codes.
- **Financial Stress Intelligence**: Working human review workflow (`new` → `under_review` → `contacted` → `resolved`).
- **Fraud Intelligence**: Alert table and case management workflow (`reviewed`, `escalated`, `closed_recognised`, `closed_fraud_confirmed`).
- **Journey Analytics**: Measured funnel status, abandonment, and locale usage telemetry.
- **Responsible AI**: Suppression counts, human review rate, active model versions & safeguards, and Indian regulatory readiness matrix.
- **Audit Logs**: Filterable event trail (no secrets logged).

## Technology Stack
- **Frontend**: Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS, Lucide Icons, Recharts, Framer Motion.
- **Backend & Validation**: Next.js Route Handlers, Zod validation, sliding-window rate limiter.
- **Persistence**: `IVyaktiFinRepository` abstraction with zero-config `DemoRepository` (`/tmp/vyaktifin-demo-store-v1.json`) and optional Supabase/PostgreSQL schema (`supabase/migrations/001_initial_schema.sql`) with RLS policies.
- **AI / ML**: Modular pure TypeScript intelligence engines + provider-independent LLM adapter (`OPENAI_API_KEY` optional; deterministic EN/HI/GU fallback by default).
- **Tests**: Vitest (`npm test`).

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Environment Variables (All Optional for Demo Mode)
Copy `.env.example` to `.env.local` if integrating Supabase or an LLM provider:
- `VYAKTIFIN_DATA_PROVIDER=demo` (`demo` | `supabase`)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `VYAKTIFIN_LLM_PROVIDER=fallback` (`fallback` | `openai`)
- `OPENAI_API_KEY`
- `VYAKTIFIN_LLM_MODEL`

## Demo Access & Scenarios (`/demo`)
No credentials required. Pick any of the 5 seeded personas:
1. **Riya Sharma** — *Healthy Savings Scenario* (English)
2. **Meera Patel** — *Financial Stress Scenario* (Lending promotions suppressed)
3. **Arjun Verma** — *Irregular Income Scenario* (Variable freelance cash flow)
4. **Kavita Desai** — *Vernacular Banking Scenario* (Gujarati UI & assistant)
5. **Aman Khan** — *Suspicious Transaction Scenario* (₹48,500 late-night anomaly alert)

## Commands
- `npm run dev` — Start development server
- `npm test` — Run Vitest unit/integration suite
- `npm run typecheck` — TypeScript strict check
- `npm run lint` — ESLint check
- `npm run build` — Production build
