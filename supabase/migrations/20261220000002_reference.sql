-- Reference and config tables. Readable by signed-in users; writable by admins (and the service role).
-- Customs, duty and restricted-item rows carry source_url, effective_from and needs_verification.

create table public.countries (
  code text primary key check (code ~ '^[A-Z]{2}$'),
  name text not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  slug text not null unique,
  region text not null default 'other'
);

create table public.cities (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  country_code text not null references public.countries(code),
  name text not null,
  iata text,
  lat numeric(8,5),
  lng numeric(8,5),
  metro_id text references public.cities(id)
);
create index cities_metro_idx on public.cities(metro_id);

create table public.city_aliases (
  id uuid primary key default gen_random_uuid(),
  city_id text not null references public.cities(id) on delete cascade,
  alias text not null unique check (alias = lower(alias)),
  source text not null default 'seed'
);

create table public.categories (
  slug text primary key,
  name_key text not null,
  default_weight_kg numeric(5,2) not null default 0.5,
  carry_risk text not null default 'low' check (carry_risk in ('low', 'fragile', 'high_value')),
  sort int not null default 100
);

create table public.customs_rules (
  id uuid primary key default gen_random_uuid(),
  rule_key text not null,
  passenger_class public.passenger_class,
  value_paise bigint,
  conditions jsonb not null default '{}',
  description text not null,
  source_url text not null,
  effective_from date not null,
  effective_to date,
  needs_verification boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.duty_rates (
  id uuid primary key default gen_random_uuid(),
  category_slug text references public.categories(slug),
  rate_bp int not null check (rate_bp between 0 and 20000),
  cess_bp int not null default 0 check (cess_bp between 0 and 20000),
  description text not null,
  source_url text not null,
  effective_from date not null,
  needs_verification boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.restricted_items (
  id uuid primary key default gen_random_uuid(),
  pattern text not null,
  category_slug text references public.categories(slug),
  level text not null check (level in ('prohibited', 'restricted')),
  reason_key text not null,
  source_url text not null,
  effective_from date not null,
  needs_verification boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.fx_rates (
  date date not null,
  quote text not null check (quote ~ '^[A-Z]{3}$'),
  inr_per_unit numeric(18,8) not null check (inr_per_unit > 0),
  source text not null,
  primary key (date, quote)
);

create table public.fees_config (
  id uuid primary key default gen_random_uuid(),
  effective_from date not null,
  fee_pct_bp int not null check (fee_pct_bp between 0 and 10000),
  fee_min_paise bigint not null check (fee_min_paise >= 0),
  applies_in_phase1 boolean not null default false,
  updated_at timestamptz not null default now()
);

create trigger customs_rules_updated before update on public.customs_rules for each row execute function public.set_updated_at();
create trigger duty_rates_updated before update on public.duty_rates for each row execute function public.set_updated_at();
create trigger restricted_items_updated before update on public.restricted_items for each row execute function public.set_updated_at();
create trigger fees_config_updated before update on public.fees_config for each row execute function public.set_updated_at();
