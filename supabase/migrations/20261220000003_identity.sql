-- Identity, trust, circles, safety, privacy.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  avatar_path text,
  home_city_id text references public.cities(id),
  locale text not null default 'en' check (locale in ('en', 'hi')),
  bio text check (char_length(bio) <= 280),
  trust_score int not null default 10 check (trust_score between 0 and 100),
  trust_breakdown jsonb not null default '[]',
  deals_completed int not null default 0,
  avg_rating numeric(2,1),
  rating_count int not null default 0,
  response_rate numeric(4,3),
  median_response_minutes int,
  on_time_purchase_rate numeric(4,3),
  onboarded_at timestamptz,
  deleted_at timestamptz,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

-- Contacts live apart from profiles so RLS can hide them as a whole row.
create table public.profile_contacts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  phone_e164 text check (phone_e164 ~ '^\+[1-9]\d{7,14}$'),
  whatsapp_e164 text check (whatsapp_e164 ~ '^\+[1-9]\d{7,14}$'),
  email text,
  updated_at timestamptz not null default now()
);
create trigger profile_contacts_updated before update on public.profile_contacts for each row execute function public.set_updated_at();

create table public.user_roles (
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('admin', 'moderator')),
  primary key (user_id, role)
);

create table public.verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('phone', 'email', 'id', 'flight', 'circle')),
  status text not null check (status in ('pending', 'verified', 'failed', 'revoked')),
  verified_name text,
  provider text not null,
  provider_ref text,
  verified_at timestamptz,
  expires_at timestamptz,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, kind, provider)
);
comment on table public.verifications is 'Never store Aadhaar numbers or ID images: status, verified name, provider ref and timestamp only.';

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  slug text not null unique,
  kind text not null default 'invite' check (kind in ('invite', 'email_domain')),
  email_domain text,
  invite_code text not null unique default encode(extensions.gen_random_bytes(8), 'hex'),
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.circle_members (
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'owner')),
  joined_via text not null default 'invite' check (joined_via in ('invite', 'email', 'admin')),
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index circle_members_user_idx on public.circle_members(user_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks(blocked_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  target_kind text not null check (target_kind in ('user', 'trip', 'request', 'message', 'deal')),
  target_id uuid not null,
  reason text not null check (reason in ('scam', 'harassment', 'prohibited_item', 'fake', 'spam', 'other')),
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  resolved_by uuid references public.profiles(id) on delete set null,
  resolution_note text,
  created_at timestamptz not null default now()
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  purpose text not null check (purpose in ('account', 'marketing', 'whatsapp', 'push', 'email_updates')),
  granted boolean not null,
  policy_version text not null,
  captured_at timestamptz not null default now(),
  user_agent text
);
create index consents_user_idx on public.consents(user_id, purpose, captured_at desc);

create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('export', 'delete', 'correct')),
  status text not null default 'open' check (status in ('open', 'done', 'rejected')),
  requested_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.incident_log (
  id uuid primary key default gen_random_uuid(),
  detected_at timestamptz not null,
  kind text not null,
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  description text not null,
  affected_count int,
  reported_to_board_at timestamptz,
  notified_users_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.audit_admin (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_kind text not null,
  target_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

-- Append-only logs.
create or replace function public.forbid_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end $$;
create trigger consents_append_only before update or delete on public.consents
  for each row when (pg_trigger_depth() = 0) execute function public.forbid_change();
create trigger audit_admin_append_only before update or delete on public.audit_admin
  for each row execute function public.forbid_change();

-- ---------- Helper functions (security definer, empty search_path) ----------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role = 'admin');
$$;

create or replace function public.is_moderator() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('admin', 'moderator'));
$$;

create or replace function public.shares_circle(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.circle_members m1
    join public.circle_members m2 on m1.circle_id = m2.circle_id
    join public.circles c on c.id = m1.circle_id and c.is_active
    where m1.user_id = a and m2.user_id = b
  );
$$;

create or replace function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create or replace function public.can_see_post(owner uuid, vis public.visibility) returns boolean
language sql stable security definer set search_path = '' as $$
  select owner = (select auth.uid())
      or ((vis = 'public' or public.shares_circle(owner, (select auth.uid())))
          and not public.is_blocked(owner, (select auth.uid())));
$$;

create or replace function public.is_circle_member(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.circle_members where circle_id = c and user_id = (select auth.uid()));
$$;

-- ---------- Sign-up sync: profile + contacts + phone/email verification ----------

create or replace function public.handle_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;

  insert into public.profile_contacts (user_id, phone_e164, email)
  values (new.id, case when new.phone is not null and new.phone <> '' then '+' || ltrim(new.phone, '+') end, new.email)
  on conflict (user_id) do update
    set phone_e164 = coalesce(excluded.phone_e164, public.profile_contacts.phone_e164),
        email = coalesce(excluded.email, public.profile_contacts.email);

  if new.phone_confirmed_at is not null then
    insert into public.verifications (user_id, kind, status, provider, verified_at)
    values (new.id, 'phone', 'verified', 'supabase_auth', new.phone_confirmed_at)
    on conflict (user_id, kind, provider) do update set status = 'verified', verified_at = excluded.verified_at;
  end if;
  if new.email_confirmed_at is not null then
    insert into public.verifications (user_id, kind, status, provider, verified_at)
    values (new.id, 'email', 'verified', 'supabase_auth', new.email_confirmed_at)
    on conflict (user_id, kind, provider) do update set status = 'verified', verified_at = excluded.verified_at;
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_auth_user();
create trigger on_auth_user_updated after update of email, phone, email_confirmed_at, phone_confirmed_at on auth.users
  for each row execute function public.handle_auth_user();

-- Public badge view: kind + status only (no names, no provider refs).
create view public.profile_badges with (security_invoker = false) as
  select user_id, kind, status, verified_at from public.verifications where status = 'verified';
revoke all on public.profile_badges from anon;
