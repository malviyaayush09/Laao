-- Deals, offers, append-only events, handover codes, receipts, ratings, chat.

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete set null,
  request_id uuid references public.requests(id) on delete set null,
  traveller_id uuid references public.profiles(id) on delete set null,
  requester_id uuid references public.profiles(id) on delete set null,
  initiated_by public.deal_side not null,
  latest_offer_by public.deal_side not null,
  status public.deal_status not null default 'OFFERED',
  agreed_reward_paise bigint not null check (agreed_reward_paise > 0),
  item_value_paise bigint not null check (item_value_paise > 0),
  payment_mode text not null default 'pay_on_handover' check (payment_mode in ('pay_on_handover', 'escrow')),
  fee_paise bigint not null default 0,
  purchase_deadline date,
  offer_expires_at timestamptz,
  accepted_at timestamptz,
  purchased_at timestamptz,
  in_transit_at timestamptz,
  landed_at timestamptz,
  delivered_at timestamptz,
  completed_at timestamptz,
  closed_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancel_reason text,
  counter_rounds int not null default 0 check (counter_rounds between 0 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (traveller_id is null or requester_id is null or traveller_id <> requester_id)
);
-- Exactly one open deal per (trip, request).
create unique index deals_one_open_idx on public.deals(trip_id, request_id)
  where status not in ('COMPLETED', 'DECLINED', 'CANCELLED', 'EXPIRED', 'REFUNDED');
create index deals_traveller_idx on public.deals(traveller_id, status);
create index deals_requester_idx on public.deals(requester_id, status);
create trigger deals_updated before update on public.deals for each row execute function public.set_updated_at();

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  round int not null check (round between 1 and 4),
  by_user_id uuid references public.profiles(id) on delete set null,
  by_side public.deal_side not null,
  reward_paise bigint not null check (reward_paise > 0),
  message text check (char_length(message) <= 500),
  created_at timestamptz not null default now(),
  unique (deal_id, round)
);

create table public.deal_events (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  seq int not null,
  from_status public.deal_status,
  to_status public.deal_status not null,
  event text not null,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_kind text not null check (actor_kind in ('traveller', 'requester', 'system', 'admin')),
  payload jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (deal_id, seq)
);
-- Append-only, even for the service role. FK "set null" on account deletion runs at trigger depth > 0 and is allowed.
create trigger deal_events_append_only before update or delete on public.deal_events
  for each row when (pg_trigger_depth() = 0) execute function public.forbid_change();

create table public.handover_codes (
  deal_id uuid primary key references public.deals(id) on delete cascade,
  nonce text not null,
  attempts int not null default 0,
  locked_until timestamptz,
  used_at timestamptz,
  expires_at timestamptz
);
comment on table public.handover_codes is 'Plain code never stored: it is HMAC(HANDOVER_CODE_SECRET, deal_id:nonce).';

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  uploaded_by uuid references public.profiles(id) on delete set null,
  storage_path text not null,
  total_minor bigint check (total_minor > 0),
  currency text check (currency ~ '^[A-Z]{3}$'),
  merchant text,
  purchased_on date,
  created_at timestamptz not null default now()
);

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  rater_id uuid references public.profiles(id) on delete set null,
  ratee_id uuid references public.profiles(id) on delete set null,
  stars int not null check (stars between 1 and 5),
  tags text[] not null default '{}',
  comment text check (char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  revealed_at timestamptz,
  unique (deal_id, rater_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  body text check (char_length(body) <= 2000),
  image_path text,
  quick_reply_key text,
  safety_flags text[] not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (body is not null or image_path is not null)
);
create index messages_deal_idx on public.messages(deal_id, created_at);

-- ---------- Party helpers ----------

create or replace function public.deal_party(d uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.deals
    where id = d and (select auth.uid()) in (traveller_id, requester_id)
  );
$$;

create or replace function public.deal_unlocked(d uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.deals
    where id = d and (select auth.uid()) in (traveller_id, requester_id)
      and status in ('ACCEPTED', 'PURCHASED', 'IN_TRANSIT', 'LANDED', 'DELIVERED', 'COMPLETED', 'DISPUTED')
  );
$$;

-- True when auth.uid() and `other` share a deal in an unlocked state (contact details may be shown).
create or replace function public.contacts_unlocked_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.deals
    where status in ('ACCEPTED', 'PURCHASED', 'IN_TRANSIT', 'LANDED', 'DELIVERED', 'COMPLETED', 'DISPUTED')
      and ((traveller_id = (select auth.uid()) and requester_id = other)
        or (requester_id = (select auth.uid()) and traveller_id = other))
  );
