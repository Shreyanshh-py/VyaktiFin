-- VyaktiFin Enterprise Platform Migration (004)
-- Forward-only additive migration adding:
-- - Multi-tenancy (tenants, tenant_id columns, tenant_memberships)
-- - DB-backed Staff RBAC (staff_roles, staff_permissions, enriched staff_users)
-- - Server-side revocable/expiring sessions (app_sessions)
-- - Transaction ingestion pipeline (ingestion_batches, canonical tx fields, dedupe index)
-- - Recurring commitments, immutable feature_snapshots & decision_records
-- - Bank-only case management (review_assignments, review_notes)
-- - Transactional outbox & idempotent inbox (event_outbox, event_inbox)
-- - Integration connections registry, customer notifications, sensitive data_access_logs
-- Follows Supabase & Postgres best practices: RLS on every table, TO authenticated,
-- (select auth.uid()), USING + WITH CHECK, FK indexes, private SECURITY DEFINER helpers.

-- 1. tenants
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  is_active boolean not null default true,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tenants enable row level security;

insert into public.tenants (id, slug, name, settings)
values (
  '00000000-0000-4000-8000-000000000001',
  'vyaktifin-demo',
  'VyaktiFin Partner Bank (Simulated)',
  '{"environment":"simulation","currency":"INR","supportedLocales":["en","hi","gu"]}'::jsonb
)
on conflict (id) do nothing;

-- Second isolated tenant strictly for multi-tenant isolation verification
insert into public.tenants (id, slug, name, settings)
values (
  '00000000-0000-4000-8000-000000000002',
  'other-partner-bank',
  'Isolated Partner Tenant (Test)',
  '{"environment":"simulation","currency":"INR"}'::jsonb
)
on conflict (id) do nothing;

-- 2. Staff RBAC tables
create table if not exists public.staff_roles (
  code text primary key,
  name text not null,
  description text not null,
  created_at timestamptz not null default now()
);
alter table public.staff_roles enable row level security;

create table if not exists public.staff_permissions (
  role_code text not null references public.staff_roles(code) on delete cascade,
  permission text not null,
  primary key (role_code, permission)
);
alter table public.staff_permissions enable row level security;

insert into public.staff_roles (code, name, description) values
  ('SUPER_ADMIN', 'Super Administrator', 'Full operational, RBAC, and platform settings access within tenant.'),
  ('RISK_ANALYST', 'Risk & Wellness Analyst', 'Read customers, manage wellness reviews, inspect recommendations and responsible AI.'),
  ('FRAUD_ANALYST', 'Fraud Operations Analyst', 'Read customers and investigate/resolve fraud alerts and cases.'),
  ('COMPLIANCE_AUDITOR', 'Compliance Auditor', 'Read-only access to audit logs, responsible AI metrics, and customer summaries.'),
  ('READ_ONLY_ANALYST', 'Read-Only Analyst', 'View dashboards and customer summaries without modifying cases.')
on conflict (code) do nothing;

insert into public.staff_permissions (role_code, permission) values
  ('SUPER_ADMIN', 'customers:read'),
  ('SUPER_ADMIN', 'recommendations:read'),
  ('SUPER_ADMIN', 'wellness:read'),
  ('SUPER_ADMIN', 'wellness:review'),
  ('SUPER_ADMIN', 'fraud:read'),
  ('SUPER_ADMIN', 'fraud:manage'),
  ('SUPER_ADMIN', 'journeys:read'),
  ('SUPER_ADMIN', 'responsible_ai:read'),
  ('SUPER_ADMIN', 'audit:read'),
  ('SUPER_ADMIN', 'staff:manage'),
  ('SUPER_ADMIN', 'settings:manage'),
  ('SUPER_ADMIN', 'assistant:read_restricted'),
  ('RISK_ANALYST', 'customers:read'),
  ('RISK_ANALYST', 'recommendations:read'),
  ('RISK_ANALYST', 'wellness:read'),
  ('RISK_ANALYST', 'wellness:review'),
  ('RISK_ANALYST', 'journeys:read'),
  ('RISK_ANALYST', 'responsible_ai:read'),
  ('FRAUD_ANALYST', 'customers:read'),
  ('FRAUD_ANALYST', 'fraud:read'),
  ('FRAUD_ANALYST', 'fraud:manage'),
  ('FRAUD_ANALYST', 'audit:read'),
  ('COMPLIANCE_AUDITOR', 'customers:read'),
  ('COMPLIANCE_AUDITOR', 'recommendations:read'),
  ('COMPLIANCE_AUDITOR', 'wellness:read'),
  ('COMPLIANCE_AUDITOR', 'fraud:read'),
  ('COMPLIANCE_AUDITOR', 'journeys:read'),
  ('COMPLIANCE_AUDITOR', 'responsible_ai:read'),
  ('COMPLIANCE_AUDITOR', 'audit:read'),
  ('READ_ONLY_ANALYST', 'customers:read'),
  ('READ_ONLY_ANALYST', 'recommendations:read'),
  ('READ_ONLY_ANALYST', 'wellness:read'),
  ('READ_ONLY_ANALYST', 'fraud:read'),
  ('READ_ONLY_ANALYST', 'journeys:read'),
  ('READ_ONLY_ANALYST', 'responsible_ai:read')
