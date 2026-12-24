-- Rate limiting for sign-in codes (server only). Stores a hash of the email/phone, never the value.
create table public.auth_code_requests (
  id uuid primary key default gen_random_uuid(),
  target_hash text not null,
  created_at timestamptz not null default now()
);
create index auth_code_requests_idx on public.auth_code_requests(target_hash, created_at desc);
alter table public.auth_code_requests enable row level security;
alter table public.auth_code_requests force row level security;
revoke all on public.auth_code_requests from anon, authenticated;
