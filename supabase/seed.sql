-- VyaktiFin Idempotent Seed Data for Supabase / PostgreSQL (Fictional Demo Data Only)
-- Run after applying 001_initial_schema.sql and 002_complete_rls_and_indexes.sql

insert into public.users (id, email, role) values
  ('11111111-1111-4111-8111-111111111101', 'riya.sharma@demo.vyaktifin.local', 'customer'),
  ('11111111-1111-4111-8111-111111111102', 'meera.patel@demo.vyaktifin.local', 'customer'),
  ('11111111-1111-4111-8111-111111111103', 'arjun.verma@demo.vyaktifin.local', 'customer'),
  ('11111111-1111-4111-8111-111111111104', 'kavita.desai@demo.vyaktifin.local', 'customer'),
  ('11111111-1111-4111-8111-111111111105', 'aman.khan@demo.vyaktifin.local', 'customer'),
  ('11111111-1111-4111-8111-111111111199', 'analyst@demo.vyaktifin.local', 'bank_admin')
on conflict (id) do nothing;

insert into public.staff_users (user_id, display_name, department, is_active) values
  ('11111111-1111-4111-8111-111111111199', 'Demo Bank Analyst', 'Responsible AI & Risk Ops', true)
on conflict (user_id) do nothing;

insert into public.customer_profiles (id, user_id, full_name, age, occupation, employment_type, city, tier, preferred_locale, scenario_id, account_number_masked, monthly_emi_commitment) values
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Riya Sharma', 27, 'Software Quality Analyst', 'salaried', 'Pune', 'Tier 1', 'en', 'healthy_savings', 'XXXX XXXX 4821', 8000),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111102', 'Meera Patel', 34, 'Operations Coordinator', 'salaried', 'Ahmedabad', 'Tier 2', 'en', 'financial_stress', 'XXXX XXXX 7394', 29500),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111103', 'Arjun Verma', 25, 'Independent Product Designer', 'self_employed', 'Jaipur', 'Tier 2', 'en', 'irregular_income', 'XXXX XXXX 2150', 5500),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111104', 'Kavita Desai', 42, 'Boutique & Textile Shop Owner', 'small_business', 'Surat', 'Tier 2', 'gu', 'vernacular_banking', 'XXXX XXXX 9062', 8500),
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111105', 'Aman Khan', 30, 'Logistics Supervisor', 'salaried', 'Indore', 'Tier 3', 'en', 'suspicious_transaction', 'XXXX XXXX 5518', 0)
on conflict (id) do nothing;

insert into public.accounts (id, customer_id, account_type, account_number_masked, balance) values
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', 'savings', 'XXXX XXXX 4821', 284500),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222202', 'savings', 'XXXX XXXX 7394', 19400),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222203', 'savings', 'XXXX XXXX 2150', 96200),
  ('33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222204', 'current', 'XXXX XXXX 9062', 182400),
  ('33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222205', 'savings', 'XXXX XXXX 5518', 141300)
on conflict (id) do nothing;

insert into public.product_catalog (id, name, category, short_description, illustrative_terms, is_credit_or_lending) values
  ('prod_flexi_rd', 'StepUp Recurring Deposit (Illustrative)', 'recurring_deposit', 'Monthly automated savings plan aligned with regular income.', 'Illustrative tenure: 12-60 months', false),
  ('prod_emergency_fd', 'Suraksha Reserve Fixed Deposit (Illustrative)', 'fixed_deposit', 'Reserve option for emergency savings separate from everyday spending.', 'Illustrative minimum: INR 10,000', false),
  ('prod_mf_edu', 'Mutual Fund Learning & SIP Explorer (Illustrative)', 'mutual_fund_education', 'Guided educational discovery module before investing.', 'Education only', false),
  ('prod_biz_sweep', 'Vyapar Cashflow Companion Account (Illustrative)', 'business_toolkit', 'Separate business receipts from household spending.', 'Illustrative toolkit', false),
  ('prod_term_shield', 'Parivar Protection Education Guide (Illustrative)', 'insurance', 'Neutral checklist explaining health and family protection cover basics.', 'Education only', false),
  ('prod_smart_card', 'Everyday Discipline Credit Card (Illustrative)', 'credit_card', 'Low-limit illustrative credit card concept with spend alerts.', 'Suppressed under elevated stress', true),
  ('prod_personal_loan', 'Planned Goal Personal Loan (Illustrative)', 'personal_loan', 'Illustrative term-credit guide for planned essential milestones.', 'Requires formal lender underwriting', true),
  ('prod_goal_savings', 'Bachat Pocket Savings Booster (Illustrative)', 'savings_account', 'Dedicated goal pockets for rent, festival, and emergency money.', 'Illustrative feature', false)
on conflict (id) do nothing;

insert into public.model_versions (component, version, algorithm, status, safeguards) values
  ('Transaction Intelligence', 'vyaktifin-txn-v1.4.0', 'Deterministic rolling-window feature extraction', 'active', '["Zero LLM involvement in arithmetic","INR precision"]'::jsonb),
  ('Hybrid Recommendation Engine', 'vyaktifin-rec-v1.4.0', 'Hard gates + S = 0.30R + 0.25A + 0.20G + 0.15T + 0.10P', 'active', '["Consent gate","Stress lending suppression","Frequency cap"]'::jsonb),
  ('Financial Stress Early-Warning', 'vyaktifin-stress-v1.3.2', 'Multi-signal interpretable heuristic', 'active', '["Corroboration required","Human review queue"]'::jsonb),
  ('Suraksha Fraud Anomaly Detector', 'vyaktifin-fraud-v1.5.0', 'MAD robust deviation + merchant/timing/device novelty', 'active', '["Customer confirmation first","No autonomous freeze"]'::jsonb),
  ('VyaktiFin Conversational Assistant', 'vyaktifin-chat-v1.2.1', 'Grounded EN/HI/GU engine + optional LLM adapters', 'active', '["Prompt-injection guardrails","Consent enforcement"]'::jsonb);