$$;

-- ---------- Transition table (mirrors src/server/deals/machine.ts; a unit test compares them) ----------

create table public.deal_transitions (
  from_status public.deal_status not null,
  event text not null,
  to_status public.deal_status not null,
  primary key (from_status, event)
);

-- BEGIN deal_transitions
insert into public.deal_transitions (from_status, event, to_status) values
  ('OFFERED', 'counter', 'OFFERED'),
  ('OFFERED', 'accept', 'ACCEPTED'),
  ('OFFERED', 'decline', 'DECLINED'),
  ('OFFERED', 'withdraw', 'CANCELLED'),
  ('OFFERED', 'expire', 'EXPIRED'),
  ('ACCEPTED', 'purchase', 'PURCHASED'),
  ('ACCEPTED', 'cancel', 'CANCELLED'),
  ('ACCEPTED', 'auto_cancel', 'CANCELLED'),
  ('PURCHASED', 'depart', 'IN_TRANSIT'),
  ('IN_TRANSIT', 'land', 'LANDED'),
  ('LANDED', 'deliver', 'DELIVERED'),
  ('DELIVERED', 'complete', 'COMPLETED'),
  ('DELIVERED', 'auto_complete', 'COMPLETED'),
  ('ACCEPTED', 'dispute', 'DISPUTED'),
  ('PURCHASED', 'dispute', 'DISPUTED'),
  ('IN_TRANSIT', 'dispute', 'DISPUTED'),
  ('LANDED', 'dispute', 'DISPUTED'),
  ('DELIVERED', 'dispute', 'DISPUTED'),
  ('DISPUTED', 'resolve_release', 'COMPLETED'),
  ('DISPUTED', 'resolve_refund', 'REFUNDED'),
  ('CANCELLED', 'refund', 'REFUNDED');
-- END deal_transitions

/**
 * The only way a deal's status changes. Re-checks the expected current status (optimistic concurrency),
 * validates the transition, applies a whitelisted patch, and appends a deal_events row — in one transaction.
 * Called by server code with the service role after the TypeScript state machine approved the event.
 */
create or replace function public.apply_deal_transition(
  p_deal_id uuid,
  p_expected public.deal_status,
  p_event text,
  p_actor_id uuid,
  p_actor_kind text,
  p_payload jsonb default '{}',
  p_patch jsonb default '{}'
) returns public.deals
language plpgsql security definer set search_path = '' as $$
declare
  v_deal public.deals;
  v_to public.deal_status;
  v_seq int;
