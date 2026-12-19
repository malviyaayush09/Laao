-- Laao Phase 1 — base: extensions, enums, shared helpers.
create extension if not exists pgcrypto with schema extensions;

create type public.visibility as enum ('public', 'circles');
create type public.trip_status as enum ('open', 'full', 'closed', 'cancelled');
create type public.request_status as enum ('open', 'matched', 'fulfilled', 'closed', 'cancelled');
create type public.restricted_level as enum ('none', 'restricted', 'prohibited');
create type public.passenger_class as enum ('resident_or_indian_origin', 'foreign_tourist');
create type public.deal_status as enum (
  'OFFERED', 'ACCEPTED', 'PURCHASED', 'IN_TRANSIT', 'LANDED', 'DELIVERED', 'COMPLETED',
  'DECLINED', 'CANCELLED', 'EXPIRED', 'DISPUTED', 'REFUNDED'
);
create type public.deal_side as enum ('traveller', 'requester');

-- updated_at maintenance
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
