# VyaktiFin — Deployment Guide

## Environment Variables (`.env.local` / Vercel Project Settings)
Required for full PostgreSQL persistence:
- `VYAKTIFIN_DATA_PROVIDER=supabase`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only — never prefix with `NEXT_PUBLIC_`)

Strongly recommended for production:
- `VYAKTIFIN_SESSION_SECRET` (random 32+ char secret)
- `VYAKTIFIN_INTERNAL_API_KEY` (random 16+ char secret for `/api/v1/internal/*` and outbox worker)
- `VYAKTIFIN_LLM_PROVIDER` (`fallback`, `openai`, `anthropic`, or `gemini`) + matching API key

## Database Setup
1. Apply migrations `001` through `004` in `supabase/migrations/`.
2. Seed deterministic 8-month synthetic data and RBAC staff users: `npm run seed`.
3. Verify zero errors in Supabase Security Advisor and enable Leaked Password Protection in Auth Settings.

## Demo Bank Employee Credentials (Seeded in `staff_users`)
| Employee ID | Email | Role | Password |
| --- | --- | --- | --- |
| `EMP-VF-001` | `analyst@vyaktifin.demo` | `SUPER_ADMIN` | `VyaktiFin@2026` |
| `EMP-VF-002` | `wellness@vyaktifin.demo` | `RISK_ANALYST` | `Wellness@2026` |
| `EMP-VF-003` | `fraud@vyaktifin.demo` | `FRAUD_ANALYST` | `FraudOps@2026` |
| `EMP-VF-004` | `auditor@vyaktifin.demo` | `COMPLIANCE_AUDITOR` | `AuditOnly@2026` |
