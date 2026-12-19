-- Notifications: in-app inbox, per-event channel preferences, push subscriptions, delivery log.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event text not null,
  title_key text not null,
  body_params jsonb not null default '{}',
  link text,
  read_at timestamptz,
  dedupe_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create table public.notification_prefs (
  user_id uuid not null references public.profiles(id) on delete cascade,
  event text not null,
  channel text not null check (channel in ('inapp', 'push', 'email', 'whatsapp')),
  enabled boolean not null default true,
  digest boolean not null default false,
  primary key (user_id, event, channel)
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  channel text not null,
  status text not null check (status in ('sent', 'skipped', 'failed', 'gone')),
  provider_ref text,
  error text,
  attempted_at timestamptz not null default now()
);

-- Dev/test outbox for mock email/WhatsApp providers. Server-only (no policies).
create table public.dev_outbox (
  id uuid primary key default gen_random_uuid(),
  channel text not null,
  recipient text not null,
  subject text,
  body text not null,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index dev_outbox_recipient_idx on public.dev_outbox(recipient, created_at desc);
