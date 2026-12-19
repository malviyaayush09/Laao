-- Trips, requests, matches, saved searches.

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  traveller_id uuid references public.profiles(id) on delete set null,
  direction text not null default 'inbound' check (direction in ('inbound', 'outbound')),
  from_country text not null references public.countries(code),
  from_city text not null check (char_length(from_city) between 2 and 80),
  to_city_id text not null references public.cities(id),
  arrival_date date not null,
  departure_date date,
  flight_number text check (flight_number ~ '^[A-Z0-9]{2}\s?\d{1,4}[A-Z]?$'),
  spare_weight_kg numeric(4,1) not null check (spare_weight_kg > 0 and spare_weight_kg <= 50),
  categories text[] not null default '{}',
  max_item_value_paise bigint not null check (max_item_value_paise > 0),
  handover_options text[] not null default '{meetup}' check (handover_options <@ array['airport', 'meetup', 'courier']),
  passenger_class public.passenger_class not null default 'resident_or_indian_origin',
  note text check (char_length(note) <= 500),
  visibility public.visibility not null default 'public',
  status public.trip_status not null default 'open',
  return_of_trip_id uuid references public.trips(id) on delete set null,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (departure_date is null or departure_date <= arrival_date)
);
create index trips_dest_idx on public.trips(to_city_id, arrival_date) where status = 'open';
create index trips_owner_idx on public.trips(traveller_id);
create trigger trips_updated before update on public.trips for each row execute function public.set_updated_at();

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid references public.profiles(id) on delete set null,
  title text not null check (char_length(title) between 3 and 140),
  product_url text check (product_url ~ '^https?://'),
  image_url text,
  category_slug text not null references public.categories(slug),
  quantity int not null default 1 check (quantity between 1 and 10),
  price_minor bigint not null check (price_minor > 0),
  price_currency text not null check (price_currency ~ '^[A-Z]{3}$'),
  price_inr_paise bigint not null check (price_inr_paise > 0),
  fx_rate_date date,
  india_price_paise bigint check (india_price_paise > 0),
  reward_paise bigint not null check (reward_paise > 0),
  from_country text references public.countries(code),
  deliver_city_id text not null references public.cities(id),
  needed_by date,
  est_weight_kg numeric(5,2) not null check (est_weight_kg > 0 and est_weight_kg <= 50),
  accepts_duty boolean not null default false,
  notes text check (char_length(notes) <= 500),
  restricted_level public.restricted_level not null default 'none' check (restricted_level <> 'prohibited'),
  restricted_reason text,
  visibility public.visibility not null default 'public',
  status public.request_status not null default 'open',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index requests_dest_idx on public.requests(deliver_city_id) where status = 'open';
create index requests_owner_idx on public.requests(requester_id);
create trigger requests_updated before update on public.requests for each row execute function public.set_updated_at();

create table public.request_photos (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  storage_path text not null,
  position int not null default 0
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  request_id uuid not null references public.requests(id) on delete cascade,
  score int not null check (score between 0 and 100),
  reasons jsonb not null default '[]',
  computed_at timestamptz not null default now(),
  notified_traveller_at timestamptz,
  notified_requester_at timestamptz,
  is_stale boolean not null default false,
  unique (trip_id, request_id)
);
create index matches_request_idx on public.matches(request_id) where not is_stale;
create index matches_trip_idx on public.matches(trip_id) where not is_stale;

create table public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('trips', 'requests')),
  label text not null check (char_length(label) <= 120),
  filters jsonb not null default '{}',
  alert boolean not null default true,
  last_alerted_at timestamptz,
  created_at timestamptz not null default now()
);
create index saved_searches_user_idx on public.saved_searches(user_id);
