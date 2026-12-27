import "server-only";
import { diffDays, todayIst } from "@/lib/dates";
import { serviceClient } from "@/server/db/clients";
import type { Tables } from "@/server/db/types";
import type { PartyStats, RequestForMatch, TripForMatch } from "@/server/domain/types";
import { ALLOWANCE_STATUSES } from "@/server/deals/machine";
import { notify } from "@/server/notifications/dispatch";
import { suggestReward } from "@/server/pricing/rewardSuggestion";
import { computeMatches, shouldNotifyMatch } from "./run";

type Db = ReturnType<typeof serviceClient>;

async function metroMap(db: Db): Promise<Map<string, string>> {
  const { data } = await db.from("cities").select("id, metro_id");
  return new Map((data ?? []).map((c) => [c.id, c.metro_id ?? c.id]));
}

async function allowanceFor(db: Db): Promise<Record<string, number>> {
  const { data } = await db.from("customs_rules").select("passenger_class, value_paise, effective_from").eq("rule_key", "free_allowance").order("effective_from", { ascending: false });
  const out: Record<string, number> = {};
  for (const r of data ?? []) if (r.passenger_class && out[r.passenger_class] === undefined && r.value_paise) out[r.passenger_class] = r.value_paise;
  return out;
}

/** Builds the matching view of trips, including value/weight already committed in accepted deals. */
export async function toTripsForMatch(db: Db, trips: Tables<"trips">[], metros: Map<string, string>): Promise<TripForMatch[]> {
  if (trips.length === 0) return [];
  const allowance = await allowanceFor(db);
  const { data: deals } = await db.from("deals").select("trip_id, item_value_paise, status, request_id").in("trip_id", trips.map((t) => t.id)).in("status", [...ALLOWANCE_STATUSES]);
  const reqIds = [...new Set((deals ?? []).map((d) => d.request_id).filter((x): x is string => Boolean(x)))];
  const { data: reqs } = reqIds.length ? await db.from("requests").select("id, est_weight_kg, quantity, category_slug").in("id", reqIds) : { data: [] };
  const reqById = new Map((reqs ?? []).map((r) => [r.id, r]));
  return trips.map((t) => {
    const mine = (deals ?? []).filter((d) => d.trip_id === t.id);
    let laptopUsed = false;
    let committedValue = 0;
    let committedWeight = 0;
    for (const d of mine) {
      const r = d.request_id ? reqById.get(d.request_id) : undefined;
      committedWeight += r ? Number(r.est_weight_kg) * r.quantity : 0;
      if (!laptopUsed && r?.category_slug === "laptop" && r.quantity === 1) { laptopUsed = true; continue; }
      committedValue += d.item_value_paise;
    }
    return {
      id: t.id, travellerId: t.traveller_id ?? "", fromCountry: t.from_country, fromMetroId: t.from_city_id ? (metros.get(t.from_city_id) ?? t.from_city_id) : null, acceptsPickups: t.accepts_pickups,
      departureDate: t.departure_date, toMetroId: metros.get(t.to_city_id) ?? t.to_city_id,
      arrivalDate: t.arrival_date, spareWeightKg: Number(t.spare_weight_kg), committedWeightKg: committedWeight,
      maxItemValuePaise: t.max_item_value_paise, categories: t.categories, allowancePaise: allowance[t.passenger_class] ?? 0,
      committedValuePaise: committedValue, laptopSlotFree: !laptopUsed, handoverOptions: t.handover_options as TripForMatch["handoverOptions"],
      visibility: t.visibility, status: t.status,
    };
  });
}

export function toRequestForMatch(r: Tables<"requests">, metros: Map<string, string>): RequestForMatch {
  return {
    id: r.id, requesterId: r.requester_id ?? "", fromCountry: r.from_country, kind: r.kind as RequestForMatch["kind"],
    pickupMetroId: r.pickup_city_id ? (metros.get(r.pickup_city_id) ?? r.pickup_city_id) : null, deliverMetroId: metros.get(r.deliver_city_id) ?? r.deliver_city_id,
    neededBy: r.needed_by, estWeightKg: Number(r.est_weight_kg), quantity: r.quantity, itemValuePaise: r.price_inr_paise,
    rewardPaise: r.reward_paise, acceptsDuty: r.accepts_duty, restrictedLevel: r.restricted_level, categorySlug: r.category_slug,
    visibility: r.visibility, status: r.status,
  };
}