on conflict (role_code, permission) do nothing;

-- Enrich staff_users additively
alter table public.staff_users
  add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id),
  add column if not exists role_code text not null default 'SUPER_ADMIN' references public.staff_roles(code),
  add column if not exists employee_code text,
  add column if not exists email text,
  add column if not exists password_hash text,
  add column if not exists last_login_at timestamptz;

create unique index if not exists idx_staff_users_employee_code
  on public.staff_users(employee_code) where employee_code is not null;
create unique index if not exists idx_staff_users_email
  on public.staff_users(lower(email)) where email is not null;
create index if not exists idx_staff_users_tenant_id on public.staff_users(tenant_id);

-- Backfill existing Demo Bank Analyst row
update public.staff_users
set employee_code = coalesce(employee_code, 'EMP-VF-001'),
    email = coalesce(email, 'analyst@vyaktifin.demo'),
    role_code = coalesce(role_code, 'SUPER_ADMIN'),
    tenant_id = coalesce(tenant_id, '00000000-0000-4000-8000-000000000001')
where user_id = '11111111-1111-4111-8111-111111111199';

-- 3. tenant_memberships
create table if not exists public.tenant_memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  member_type text not null check (member_type in ('customer', 'staff')),
  role_code text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);
create index if not exists idx_tenant_memberships_user_id on public.tenant_memberships(user_id);
alter table public.tenant_memberships enable row level security;

-- Helper for checking staff permissions (private schema, SECURITY DEFINER, never user_metadata)
create or replace function private.has_staff_permission(required_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_users su
    join public.staff_permissions sp on sp.role_code = su.role_code
    where su.user_id = (select auth.uid())
      and su.is_active = true
      and sp.permission = required_permission
  );
$$;

revoke execute on function private.has_staff_permission(text) from public, anon;
grant execute on function private.has_staff_permission(text) to authenticated;

-- 4. Add tenant_id to existing core tables
alter table public.users add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.customer_profiles add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.customer_profiles add column if not exists account_status text not null default 'active' check (account_status in ('active', 'restricted', 'closed'));
alter table public.accounts add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.transactions add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.consents add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.recommendations add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.stress_alerts add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.fraud_alerts add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.fraud_cases add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.audit_logs add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.audit_logs add column if not exists correlation_id text;
alter table public.onboarding_journeys add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.kyc_sessions add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.loan_enquiries add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);
alter table public.support_requests add column if not exists tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id);

create index if not exists idx_customer_profiles_tenant_id on public.customer_profiles(tenant_id);
create index if not exists idx_transactions_tenant_occurred on public.transactions(tenant_id, occurred_at desc);
create index if not exists idx_audit_logs_tenant_created on public.audit_logs(tenant_id, created_at desc);

-- Enrich recommendations lifecycle + versioning + expiration
alter table public.recommendations
  add column if not exists lifecycle_status text not null default 'ELIGIBLE'
    check (lifecycle_status in ('GENERATED', 'ELIGIBLE', 'PRESENTED', 'VIEWED', 'SAVED', 'DISMISSED', 'EXPLORED', 'SUPPRESSED')),
  add column if not exists engine_version text not null default 'vyaktifin-rec-v1.5.0',
  add column if not exists policy_version text not null default 'vyaktifin-policy-v1.0.0',
  add column if not exists expires_at timestamptz;

-- Add dedupe keys to alerts so unchanged conditions never create duplicate alerts
alter table public.stress_alerts
  add column if not exists dedupe_key text,
  add column if not exists assigned_to uuid references public.staff_users(id) on delete set null;
create unique index if not exists idx_stress_alerts_dedupe
  on public.stress_alerts(customer_id, dedupe_key) where dedupe_key is not null;

