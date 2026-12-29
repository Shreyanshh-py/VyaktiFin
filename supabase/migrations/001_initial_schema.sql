-- VyaktiFin Initial PostgreSQL / Supabase Migration
-- Follows Supabase & Postgres best practices:
-- - Explicit RLS on all public schema tables
-- - No deprecated auth.role(); uses TO authenticated + ownership predicates
-- - Wraps (select auth.uid()) for optimal RLS evaluation plans
-- - Both USING and WITH CHECK on UPDATE policies
-- - Indexes on all foreign keys and RLS columns
-- - SECURITY DEFINER helper isolated in non-exposed `private` schema with search_path = ''
-- - Appropriate types: uuid, text with CHECK, numeric(14,2), timestamptz

create schema if not exists private;

-- 1. users
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  role text not null check (role in ('customer', 'bank_admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.users enable row level security;

-- 2. staff_users
create table if not exists public.staff_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  display_name text not null,
  department text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.staff_users enable row level security;

-- Helper function for checking active bank staff (isolated in private schema, never uses user_metadata)
create or replace function private.is_bank_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_users s
    where s.user_id = (select auth.uid())
      and s.is_active = true
  );
$$;

revoke execute on function private.is_bank_staff() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_bank_staff() to authenticated;

-- 3. customer_profiles
create table if not exists public.customer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  full_name text not null,
  age integer not null check (age >= 18 and age <= 120),
  occupation text not null,
  employment_type text not null check (employment_type in ('salaried', 'self_employed', 'small_business')),
  city text not null,
  tier text not null check (tier in ('Tier 1', 'Tier 2', 'Tier 3')),
  preferred_locale text not null default 'en' check (preferred_locale in ('en', 'hi', 'gu')),
  scenario_id text not null,
  account_number_masked text not null,
  goals jsonb not null default '[]'::jsonb,
  monthly_emi_commitment numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_customer_profiles_user_id on public.customer_profiles(user_id);
alter table public.customer_profiles enable row level security;

-- 4. accounts
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  account_type text not null check (account_type in ('savings', 'current')),
  account_number_masked text not null,
  balance numeric(14,2) not null default 0,
  currency text not null default 'INR' check (currency = 'INR'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_accounts_customer_id on public.accounts(customer_id);
alter table public.accounts enable row level security;

-- 5. transactions
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  type text not null check (type in ('credit', 'debit')),
  category text not null,
  merchant text not null,
  description text not null,
  occurred_at timestamptz not null,
  is_recurring boolean not null default false,
  is_new_merchant boolean not null default false,
  device_tag text not null default 'known_mobile',
  location_city text,
  created_at timestamptz not null default now()
);
create index if not exists idx_transactions_customer_occurred on public.transactions(customer_id, occurred_at desc);
create index if not exists idx_transactions_account_id on public.transactions(account_id);
alter table public.transactions enable row level security;

-- 6. customer_preferences
create table if not exists public.customer_preferences (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references public.customer_profiles(id) on delete cascade,
  preferred_locale text not null default 'en' check (preferred_locale in ('en', 'hi', 'gu')),
  risk_comfort text not null default 'conservative' check (risk_comfort in ('conservative', 'moderate', 'balanced')),
  interested_categories jsonb not null default '[]'::jsonb,
  excluded_categories jsonb not null default '[]'::jsonb,
  communication_frequency text not null default 'monthly' check (communication_frequency in ('minimal', 'monthly', 'weekly')),
  max_active_recommendations integer not null default 3 check (max_active_recommendations between 1 and 6),
  dark_mode boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.customer_preferences enable row level security;

-- 7. financial_features
create table if not exists public.financial_features (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  window_days integer not null default 30,
  avg_monthly_income numeric(14,2) not null default 0,
  income_variability_cv numeric(8,4) not null default 0,
  avg_monthly_expenses numeric(14,2) not null default 0,
  expense_growth_pct numeric(8,2) not null default 0,
  savings_rate_pct numeric(8,2) not null default 0,
  emi_to_income_ratio_pct numeric(8,2) not null default 0,
  balance_trend_pct numeric(8,2) not null default 0,
  payload jsonb not null default '{}'::jsonb,
  computed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists idx_financial_features_customer_id on public.financial_features(customer_id);
alter table public.financial_features enable row level security;

-- 8. customer_segments
create table if not exists public.customer_segments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  segment_code text not null,
  confidence numeric(5,2) not null check (confidence >= 0 and confidence <= 100),
  reasons jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_customer_segments_customer_id on public.customer_segments(customer_id);
alter table public.customer_segments enable row level security;

-- 9. consents
create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  purpose text not null check (purpose in (
    'transaction_analysis',
    'personalised_recommendations',
    'financial_wellness',
    'assistant_context',
    'fraud_analysis',
    'communication_preferences'
  )),
  status text not null check (status in ('granted', 'withdrawn')),
  granted_at timestamptz,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, purpose)
);
create index if not exists idx_consents_customer_id on public.consents(customer_id);
alter table public.consents enable row level security;

-- 10. consent_history
create table if not exists public.consent_history (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  purpose text not null,
  action text not null,
  actor text not null,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists idx_consent_history_customer_id on public.consent_history(customer_id);
alter table public.consent_history enable row level security;

-- 11. product_catalog
create table if not exists public.product_catalog (
  id text primary key,
  name text not null,
  category text not null,
  short_description text not null,
  illustrative_terms text not null,
  is_credit_or_lending boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.product_catalog enable row level security;

-- 12. recommendations
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  product_id text not null references public.product_catalog(id),
  relevance_score numeric(5,2) not null check (relevance_score >= 0 and relevance_score <= 100),
  reason_code text not null,
  status text not null check (status in ('active', 'saved', 'dismissed', 'explored', 'suppressed')),
  explanation jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_recommendations_customer_id on public.recommendations(customer_id);
create index if not exists idx_recommendations_product_id on public.recommendations(product_id);
alter table public.recommendations enable row level security;

-- 13. recommendation_reasons
create table if not exists public.recommendation_reasons (
  id uuid primary key default gen_random_uuid(),
  recommendation_id uuid not null references public.recommendations(id) on delete cascade,
  reason_code text not null,
  detail text not null,
  contribution numeric(6,2) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_recommendation_reasons_rec_id on public.recommendation_reasons(recommendation_id);
alter table public.recommendation_reasons enable row level security;

-- 14. stress_alerts
create table if not exists public.stress_alerts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  level text not null check (level in ('normal', 'watch', 'elevated')),
  composite_score numeric(5,2) not null check (composite_score >= 0 and composite_score <= 100),
  indicators jsonb not null default '[]'::jsonb,
  review_status text not null default 'new' check (review_status in ('new', 'under_review', 'contacted', 'resolved')),
  reviewer_notes text,
  explanation jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_stress_alerts_customer_id on public.stress_alerts(customer_id);
alter table public.stress_alerts enable row level security;

-- 15. fraud_alerts
create table if not exists public.fraud_alerts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  anomaly_score numeric(5,2) not null check (anomaly_score >= 0 and anomaly_score <= 100),
  severity text not null check (severity in ('low', 'medium', 'high')),
  status text not null check (status in ('monitoring', 'alerted', 'customer_confirmation_pending', 'under_investigation', 'recognised', 'closed')),
  triggered_signals jsonb not null default '[]'::jsonb,
  explanation jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_fraud_alerts_customer_id on public.fraud_alerts(customer_id);
create index if not exists idx_fraud_alerts_transaction_id on public.fraud_alerts(transaction_id);
alter table public.fraud_alerts enable row level security;

-- 16. fraud_cases
create table if not exists public.fraud_cases (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.fraud_alerts(id) on delete cascade,
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  status text not null check (status in ('open', 'reviewed', 'escalated', 'closed_recognised', 'closed_fraud_confirmed')),
  customer_feedback text,
  analyst_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_fraud_cases_alert_id on public.fraud_cases(alert_id);
create index if not exists idx_fraud_cases_customer_id on public.fraud_cases(customer_id);
alter table public.fraud_cases enable row level security;

-- 17. assistant_conversations & 18. assistant_messages
create table if not exists public.assistant_conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  locale text not null default 'en' check (locale in ('en', 'hi', 'gu')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_assistant_conversations_customer_id on public.assistant_conversations(customer_id);
alter table public.assistant_conversations enable row level security;

create table if not exists public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.assistant_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  locale text not null default 'en',
  provider_used text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_assistant_messages_conversation_id on public.assistant_messages(conversation_id);
alter table public.assistant_messages enable row level security;

-- 19. onboarding_journeys, 20. kyc_sessions, 21. loan_enquiries, 22. support_requests
create table if not exists public.onboarding_journeys (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  current_step integer not null default 1,
  total_steps integer not null default 6,
  status text not null check (status in ('not_started', 'in_progress', 'completed', 'abandoned')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_onboarding_customer_id on public.onboarding_journeys(customer_id);
alter table public.onboarding_journeys enable row level security;

create table if not exists public.kyc_sessions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  current_step integer not null default 1,
  status text not null check (status in ('not_started', 'in_progress', 'completed', 'abandoned')),
  verification_method text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_kyc_customer_id on public.kyc_sessions(customer_id);
alter table public.kyc_sessions enable row level security;

create table if not exists public.loan_enquiries (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  product_category text not null,
  requested_amount numeric(14,2),
  tenure_months integer,
  status text not null check (status in ('not_started', 'in_progress', 'completed', 'abandoned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_loan_enquiries_customer_id on public.loan_enquiries(customer_id);
alter table public.loan_enquiries enable row level security;

create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer_profiles(id) on delete cascade,
  topic text not null check (topic in ('fraud', 'wellness', 'loan_enquiry', 'privacy', 'general')),
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_support_requests_customer_id on public.support_requests(customer_id);
alter table public.support_requests enable row level security;

-- 23. audit_logs & 24. model_versions
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  customer_id uuid references public.customer_profiles(id) on delete set null,
  actor text not null,
  action text not null,
  description text not null,
  outcome text not null check (outcome in ('success', 'suppressed', 'flagged', 'denied', 'info')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);
create index if not exists idx_audit_logs_customer_id on public.audit_logs(customer_id);
alter table public.audit_logs enable row level security;

create table if not exists public.model_versions (
  id uuid primary key default gen_random_uuid(),
  component text not null,
  version text not null,
  algorithm text not null,
  status text not null check (status in ('active', 'shadow')),
  safeguards jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.model_versions enable row level security;

-- Explicit RLS policies (no auth.role(); ownership predicate + TO authenticated)
create policy "users_select_own" on public.users
  for select to authenticated
  using ((select auth.uid()) = id or (select private.is_bank_staff()));

create policy "profiles_select_own_or_staff" on public.customer_profiles
  for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_bank_staff()));

create policy "profiles_update_own" on public.customer_profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "consents_select_own_or_staff" on public.consents
  for select to authenticated
  using (
    exists (
      select 1 from public.customer_profiles cp
      where cp.id = customer_id and cp.user_id = (select auth.uid())
    )
    or (select private.is_bank_staff())
  );

create policy "consents_update_own" on public.consents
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

create policy "accounts_select_own_or_staff" on public.accounts
  for select to authenticated
  using (
    exists (
      select 1 from public.customer_profiles cp
      where cp.id = customer_id and cp.user_id = (select auth.uid())
    )
    or (select private.is_bank_staff())
  );

create policy "transactions_select_own_or_staff" on public.transactions
  for select to authenticated
  using (
    exists (
      select 1 from public.customer_profiles cp
      where cp.id = customer_id and cp.user_id = (select auth.uid())
    )
    or (select private.is_bank_staff())
  );

create policy "product_catalog_read_authenticated" on public.product_catalog
  for select to authenticated
  using (true);

create policy "model_versions_read_staff" on public.model_versions
  for select to authenticated
  using ((select private.is_bank_staff()));

create policy "audit_logs_read_staff" on public.audit_logs
  for select to authenticated
  using ((select private.is_bank_staff()));

-- Explicit minimal grants for exposed Data API roles (defense-in-depth alongside RLS)
grant usage on schema public to anon, authenticated;
grant select on public.product_catalog to authenticated;
grant select, update on public.customer_profiles, public.consents to authenticated;
grant select on public.users, public.accounts, public.transactions, public.audit_logs, public.model_versions to authenticated;
