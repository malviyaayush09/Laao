-- RLS hardening after the Phase 1 policy review (subagent review, 25 Dec 2026).

-- 1. profile_badges is a definer view: make it strictly read-only and hide soft-deleted profiles.
drop view if exists public.profile_badges;
create view public.profile_badges with (security_invoker = false, security_barrier = true) as
  select v.user_id, v.kind, v.status, v.verified_at
  from public.verifications v join public.profiles p on p.id = v.user_id
  where v.status = 'verified' and p.deleted_at is null;
revoke all on public.profile_badges from public, anon, authenticated;
grant select on public.profile_badges to authenticated;

-- 2. Pairwise relationship probes are internal to can_see_post (which runs as owner); clients don't need them.
revoke execute on function public.shares_circle(uuid, uuid), public.is_blocked(uuid, uuid) from authenticated;

-- 3. Clients may only supply the fields that are theirs to set on log-style inserts.
revoke insert on public.consents, public.reports, public.data_requests from authenticated;
grant insert (user_id, purpose, granted, policy_version, user_agent) on public.consents to authenticated;
grant insert (reporter_id, target_kind, target_id, reason, details) on public.reports to authenticated;
grant insert (user_id, kind) on public.data_requests to authenticated;

-- 5. Matches disappear when the other side's post is no longer visible (block, circles-only).
drop policy if exists matches_read on public.matches;
create policy matches_read on public.matches for select to authenticated using (
  exists (select 1 from public.trips t join public.requests r on r.id = request_id
          where t.id = trip_id and t.traveller_id = (select auth.uid()) and public.can_see_post(r.requester_id, r.visibility))
  or exists (select 1 from public.requests r join public.trips t on t.id = trip_id
          where r.id = request_id and r.requester_id = (select auth.uid()) and public.can_see_post(t.traveller_id, t.visibility))
  or public.is_admin()
);

-- 6. Trip notes are free text shown to strangers: edits go through the server (safety scan), not PostgREST.
revoke update (note) on public.trips from authenticated;

-- 7. Defence in depth: no TRUNCATE/REFERENCES/TRIGGER for client roles on any public table.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', t);
  end loop;
end $$;
