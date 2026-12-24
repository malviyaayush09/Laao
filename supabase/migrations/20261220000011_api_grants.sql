-- Explicit Data API grants. Newer Supabase projects no longer grant table privileges to anon/authenticated/
-- service_role by default, so every privilege the app relies on is spelled out here. RLS policies still decide rows.

-- Server (service role, BYPASSRLS): full DML on every table, now and for future migrations.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges for role postgres in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public grant usage, select on sequences to service_role;

-- Signed-in users: read everything RLS lets them see…
grant select on all tables in schema public to authenticated;
-- …except server-only tables (no policies exist; revoke for clarity).
revoke select on public.handover_codes, public.notification_deliveries, public.dev_outbox, public.auth_code_requests from authenticated;
grant select on public.profile_badges to authenticated;

-- Writes that RLS policies allow (column-limited grants from earlier migrations stay as they are).
grant insert, update, delete on public.user_roles, public.circles, public.incident_log to authenticated;       -- admin-only via policy
grant insert, update, delete on public.countries, public.cities, public.city_aliases, public.categories,
  public.customs_rules, public.duty_rates, public.restricted_items, public.fx_rates, public.fees_config to authenticated; -- admin-only via policy
grant delete on public.circle_members to authenticated;                                                       -- leave a circle
grant insert, delete on public.blocks to authenticated;
grant update on public.reports to authenticated;                                                              -- moderators via policy
grant insert, update, delete on public.saved_searches, public.notification_prefs, public.push_subscriptions to authenticated;
grant delete on public.notifications to authenticated;

-- Anonymous visitors: only the public reference lists (sign-in and legal pages).
grant select on public.countries, public.cities, public.categories to anon;
