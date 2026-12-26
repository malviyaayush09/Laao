-- Pick up and bring (docs/proposals/pickup-and-bring.md, approved 26 Dec 2026): the item is already bought and is collected abroad.

alter table public.requests
  add column kind text not null default 'buy' check (kind in ('buy', 'pickup')),
  add column pickup_city_id text references public.cities(id),
  add constraint requests_pickup_shape check (
    (kind = 'buy' and pickup_city_id is null)
    or (kind = 'pickup' and pickup_city_id is not null and from_country is not null and visibility = 'circles')
  );

alter table public.trips
  add column from_city_id text references public.cities(id), -- null on older trips and unlisted cities: those never match pickups
  add column accepts_pickups boolean not null default false,
  add constraint trips_pickups_need_city check (not accepts_pickups or from_city_id is not null);

-- Copied from the request when the deal is made, so the deal's own rules never depend on a later join.
alter table public.deals add column kind text not null default 'buy' check (kind in ('buy', 'pickup'));

-- What is in the parcel, exactly.
create table public.request_items (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  position int not null default 0,
  name text not null check (char_length(name) between 2 and 120),
  quantity int not null check (quantity between 1 and 10),
  value_paise bigint not null check (value_paise > 0)
);
create index request_items_request_idx on public.request_items(request_id);

-- One per pickup deal: who hands the item over abroad, and what the traveller confirmed there.
create table public.deal_pickups (
  deal_id uuid primary key references public.deals(id) on delete cascade,
  giver_name text check (char_length(giver_name) between 2 and 60),
  giver_phone_e164 text check (giver_phone_e164 ~ '^\+[1-9]\d{7,14}$'),
  address text check (char_length(address) between 8 and 300),
  code_nonce text not null,
  attempts int not null default 0,
  locked_until timestamptz,
  checklist jsonb,
  photo_paths text[] not null default '{}',
  collected_at timestamptz,
  return_requested_at timestamptz,
  created_at timestamptz not null default now()
);
comment on table public.deal_pickups is 'The giver has no account. Name, phone and address are erased 7 days after the deal ends.';

insert into public.deal_transitions (from_status, event, to_status) values
  ('ACCEPTED', 'collect', 'PURCHASED'),
  ('ACCEPTED', 'refuse_item', 'CANCELLED'),
  ('PURCHASED', 'confirm_return', 'CANCELLED');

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
    -- Refusing an item at the door, or giving it back, is not a cancellation by anyone: it must never count against them.
    cancelled_by = case when v_to = 'CANCELLED' and p_event not in ('refuse_item', 'confirm_return') then p_actor_id else cancelled_by end,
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

  insert into public.deals (kind, trip_id, request_id, traveller_id, requester_id, initiated_by, latest_offer_by,
                            agreed_reward_paise, item_value_paise, fee_paise, offer_expires_at)
  values (v_req.kind, p_trip_id, p_request_id, v_trip.traveller_id, v_req.requester_id, p_by_side, p_by_side,
          p_reward_paise, v_req.price_inr_paise, p_fee_paise, p_offer_expires_at)
  returning * into v_deal;

  insert into public.offers (deal_id, round, by_user_id, by_side, reward_paise, message)
  values (v_deal.id, 1, p_by_user, p_by_side, p_reward_paise, p_message);

  insert into public.deal_events (deal_id, seq, from_status, to_status, event, actor_id, actor_kind, payload)
  values (v_deal.id, 1, null, 'OFFERED', case when p_by_side = 'traveller' then 'offer' else 'invite' end,
          p_by_user, p_by_side::text, jsonb_build_object('reward_paise', p_reward_paise));
  return v_deal;
end $$;

-- Row-level security. All writes go through the server.
alter table public.request_items enable row level security;
alter table public.request_items force row level security;
alter table public.deal_pickups enable row level security;
alter table public.deal_pickups force row level security;
revoke all on public.request_items, public.deal_pickups from anon, authenticated;
grant select on public.request_items to authenticated;
create policy request_items_read on public.request_items for select to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id
                 and (public.can_see_post(r.requester_id, r.visibility) or public.is_admin())));

-- The two people in an accepted deal may read the pickup, but never the code's nonce or its attempt counter.
grant select (deal_id, giver_name, giver_phone_e164, address, checklist, photo_paths, collected_at, return_requested_at, created_at)
  on public.deal_pickups to authenticated;
create policy deal_pickups_read on public.deal_pickups for select to authenticated
  using (public.deal_unlocked(deal_id) or public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('pickup-photos', 'pickup-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