async function partyStats(db: Db, ids: string[]): Promise<Map<string, PartyStats>> {
  const uniq = [...new Set(ids.filter(Boolean))];
  if (!uniq.length) return new Map();
  const [{ data: profiles }, { data: ids_ }] = await Promise.all([
    db.from("profiles").select("id, trust_score, deals_completed, response_rate").in("id", uniq),
    db.from("verifications").select("user_id").eq("kind", "id").eq("status", "verified").in("user_id", uniq),
  ]);
  const idOk = new Set((ids_ ?? []).map((v) => v.user_id));
  return new Map((profiles ?? []).map((p) => [p.id, { userId: p.id, trustScore: p.trust_score, dealsCompleted: p.deals_completed, responseRate: p.response_rate === null ? null : Number(p.response_rate), idVerified: idOk.has(p.id) }]));
}

async function relations(db: Db, userIds: string[]) {
  const uniq = [...new Set(userIds.filter(Boolean))];
  const [{ data: blocks }, { data: members }] = await Promise.all([
    db.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.in.(${uniq.join(",")}),blocked_id.in.(${uniq.join(",")})`),
    db.from("circle_members").select("circle_id, user_id, circles!inner(is_active)").in("user_id", uniq).eq("circles.is_active", true),
  ]);
  const blocked = new Set((blocks ?? []).map((b) => `${b.blocker_id}|${b.blocked_id}`));
  const circlesOf = new Map<string, Set<string>>();
  for (const m of members ?? []) circlesOf.set(m.user_id, (circlesOf.get(m.user_id) ?? new Set()).add(m.circle_id));
  return {
    isBlocked: (a: string, b: string) => blocked.has(`${a}|${b}`) || blocked.has(`${b}|${a}`),
    sharesCircle: (a: string, b: string) => [...(circlesOf.get(a) ?? [])].some((c) => circlesOf.get(b)?.has(c)),
  };
}

/** Recompute matches for one trip or one request (on create/update) or everything (nightly). */
export async function rematch(scope: { tripId?: string; requestId?: string }, opts: { notify?: boolean } = { notify: true }): Promise<number> {
  const db = serviceClient();
  const today = todayIst();
  const metros = await metroMap(db);

  let tripsQ = db.from("trips").select("*").eq("status", "open").gte("arrival_date", today);
  let reqsQ = db.from("requests").select("*").eq("status", "open");
  if (scope.tripId) {
    const { data: t } = await db.from("trips").select("*").eq("id", scope.tripId).single();
    if (!t) return 0;
    tripsQ = tripsQ.eq("id", scope.tripId);
    const sameMetro = [...metros.entries()].filter(([, m]) => m === metros.get(t.to_city_id)).map(([id]) => id);
    reqsQ = reqsQ.in("deliver_city_id", sameMetro);
  } else if (scope.requestId) {
    const { data: r } = await db.from("requests").select("*").eq("id", scope.requestId).single();
    if (!r) return 0;
    reqsQ = reqsQ.eq("id", scope.requestId);
    const sameMetro = [...metros.entries()].filter(([, m]) => m === metros.get(r.deliver_city_id)).map(([id]) => id);
    tripsQ = tripsQ.in("to_city_id", sameMetro);
  }
  const [{ data: tripRows }, { data: reqRows }] = await Promise.all([tripsQ.limit(500), reqsQ.limit(2000)]);
  const trips = await toTripsForMatch(db, tripRows ?? [], metros);
  const requests = (reqRows ?? []).map((r) => toRequestForMatch(r, metros));
  const users = [...trips.map((t) => t.travellerId), ...requests.map((r) => r.requesterId)];
  const [stats, rel] = await Promise.all([partyStats(db, users), relations(db, users)]);
  const matches = computeMatches(trips, requests, stats, { today, ...rel });

  // Mark previous matches in scope stale, then upsert the current ones.
  const staleQ = db.from("matches").update({ is_stale: true });
  if (scope.tripId) await staleQ.eq("trip_id", scope.tripId);
  else if (scope.requestId) await staleQ.eq("request_id", scope.requestId);
  else await staleQ.neq("id", "00000000-0000-0000-0000-000000000000");
  if (matches.length) {
    await db.from("matches").upsert(
      matches.map((m) => ({ trip_id: m.tripId, request_id: m.requestId, score: m.score, reasons: m.reasons as never, computed_at: new Date().toISOString(), is_stale: false })),
      { onConflict: "trip_id,request_id" },
    );
  }

  if (opts.notify !== false) await notifyNewMatches(db, matches.map((m) => ({ tripId: m.tripId, requestId: m.requestId })), reqRows ?? [], tripRows ?? [], today);
  return matches.length;
}

async function notifyNewMatches(db: Db, pairs: { tripId: string; requestId: string }[], reqRows: Tables<"requests">[], tripRows: Tables<"trips">[], today: string) {
  if (!pairs.length) return;
  const reqById = new Map(reqRows.map((r) => [r.id, r]));
  const tripById = new Map(tripRows.map((t) => [t.id, t]));
  const pending: { id: string; trip_id: string; request_id: string; notified_requester_at: string | null; notified_traveller_at: string | null }[] = [];
  const reqIds = [...new Set(pairs.map((p) => p.requestId))];
  for (let i = 0; i < reqIds.length; i += 200) {
    const { data } = await db.from("matches").select("id, trip_id, request_id, notified_requester_at, notified_traveller_at")
      .in("request_id", reqIds.slice(i, i + 200)).eq("is_stale", false).or("notified_requester_at.is.null,notified_traveller_at.is.null");
    pending.push(...(data ?? []));
  }

  // Build at most one notification per (user, request) and per (user, trip) per IST day, in memory.
  const outbox = new Map<string, Parameters<typeof notify>[0]>();
  const requesterIds: string[] = [];
  const travellerIds: string[] = [];
  for (const m of pending) {
    const req = reqById.get(m.request_id);
    const trip = tripById.get(m.trip_id);
    if (!req || !trip) continue;
    if (!m.notified_requester_at && req.requester_id) {
      const daysToDeadline = req.needed_by ? diffDays(today, req.needed_by) : null;
      const suggestion = suggestReward({ itemPaise: req.price_inr_paise, weightKg: Number(req.est_weight_kg) * req.quantity, daysToDeadline, corridorAcceptedRewardsPaise: [] });
      const key = `match:req:${req.id}:${today}`;
      const already = outbox.has(key);
      if (!already || shouldNotifyMatch({ lastNotifiedDay: today, today, daysToDeadline, rewardPaise: req.reward_paise, suggestedHighPaise: suggestion.highPaise })) {
        outbox.set(key, { userId: req.requester_id, event: "new_match", params: { title: req.title }, link: `/requests/${req.id}`, dedupeKey: key });
      }
      requesterIds.push(m.id);
    }
    if (!m.notified_traveller_at && trip.traveller_id) {
      const key = `match:trip:${trip.id}:${today}`;
      if (!outbox.has(key)) outbox.set(key, { userId: trip.traveller_id, event: "new_match", params: { title: req.title }, link: `/trips/${trip.id}`, dedupeKey: key });
      travellerIds.push(m.id);
    }
  }

  const now = new Date().toISOString();
  for (let i = 0; i < requesterIds.length; i += 200) await db.from("matches").update({ notified_requester_at: now }).in("id", requesterIds.slice(i, i + 200));
  for (let i = 0; i < travellerIds.length; i += 200) await db.from("matches").update({ notified_traveller_at: now }).in("id", travellerIds.slice(i, i + 200));

  const jobs = [...outbox.values()];
  const CONCURRENCY = 8;
  for (let i = 0; i < jobs.length; i += CONCURRENCY) await Promise.all(jobs.slice(i, i + CONCURRENCY).map(notify));
}