begin
  select * into v_deal from public.deals where id = p_deal_id for update;
  if not found then raise exception 'deal not found' using errcode = 'P0002'; end if;
  if v_deal.status <> p_expected then
    raise exception 'deal status changed (expected %, found %)', p_expected, v_deal.status using errcode = '40001';
  end if;

  select to_status into v_to from public.deal_transitions where from_status = v_deal.status and event = p_event;
  if v_to is null then
    raise exception 'transition % from % not allowed', p_event, v_deal.status using errcode = '22023';
  end if;

  update public.deals set
    status = v_to,
    latest_offer_by = coalesce((p_patch ->> 'latest_offer_by')::public.deal_side, latest_offer_by),
    agreed_reward_paise = coalesce((p_patch ->> 'agreed_reward_paise')::bigint, agreed_reward_paise),
    item_value_paise = coalesce((p_patch ->> 'item_value_paise')::bigint, item_value_paise),
    counter_rounds = coalesce((p_patch ->> 'counter_rounds')::int, counter_rounds),
    offer_expires_at = case when p_patch ? 'offer_expires_at' then (p_patch ->> 'offer_expires_at')::timestamptz else offer_expires_at end,
    purchase_deadline = coalesce((p_patch ->> 'purchase_deadline')::date, purchase_deadline),
    cancelled_by = case when v_to = 'CANCELLED' then p_actor_id else cancelled_by end,
    cancel_reason = coalesce(p_patch ->> 'cancel_reason', cancel_reason),
    accepted_at = case when v_to = 'ACCEPTED' then now() else accepted_at end,
    purchased_at = case when v_to = 'PURCHASED' then now() else purchased_at end,
    in_transit_at = case when v_to = 'IN_TRANSIT' then now() else in_transit_at end,
    landed_at = case when v_to = 'LANDED' then now() else landed_at end,
    delivered_at = case when v_to = 'DELIVERED' then now() else delivered_at end,
    completed_at = case when v_to = 'COMPLETED' then now() else completed_at end,
    closed_at = case when v_to in ('DECLINED', 'CANCELLED', 'EXPIRED', 'REFUNDED', 'COMPLETED') then now() else closed_at end
  where id = p_deal_id
  returning * into v_deal;

  select coalesce(max(seq), 0) + 1 into v_seq from public.deal_events where deal_id = p_deal_id;
  insert into public.deal_events (deal_id, seq, from_status, to_status, event, actor_id, actor_kind, payload)
  values (p_deal_id, v_seq, p_expected, v_to, p_event, p_actor_id, p_actor_kind, coalesce(p_payload, '{}'));

  return v_deal;
end $$;

/** Creates a deal in OFFERED with its opening offer and first event. Server-only. */
create or replace function public.create_deal(
  p_trip_id uuid,
  p_request_id uuid,
  p_by_side public.deal_side,
  p_by_user uuid,
  p_reward_paise bigint,
  p_message text,
  p_offer_expires_at timestamptz,
  p_fee_paise bigint default 0
) returns public.deals
language plpgsql security definer set search_path = '' as $$
declare
  v_trip public.trips;
  v_req public.requests;
  v_deal public.deals;
begin
  select * into v_trip from public.trips where id = p_trip_id;
  select * into v_req from public.requests where id = p_request_id;
  if v_trip.id is null or v_req.id is null then raise exception 'trip or request not found' using errcode = 'P0002'; end if;
  if v_trip.status <> 'open' or v_req.status <> 'open' then raise exception 'trip or request not open' using errcode = '22023'; end if;
  if (p_by_side = 'traveller' and v_trip.traveller_id <> p_by_user) or (p_by_side = 'requester' and v_req.requester_id <> p_by_user) then
    raise exception 'not the owner' using errcode = '42501';
  end if;

  insert into public.deals (trip_id, request_id, traveller_id, requester_id, initiated_by, latest_offer_by,
                            agreed_reward_paise, item_value_paise, fee_paise, offer_expires_at)
  values (p_trip_id, p_request_id, v_trip.traveller_id, v_req.requester_id, p_by_side, p_by_side,
          p_reward_paise, v_req.price_inr_paise, p_fee_paise, p_offer_expires_at)
  returning * into v_deal;

  insert into public.offers (deal_id, round, by_user_id, by_side, reward_paise, message)
  values (v_deal.id, 1, p_by_user, p_by_side, p_reward_paise, p_message);

  insert into public.deal_events (deal_id, seq, from_status, to_status, event, actor_id, actor_kind, payload)
  values (v_deal.id, 1, null, 'OFFERED', case when p_by_side = 'traveller' then 'offer' else 'invite' end,
          p_by_user, p_by_side::text, jsonb_build_object('reward_paise', p_reward_paise));
  return v_deal;
end $$;

revoke all on function public.apply_deal_transition(uuid, public.deal_status, text, uuid, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.create_deal(uuid, uuid, public.deal_side, uuid, bigint, text, timestamptz, bigint) from public, anon, authenticated;
grant execute on function public.apply_deal_transition(uuid, public.deal_status, text, uuid, text, jsonb, jsonb) to service_role;
grant execute on function public.create_deal(uuid, uuid, public.deal_side, uuid, bigint, text, timestamptz, bigint) to service_role;