alter table public.fraud_alerts
  add column if not exists dedupe_key text;
create unique index if not exists idx_fraud_alerts_dedupe
  on public.fraud_alerts(customer_id, dedupe_key) where dedupe_key is not null;

alter table public.fraud_cases
  add column if not exists assigned_to uuid references public.staff_users(id) on delete set null,
  add column if not exists resolution_code text;

-- 5. app_sessions (separate revocable server-side sessions for vf_customer_session & vf_bank_session)
create table if not exists public.app_sessions (
  id uuid primary key default gen_random_uuid(),
  session_type text not null check (session_type in ('customer', 'bank')),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  subject_id uuid not null,
  user_id uuid references public.users(id) on delete cascade,
  role_code text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists idx_app_sessions_subject on public.app_sessions(session_type, subject_id);
create index if not exists idx_app_sessions_expires on public.app_sessions(expires_at);
alter table public.app_sessions enable row level security;

-- 6. ingestion_batches + canonical transaction ingestion columns
create table if not exists public.ingestion_batches (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  source text not null check (source in ('DEMO', 'BANK', 'ACCOUNT_AGGREGATOR')),
  correlation_id text not null,
  received_count integer not null default 0,
  accepted_count integer not null default 0,
  duplicate_count integer not null default 0,
  rejected_count integer not null default 0,
  status text not null default 'COMPLETED' check (status in ('PROCESSING', 'COMPLETED', 'PARTIAL', 'FAILED')),
  error_summary jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists idx_ingestion_batches_tenant on public.ingestion_batches(tenant_id, created_at desc);
alter table public.ingestion_batches enable row level security;

alter table public.transactions
  add column if not exists source_transaction_id text,
  add column if not exists status text not null default 'POSTED' check (status in ('PENDING', 'POSTED', 'REVERSED')),
  add column if not exists source text not null default 'DEMO' check (source in ('DEMO', 'BANK', 'ACCOUNT_AGGREGATOR')),
  add column if not exists is_own_account_transfer boolean not null default false,
  add column if not exists is_refund boolean not null default false,
  add column if not exists idempotency_key text,
  add column if not exists ingestion_batch_id uuid references public.ingestion_batches(id) on delete set null;

create unique index if not exists idx_transactions_source_dedupe
  on public.transactions(tenant_id, source, source_transaction_id) where source_transaction_id is not null;
create unique index if not exists idx_transactions_idempotency
  on public.transactions(tenant_id, idempotency_key) where idempotency_key is not null;

-- 7. recurring_commitments
create table if not exists public.recurring_commitments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id) on delete cascade,
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  merchant text not null,
  category text not null,
  expected_amount numeric(14,2) not null check (expected_amount > 0),
  cadence text not null default 'monthly' check (cadence in ('weekly', 'monthly', 'quarterly', 'annual')),
  next_due_date date not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, merchant, category)
);
create index if not exists idx_recurring_commitments_customer on public.recurring_commitments(customer_id);
alter table public.recurring_commitments enable row level security;

-- 8. feature_snapshots (historical 7d/30d/90d/180d snapshots)
create table if not exists public.feature_snapshots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id) on delete cascade,
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  window_days integer not null check (window_days in (7, 30, 90, 180, 365)),
  avg_monthly_income numeric(14,2) not null default 0,
  income_variability_cv numeric(8,4) not null default 0,
  avg_monthly_expenses numeric(14,2) not null default 0,
  expense_growth_pct numeric(8,2) not null default 0,
  monthly_savings numeric(14,2) not null default 0,
  savings_rate_pct numeric(8,2) not null default 0,
  emi_commitments numeric(14,2) not null default 0,
  emi_to_income_ratio_pct numeric(8,2) not null default 0,
  balance_trend_pct numeric(8,2) not null default 0,
  available_balance_months numeric(8,2) not null default 0,
  payload jsonb not null default '{}'::jsonb,
  computed_at timestamptz not null default now()
);
create index if not exists idx_feature_snapshots_customer_window on public.feature_snapshots(customer_id, window_days, computed_at desc);
alter table public.feature_snapshots enable row level security;

