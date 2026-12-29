-- VyaktiFin Migration 002: Complete RLS policies & grants for all remaining tables
-- Strictly follows .agents/skills/supabase and supabase-postgres-best-practices:
-- - Uses TO authenticated (no deprecated auth.role())
-- - Wraps (select auth.uid()) and (select private.is_bank_staff()) for query-plan caching
-- - Provides matching SELECT policies for all UPDATE targets
-- - Provides both USING and WITH CHECK on every UPDATE policy

-- Helper ownership expression used across customer-scoped tables:
-- exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))

-- staff_users (staff-only visibility)
create policy "staff_users_select_self_or_staff" on public.staff_users
  for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_bank_staff()));

-- customer_preferences
create policy "preferences_select_own_or_staff" on public.customer_preferences
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "preferences_update_own" on public.customer_preferences
  for update to authenticated
  using (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())))
  with check (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

-- financial_features
create policy "features_select_own_or_staff" on public.financial_features
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

-- customer_segments
create policy "segments_select_own_or_staff" on public.customer_segments
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

-- consent_history
create policy "consent_history_select_own_or_staff" on public.consent_history
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "consent_history_insert_own" on public.consent_history
  for insert to authenticated
  with check (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

-- recommendations & recommendation_reasons
create policy "recommendations_select_own_or_staff" on public.recommendations
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "recommendations_update_own" on public.recommendations
  for update to authenticated
  using (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())))
  with check (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

create policy "recommendation_reasons_select_own_or_staff" on public.recommendation_reasons
  for select to authenticated
  using (
    exists (
      select 1 from public.recommendations r
      join public.customer_profiles cp on cp.id = r.customer_id
      where r.id = recommendation_id and cp.user_id = (select auth.uid())
    )
    or (select private.is_bank_staff())
  );

-- stress_alerts
create policy "stress_alerts_select_own_or_staff" on public.stress_alerts
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "stress_alerts_update_staff" on public.stress_alerts
  for update to authenticated
  using ((select private.is_bank_staff()))
  with check ((select private.is_bank_staff()));

-- fraud_alerts & fraud_cases
create policy "fraud_alerts_select_own_or_staff" on public.fraud_alerts
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "fraud_alerts_update_own_or_staff" on public.fraud_alerts
  for update to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  )
  with check (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "fraud_cases_select_own_or_staff" on public.fraud_cases
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "fraud_cases_insert_own_or_staff" on public.fraud_cases
  for insert to authenticated
  with check (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "fraud_cases_update_staff" on public.fraud_cases
  for update to authenticated
  using ((select private.is_bank_staff()))
  with check ((select private.is_bank_staff()));

-- assistant_conversations & assistant_messages
create policy "assistant_conversations_select_own" on public.assistant_conversations
  for select to authenticated
  using (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

create policy "assistant_conversations_insert_own" on public.assistant_conversations
  for insert to authenticated
  with check (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

create policy "assistant_conversations_delete_own" on public.assistant_conversations
  for delete to authenticated
  using (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

create policy "assistant_messages_select_own" on public.assistant_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.assistant_conversations ac
      join public.customer_profiles cp on cp.id = ac.customer_id
      where ac.id = conversation_id and cp.user_id = (select auth.uid())
    )
  );

create policy "assistant_messages_insert_own" on public.assistant_messages
  for insert to authenticated
  with check (
    exists (
      select 1 from public.assistant_conversations ac
      join public.customer_profiles cp on cp.id = ac.customer_id
      where ac.id = conversation_id and cp.user_id = (select auth.uid())
    )
  );

-- onboarding_journeys, kyc_sessions, loan_enquiries, support_requests
create policy "onboarding_select_own_or_staff" on public.onboarding_journeys
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "onboarding_write_own" on public.onboarding_journeys
  for insert to authenticated
  with check (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

create policy "onboarding_update_own" on public.onboarding_journeys
  for update to authenticated
  using (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())))
  with check (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

create policy "kyc_select_own_or_staff" on public.kyc_sessions
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "kyc_write_own" on public.kyc_sessions
  for insert to authenticated
  with check (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

create policy "kyc_update_own" on public.kyc_sessions
  for update to authenticated
  using (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())))
  with check (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

create policy "loan_enquiries_select_own_or_staff" on public.loan_enquiries
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "loan_enquiries_write_own" on public.loan_enquiries
  for insert to authenticated
  with check (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

create policy "loan_enquiries_update_own" on public.loan_enquiries
  for update to authenticated
  using (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())))
  with check (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

create policy "support_requests_select_own_or_staff" on public.support_requests
  for select to authenticated
  using (
    exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid()))
    or (select private.is_bank_staff())
  );

create policy "support_requests_insert_own" on public.support_requests
  for insert to authenticated
  with check (exists (select 1 from public.customer_profiles cp where cp.id = customer_id and cp.user_id = (select auth.uid())));

create policy "support_requests_update_staff" on public.support_requests
  for update to authenticated
  using ((select private.is_bank_staff()))
  with check ((select private.is_bank_staff()));

-- Covering index for customer_preferences FK and common lookup filters
create index if not exists idx_customer_preferences_customer_id on public.customer_preferences(customer_id);
create index if not exists idx_fraud_cases_status on public.fraud_cases(status);
create index if not exists idx_stress_alerts_review_status on public.stress_alerts(review_status);

-- Minimal explicit grants for authenticated role (RLS governs row visibility)
grant select on public.staff_users, public.financial_features, public.customer_segments, public.recommendation_reasons to authenticated;
grant select, update on public.customer_preferences, public.recommendations, public.stress_alerts, public.fraud_alerts to authenticated;
grant select, insert on public.consent_history to authenticated;
grant select, insert, update on public.fraud_cases, public.onboarding_journeys, public.kyc_sessions, public.loan_enquiries, public.support_requests to authenticated;
grant select, insert, delete on public.assistant_conversations to authenticated;
grant select, insert on public.assistant_messages to authenticated;
