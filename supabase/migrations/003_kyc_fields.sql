alter table public.customer_profiles
  add column if not exists pan_masked text,
  add column if not exists aadhaar_masked text,
  add column if not exists pan_hash text,
  add column if not exists aadhaar_hash text,
  add column if not exists kyc_status text not null default 'verified' check (kyc_status in ('pending', 'verified', 'review')),
  add column if not exists kyc_verified_at timestamptz;

create unique index if not exists idx_customer_profiles_pan_hash
  on public.customer_profiles(pan_hash) where pan_hash is not null;

create unique index if not exists idx_customer_profiles_aadhaar_hash
  on public.customer_profiles(aadhaar_hash) where aadhaar_hash is not null;
