# VyaktiFin — Database Design (PostgreSQL / Supabase)

Project: `nocojkirvmuxhufcxryt` (Postgres `17.12.0.012`, `eu-west-1`).

## Migrations
1. `001_initial_schema.sql` — 24 core tables + `private.is_bank_staff()` helper.
2. `002_complete_rls_and_indexes.sql` — Full RLS policies, grants, and FK indexes.
3. `003_kyc_fields.sql` — `pan_masked`, `aadhaar_masked`, `pan_hash`, `aadhaar_hash`, `kyc_status`, `kyc_verified_at`.
4. `004_enterprise_platform.sql` — Multi-tenancy (`tenants`, `tenant_memberships`, `tenant_id`), DB-backed RBAC (`staff_roles`, `staff_permissions`, enriched `staff_users`), revocable `app_sessions`, `ingestion_batches`, canonical transaction fields (`source_transaction_id`, `status`, `source`, `is_own_account_transfer`, `is_refund`, `idempotency_key`), `recurring_commitments`, `feature_snapshots`, `decision_records`, bank-only `review_assignments` & `review_notes`, transactional outbox (`event_outbox`, `event_inbox`), `integration_connections`, `notifications`, and `data_access_logs`.

## Seeded Data (`scripts/seed-supabase.mjs`)
- Default tenant: `00000000-0000-4000-8000-000000000001` (`vyaktifin-demo`), plus isolated test tenant `00000000-0000-4000-8000-000000000002`.
- 4 RBAC staff accounts (`EMP-VF-001` `SUPER_ADMIN`, `EMP-VF-002` `RISK_ANALYST`, `EMP-VF-003` `FRAUD_ANALYST`, `EMP-VF-004` `COMPLIANCE_AUDITOR`) with scrypt hashes.
- 5 synthetic personas (Riya Sharma, Meera Patel, Arjun Verma, Kavita Desai, Aman Khan) + **291 deterministic transactions across 8 months** including own-account transfers, refunds, reversals, EMIs, UPI payments, business receipts, ATM withdrawals, and Aman's suspicious late-night purchase.
- Recurring commitments, consents, preferences, onboarding journeys, KYC sessions, loan enquiries, and audit log.

## Security Rules Applied
- RLS enabled on **100% of `public` tables**.
- Zero `auth.role()` usage — all policies use `TO authenticated` + ownership predicates with `(select auth.uid())`.
- `UPDATE` policies include both `USING` and `WITH CHECK`.
- `SECURITY DEFINER` helpers (`private.is_bank_staff()`, `private.has_staff_permission()`) live in unexposed `private` schema with `search_path = ''`, revoked from `public, anon`.
- Bank-only tables (`review_notes`, `review_assignments`, `event_outbox`, `event_inbox`, `ingestion_batches`, `data_access_logs`) have zero customer access policies.
- `app_sessions` has deny-all RLS (server-only via `service_role`).
