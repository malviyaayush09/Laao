-- Row Level Security: enabled and forced on every table. Default deny.
-- The service role bypasses RLS and is used only in server code.

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- ---------- Reference / config: read by signed-in users, written by admins ----------
do $$
declare t text;
begin
  foreach t in array array['countries', 'cities', 'city_aliases', 'categories', 'customs_rules', 'duty_rates',
                           'restricted_items', 'fx_rates', 'fees_config'] loop
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_read', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_admin())', t || '_admin_ins', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t || '_admin_upd', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_admin())', t || '_admin_del', t);
  end loop;
end $$;
-- Corridor names and city lists are public (sign-in page, legal pages).
grant select on public.countries, public.cities, public.categories to anon;
create policy countries_anon on public.countries for select to anon using (true);
create policy cities_anon on public.cities for select to anon using (true);
create policy categories_anon on public.categories for select to anon using (true);

-- ---------- profiles ----------
create policy profiles_read on public.profiles for select to authenticated
  using (deleted_at is null or id = (select auth.uid()) or public.is_admin());
revoke insert, update, delete on public.profiles from authenticated;
grant update (display_name, avatar_path, home_city_id, locale, bio) on public.profiles to authenticated;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------- profile_contacts: own, counterparty of an unlocked deal, admin ----------
create policy contacts_read on public.profile_contacts for select to authenticated
  using (user_id = (select auth.uid()) or public.contacts_unlocked_with(user_id) or public.is_admin());
revoke insert, update, delete on public.profile_contacts from authenticated;
grant update (whatsapp_e164) on public.profile_contacts to authenticated;
create policy contacts_update_own on public.profile_contacts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- roles, verifications ----------
create policy user_roles_admin on public.user_roles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy verifications_own on public.verifications for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
revoke insert, update, delete on public.verifications from authenticated;
grant select on public.profile_badges to authenticated;

-- ---------- circles ----------
-- Members see their circles (incl. invite code); others see nothing. Joining goes through a server action.
create policy circles_read on public.circles for select to authenticated
  using (public.is_circle_member(id) or public.is_admin());
create policy circles_admin on public.circles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy circle_members_read on public.circle_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_circle_member(circle_id) or public.is_admin());
create policy circle_members_leave on public.circle_members for delete to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update on public.circle_members from authenticated;

-- ---------- blocks, reports ----------
create policy blocks_own on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy blocks_insert on public.blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy blocks_delete on public.blocks for delete to authenticated using (blocker_id = (select auth.uid()));
create policy reports_read on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_moderator());
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open');
create policy reports_moderate on public.reports for update to authenticated
  using (public.is_moderator()) with check (public.is_moderator());

-- ---------- privacy ----------
create policy consents_read on public.consents for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy consents_insert on public.consents for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy data_requests_read on public.data_requests for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy data_requests_insert on public.data_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'open');
create policy incident_log_admin on public.incident_log for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy audit_admin_read on public.audit_admin for select to authenticated using (public.is_admin());

-- ---------- trips / requests ----------
-- Posting and editing go through server actions (zod + restricted-item check + matching) with the service role.
-- Owners may only change status (cancel/close/reopen) and, for trips, note and visibility directly.
create policy trips_read on public.trips for select to authenticated
  using (public.can_see_post(traveller_id, visibility) or public.is_admin());
revoke insert, update, delete on public.trips from authenticated;
grant update (status, note, visibility) on public.trips to authenticated;
create policy trips_update_own on public.trips for update to authenticated
  using (traveller_id = (select auth.uid()) and status in ('open', 'full'))
  with check (traveller_id = (select auth.uid()));

create policy requests_read on public.requests for select to authenticated
  using (public.can_see_post(requester_id, visibility) or public.is_admin());
revoke insert, update, delete on public.requests from authenticated;
grant update (status) on public.requests to authenticated;
create policy requests_update_own on public.requests for update to authenticated
  using (requester_id = (select auth.uid()) and status = 'open')
  with check (requester_id = (select auth.uid()) and status in ('open', 'closed', 'cancelled'));

create policy request_photos_read on public.request_photos for select to authenticated
  using (exists (select 1 from public.requests r where r.id = request_id
                 and (public.can_see_post(r.requester_id, r.visibility) or public.is_admin())));
revoke insert, update, delete on public.request_photos from authenticated;

create policy matches_read on public.matches for select to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and t.traveller_id = (select auth.uid()))
      or exists (select 1 from public.requests r where r.id = request_id and r.requester_id = (select auth.uid()))
      or public.is_admin());
revoke insert, update, delete on public.matches from authenticated;

create policy saved_searches_own on public.saved_searches for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- deals (all writes via server functions) ----------
create policy deals_read on public.deals for select to authenticated
  using ((select auth.uid()) in (traveller_id, requester_id) or public.is_admin());
create policy offers_read on public.offers for select to authenticated
  using (public.deal_party(deal_id) or public.is_admin());
create policy deal_events_read on public.deal_events for select to authenticated
  using (public.deal_party(deal_id) or public.is_admin());
create policy receipts_read on public.receipts for select to authenticated
  using (public.deal_unlocked(deal_id) or public.is_admin());
create policy ratings_read on public.ratings for select to authenticated
  using (rater_id = (select auth.uid()) or (ratee_id = (select auth.uid()) and revealed_at is not null)
         or (revealed_at is not null and public.deal_party(deal_id)) or public.is_admin());
create policy messages_read on public.messages for select to authenticated
  using (public.deal_unlocked(deal_id) or public.is_moderator());
-- handover_codes, deal_transitions: no policies → nobody but the service role.
create policy deal_transitions_read on public.deal_transitions for select to authenticated using (true);
revoke insert, update, delete on public.deals, public.offers, public.deal_events, public.receipts, public.ratings,
  public.messages, public.handover_codes, public.deal_transitions from authenticated;
revoke select on public.handover_codes from authenticated;

-- ---------- notifications ----------
create policy notifications_own on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_delete_own on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke insert, update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notification_prefs_own on public.notification_prefs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy push_subscriptions_own on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- notification_deliveries, dev_outbox: no policies → server only.
revoke all on public.notification_deliveries, public.dev_outbox from authenticated;

-- Helper functions are callable by signed-in users only.
revoke execute on function public.is_admin(), public.is_moderator(), public.shares_circle(uuid, uuid), public.is_blocked(uuid, uuid),
  public.can_see_post(uuid, public.visibility), public.is_circle_member(uuid), public.deal_party(uuid), public.deal_unlocked(uuid),
  public.contacts_unlocked_with(uuid) from public, anon;
grant execute on function public.is_admin(), public.is_moderator(), public.shares_circle(uuid, uuid), public.is_blocked(uuid, uuid),
  public.can_see_post(uuid, public.visibility), public.is_circle_member(uuid), public.deal_party(uuid), public.deal_unlocked(uuid),
  public.contacts_unlocked_with(uuid) to authenticated, service_role;
