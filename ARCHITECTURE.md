# VyaktiFin — System Architecture

## High-Level Overview

```
Browser (Customer App /customer/* & Bank Portal /bank/*)
   │
   ▼
Next.js 15 App Router (SSR + Client Interactive Components)
   │
   ▼
Validated API Route Handlers (/api/demo/*, /api/customer/[id]/*, /api/bank/*)
   │   ├── Zod Input Validation (src/lib/validation/schemas.ts)
   │   ├── Sliding-Window Rate Limiter (src/lib/security/rate-limit.ts)
   │   └── Access Boundary Helper (assertCustomerAccess)
   │
   ▼
Repository Layer (IVyaktiFinRepository)
   ├── DemoRepository (default, zero-config local persistence)
   └── SupabaseClient / PostgreSQL Migration (optional, RLS-enabled)
   │
   ▼
Modular Intelligence Engine Suite (src/services/intelligence/*)
   ├── transaction-intelligence.ts
   ├── customer-segmentation.ts
   ├── consent-and-suppression-engine.ts
   ├── financial-stress-engine.ts
   ├── recommendation-engine.ts
   ├── fraud-detection-engine.ts
   ├── explainability-engine.ts
   └── conversational-assistant.ts
```

## Database Design & Supabase RLS

`supabase/migrations/001_initial_schema.sql` models all 24 domain entities (`users`, `staff_users`, `customer_profiles`, `accounts`, `transactions`, `customer_preferences`, `financial_features`, `customer_segments`, `consents`, `consent_history`, `product_catalog`, `recommendations`, `recommendation_reasons`, `stress_alerts`, `fraud_alerts`, `fraud_cases`, `assistant_conversations`, `assistant_messages`, `onboarding_journeys`, `kyc_sessions`, `loan_enquiries`, `support_requests`, `audit_logs`, `model_versions`).

Security practices applied:
- Row Level Security enabled on every `public` table.
- Uses `TO authenticated` with ownership predicates `(select auth.uid()) = user_id` rather than deprecated `auth.role()`.
- `UPDATE` policies include both `USING` and `WITH CHECK`.
- Staff lookup helper `private.is_bank_staff()` lives inside a non-exposed `private` schema with `SET search_path = ''` and revoked public execution.
- Indexes on all foreign keys and RLS lookup columns.
- Exact `numeric(14,2)` types for currency and `timestamptz` for timestamps.

## Security Architecture
- No external API keys exposed in client bundles.
- All user chat messages sanitized against HTML/prompt injection before processing.
- Assistant renders plain text safely (no `dangerouslySetInnerHTML`).
- Cross-customer isolation checked via `assertCustomerAccess`.
- Zero real OTP, password, Aadhaar, PAN, or payment handling.