-- 9. decision_records (immutable explainability & governance records)
create table if not exists public.decision_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id) on delete cascade,
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  decision_type text not null check (decision_type in ('recommendation', 'stress', 'fraud', 'segmentation')),
  engine_version text not null,
  policy_version text not null default 'vyaktifin-policy-v1.0.0',
  feature_snapshot_id uuid references public.feature_snapshots(id) on delete set null,
  entity_ref text not null,
  outcome text not null,
  customer_summary text not null,
  technical_summary text not null,
  evidence jsonb not null default '[]'::jsonb,
  rules_applied jsonb not null default '[]'::jsonb,
  score_breakdown jsonb not null default '{}'::jsonb,
  suppression_reasons jsonb not null default '[]'::jsonb,
  correlation_id text,
  created_at timestamptz not null default now()
);
create index if not exists idx_decision_records_customer on public.decision_records(customer_id, decision_type, created_at desc);
alter table public.decision_records enable row level security;

-- 10. Bank-only review_assignments & review_notes (NEVER exposed to customers)
create table if not exists public.review_assignments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id) on delete cascade,
  case_type text not null check (case_type in ('wellness', 'fraud')),
  case_id uuid not null,
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  assigned_staff_id uuid not null references public.staff_users(id) on delete cascade,
  assigned_by uuid references public.staff_users(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'reassigned', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_review_assignments_case on public.review_assignments(case_type, case_id);
alter table public.review_assignments enable row level security;

create table if not exists public.review_notes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id) on delete cascade,
  case_type text not null check (case_type in ('wellness', 'fraud')),
  case_id uuid not null,
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  author_staff_id uuid not null references public.staff_users(id) on delete restrict,
  author_name text not null,
  note text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_review_notes_case on public.review_notes(case_type, case_id, created_at desc);
alter table public.review_notes enable row level security;

-- 11. Transactional Outbox & Idempotent Inbox
create table if not exists public.event_outbox (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id) on delete cascade,
  event_type text not null,
  aggregate_type text not null,
  aggregate_id text not null,
  payload jsonb not null default '{}'::jsonb,
  correlation_id text not null,
  status text not null default 'PENDING' check (status in ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED', 'DEAD_LETTER')),
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  locked_by text,
  last_error text,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_event_outbox_claim on public.event_outbox(status, next_attempt_at) where status in ('PENDING', 'FAILED');
alter table public.event_outbox enable row level security;

create table if not exists public.event_inbox (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.event_outbox(id) on delete cascade,
  consumer_name text not null,
  processed_at timestamptz not null default now(),
  unique (event_id, consumer_name)
);
alter table public.event_inbox enable row level security;

-- 12. Integration connections registry
create table if not exists public.integration_connections (
  id text primary key,
  tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id) on delete cascade,
  name text not null,
  category text not null check (category in ('banking_data', 'account_aggregator', 'kyc', 'llm', 'speech', 'notifications')),
  provider text not null,
  mode text not null check (mode in ('LIVE', 'SIMULATED', 'CONFIGURED', 'NOT_CONFIGURED', 'UNAVAILABLE')),
  description text not null,
  last_checked_at timestamptz not null default now()
);
alter table public.integration_connections enable row level security;

insert into public.integration_connections (id, name, category, provider, mode, description) values
  ('banking_core', 'Core Banking Data Provider', 'banking_data', 'SyntheticLedgerAdapter', 'SIMULATED', 'Reads and writes canonical simulated accounts & transactions in PostgreSQL.'),
  ('account_aggregator', 'Account Aggregator (AA)', 'account_aggregator', 'AAContractAdapter', 'NOT_CONFIGURED', 'Contract ready for FIP/FIU consent-artefact integration; no live AA credentials configured.'),
  ('kyc_provider', 'Identity & e-KYC Provider', 'kyc', 'SimulatedKYCAdapter', 'SIMULATED', 'Validates synthetic ID formats and stores SHA-256 hashes + masked strings only.'),
  ('llm_adapter', 'Conversational LLM Adapter', 'llm', 'DeterministicFallback', 'SIMULATED', 'Uses grounded EN/HI/GU intent engine unless OPENAI/ANTHROPIC/GEMINI key is configured.'),
  ('speech_stt', 'Server Speech-to-Text (STT)', 'speech', 'WebSpeechContract', 'NOT_CONFIGURED', 'Browser Web Speech API runs client-side; server-side STT fallback awaits provider key.'),
  ('notifications', 'Customer Notifications', 'notifications', 'InAppNotificationAdapter', 'SIMULATED', 'Persists in-app notifications in PostgreSQL. SMS/Email/WhatsApp gateways not connected.')
on conflict (id) do nothing;

-- 13. Customer notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id) on delete cascade,
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  category text not null check (category in ('security', 'wellness', 'recommendation', 'journey', 'privacy', 'system')),
  severity text not null default 'info' check (severity in ('info', 'warning', 'critical')),
  title text not null,
  body text not null,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_customer on public.notifications(customer_id, created_at desc);
alter table public.notifications enable row level security;

-- 14. Sensitive data access logs (tracks bank employee reads of Customer 360 / restricted records)
create table if not exists public.data_access_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default '00000000-0000-4000-8000-000000000001' references public.tenants(id) on delete cascade,
  staff_user_id uuid references public.staff_users(id) on delete set null,
  actor_code text not null,
  customer_id uuid references public.customer_profiles(id) on delete set null,
  resource text not null,
  purpose text not null,
  correlation_id text,
  created_at timestamptz not null default now()
);
create index if not exists idx_data_access_logs_created on public.data_access_logs(tenant_id, created_at desc);
alter table public.data_access_logs enable row level security;

-- RLS Policies for new tables (strict TO authenticated, zero auth.role(), explicit grants)
create policy "tenants_select_member" on public.tenants
  for select to authenticated
  using (
    exists (
      select 1 from public.users u
      where u.id = (select auth.uid()) and u.tenant_id = tenants.id
    )
  );

create policy "staff_roles_select_staff" on public.staff_roles
  for select to authenticated
  using ((select private.is_bank_staff()));

create policy "staff_permissions_select_staff" on public.staff_permissions
  for select to authenticated
  using ((select private.is_bank_staff()));

create policy "tenant_memberships_select_own_or_staff" on public.tenant_memberships
  for select to authenticated
  using ((select auth.uid()) = user_id or (select private.has_staff_permission('staff:manage')));

create policy "recurring_commitments_select_own_or_staff" on public.recurring_commitments
  for select to authenticated
  using (
    exists (
      select 1 from public.customer_profiles cp
      where cp.id = customer_id and cp.user_id = (select auth.uid())
    )
    or (select private.has_staff_permission('customers:read'))
  );

create policy "feature_snapshots_select_own_or_staff" on public.feature_snapshots
  for select to authenticated
  using (
    exists (
      select 1 from public.customer_profiles cp
      where cp.id = customer_id and cp.user_id = (select auth.uid())
    )
    or (select private.has_staff_permission('customers:read'))
  );

create policy "decision_records_select_staff_or_own" on public.decision_records
  for select to authenticated
  using (
    exists (
      select 1 from public.customer_profiles cp
      where cp.id = customer_id and cp.user_id = (select auth.uid())
    )
    or (select private.has_staff_permission('customers:read'))
  );

create policy "review_assignments_staff_only" on public.review_assignments
  for select to authenticated
  using ((select private.has_staff_permission('customers:read')));

create policy "review_notes_staff_only" on public.review_notes
  for select to authenticated
  using ((select private.has_staff_permission('customers:read')));

create policy "ingestion_batches_staff_only" on public.ingestion_batches
  for select to authenticated
  using ((select private.has_staff_permission('audit:read')));

create policy "event_outbox_staff_only" on public.event_outbox
  for select to authenticated
  using ((select private.has_staff_permission('settings:manage')));

create policy "event_inbox_staff_only" on public.event_inbox
  for select to authenticated
  using ((select private.has_staff_permission('settings:manage')));

create policy "integration_connections_staff_only" on public.integration_connections
  for select to authenticated
  using ((select private.is_bank_staff()));

create policy "notifications_select_own" on public.notifications
  for select to authenticated
  using (
    exists (
      select 1 from public.customer_profiles cp
      where cp.id = customer_id and cp.user_id = (select auth.uid())
    )
  );

create policy "notifications_update_own" on public.notifications
  for update to authenticated
  using (
    exists (
      select 1 from public.customer_profiles cp
      where cp.id = customer_id and cp.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.customer_profiles cp
      where cp.id = customer_id and cp.user_id = (select auth.uid())
    )
  );

create policy "data_access_logs_auditor_only" on public.data_access_logs
  for select to authenticated
  using ((select private.has_staff_permission('audit:read')));

-- Explicit minimal grants for authenticated role (service_role bypasses RLS on server)
grant select on public.tenants, public.staff_roles, public.staff_permissions,
  public.tenant_memberships, public.recurring_commitments, public.feature_snapshots,
  public.decision_records, public.review_assignments, public.review_notes,
  public.ingestion_batches, public.event_outbox, public.event_inbox,
  public.integration_connections, public.data_access_logs to authenticated;
grant select, update on public.notifications to authenticated;
