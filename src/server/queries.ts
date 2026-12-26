import "server-only";
import { todayIst } from "@/lib/dates";
import { userClient } from "@/server/db/clients";
import type { Tables } from "@/server/db/types";
import { settleDeal } from "@/server/deals/service";
import type { MatchReason } from "@/server/matching/score";
import { getReference } from "@/server/reference";
import type { RequestCardData, TripCardData } from "@/components/laao/cards";

export interface Corridor {
  fromCountry: string;
  fromName: string;
  cityId: string;
  cityName: string;
  trips: number;
  requests: number;
}

type Ref = Awaited<ReturnType<typeof getReference>>;

/** Reads go through the user's client, so RLS decides what is visible (circle-only posts, blocks). */
export async function profilesById(ids: (string | null)[]): Promise<Map<string, Pick<Tables<"profiles">, "id" | "display_name" | "trust_score" | "is_sample">>> {
  const uniq = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (!uniq.length) return new Map();
  const db = await userClient();
  const { data } = await db.from("profiles").select("id, display_name, trust_score, is_sample").in("id", uniq);
  return new Map((data ?? []).map((p) => [p.id, p]));
}

export function tripCard(t: Tables<"trips">, ref: Ref, people: Awaited<ReturnType<typeof profilesById>>): TripCardData {
  const p = t.traveller_id ? people.get(t.traveller_id) : undefined;
  return {
    id: t.id, fromCountryName: ref.countries.find((c) => c.code === t.from_country)?.name ?? t.from_country, fromCity: t.from_city,
    toCityName: ref.cityById.get(t.to_city_id)?.name ?? t.to_city_id, arrivalDate: t.arrival_date, spareWeightKg: Number(t.spare_weight_kg),
    maxItemValuePaise: t.max_item_value_paise, travellerName: p?.display_name || "—", trustScore: p?.trust_score ?? 10, isSample: t.is_sample,
  };
}

export function requestCard(r: Tables<"requests">, ref: Ref, people: Awaited<ReturnType<typeof profilesById>>): RequestCardData {
  const p = r.requester_id ? people.get(r.requester_id) : undefined;
  return {
    id: r.id, title: r.title, categorySlug: r.category_slug, pickupCityName: r.pickup_city_id ? ref.cityById.get(r.pickup_city_id)?.name ?? null : null, fromCountryName: r.from_country ? ref.countries.find((c) => c.code === r.from_country)?.name ?? r.from_country : null,
    deliverCityName: ref.cityById.get(r.deliver_city_id)?.name ?? r.deliver_city_id, neededBy: r.needed_by, rewardPaise: r.reward_paise,
    priceInrPaise: r.price_inr_paise, requesterName: p?.display_name || "—", isSample: r.is_sample, status: r.status,
  };
}

export async function corridorStats(ref: Ref): Promise<Corridor[]> {
  const db = await userClient();
  const today = todayIst();
  const [{ data: trips }, { data: reqs }] = await Promise.all([
    db.from("trips").select("from_country, to_city_id").eq("status", "open").gte("arrival_date", today).limit(2000),
    db.from("requests").select("from_country, deliver_city_id").eq("status", "open").limit(4000),
  ]);
  const key = (c: string, city: string) => `${c}|${ref.cityById.get(city)?.metro_id ?? city}`;
  const map = new Map<string, Corridor>();
  const bump = (country: string, cityId: string, field: "trips" | "requests") => {
    const metroId = ref.cityById.get(cityId)?.metro_id ?? cityId;
    const metro = ref.cityById.get(metroId);
    if (!metro) return;
    const k = key(country, cityId);
    const c = map.get(k) ?? { fromCountry: country, fromName: ref.countries.find((x) => x.code === country)?.name ?? country, cityId: metroId, cityName: metro.name, trips: 0, requests: 0 };
    c[field]++;
    map.set(k, c);
  };
  for (const t of trips ?? []) bump(t.from_country, t.to_city_id, "trips");
  for (const r of reqs ?? []) if (r.from_country) bump(r.from_country, r.deliver_city_id, "requests");
  return [...map.values()].sort((a, b) => b.trips + b.requests - (a.trips + a.requests)).slice(0, 12);
}

export interface MatchView {
  matchId: string;
  score: number;
  reasons: MatchReason[];
  trip: Tables<"trips">;
  request: Tables<"requests">;
}

/** Matches where the viewer owns the trip or the request (RLS), best first. */
export async function myMatches(opts: { tripId?: string; requestId?: string; limit?: number } = {}): Promise<MatchView[]> {
  const db = await userClient();
  let q = db.from("matches").select("*").eq("is_stale", false).order("score", { ascending: false }).limit(opts.limit ?? 20);
  if (opts.tripId) q = q.eq("trip_id", opts.tripId);
  if (opts.requestId) q = q.eq("request_id", opts.requestId);
  const { data: matches } = await q;
  if (!matches?.length) return [];
  const [{ data: trips }, { data: reqs }] = await Promise.all([
    db.from("trips").select("*").in("id", matches.map((m) => m.trip_id)),
    db.from("requests").select("*").in("id", matches.map((m) => m.request_id)),
  ]);
  const tById = new Map((trips ?? []).map((t) => [t.id, t]));
  const rById = new Map((reqs ?? []).map((r) => [r.id, r]));
  return matches.flatMap((m) => {
    const trip = tById.get(m.trip_id);
    const request = rById.get(m.request_id);
    if (!trip || !request || trip.status !== "open" || request.status !== "open") return [];
    return [{ matchId: m.id, score: m.score, reasons: m.reasons as unknown as MatchReason[], trip, request }];
  });
}

export const pickupState = (p?: { address: string | null; return_requested_at: string | null } | null) => ({ hasAddress: Boolean(p?.address), returnRequested: Boolean(p?.return_requested_at) });

export interface DealSummary extends Tables<"deals"> { title: string; otherName: string; iRated: boolean; pickup: { hasAddress: boolean; returnRequested: boolean } }

export async function myDeals(userId: string): Promise<DealSummary[]> {
  const db = await userClient();
  const { data } = await db.from("deals").select("*").or(`traveller_id.eq.${userId},requester_id.eq.${userId}`).order("updated_at", { ascending: false }).limit(100);
  if (!data?.length) return [];
  const deals = await Promise.all(data.map((d) => settleDeal(d)));
  const reqIds = deals.map((d) => d.request_id).filter((x): x is string => Boolean(x));
  const delivered = deals.filter((d) => d.status === "DELIVERED").map((d) => d.id);
  const pickupIds = deals.filter((d) => d.kind === "pickup" && ["ACCEPTED", "PURCHASED"].includes(d.status)).map((d) => d.id);
  const [{ data: pickups }, { data: reqs }, people, { data: rated }] = await Promise.all([
    pickupIds.length ? db.from("deal_pickups").select("deal_id, address, return_requested_at").in("deal_id", pickupIds) : Promise.resolve({ data: [] }),
    reqIds.length ? db.from("requests").select("id, title").in("id", reqIds) : Promise.resolve({ data: [] }),
    profilesById(deals.map((d) => (d.traveller_id === userId ? d.requester_id : d.traveller_id))),
    delivered.length ? db.from("ratings").select("deal_id").eq("rater_id", userId).in("deal_id", delivered) : Promise.resolve({ data: [] }),
  ]);
  const titles = new Map((reqs ?? []).map((r) => [r.id, r.title]));
  const ratedIds = new Set((rated ?? []).map((r) => r.deal_id));
  return deals.map((d) => {
    const other = d.traveller_id === userId ? d.requester_id : d.traveller_id;
    return { ...d, title: (d.request_id && titles.get(d.request_id)) || "—", otherName: (other && people.get(other)?.display_name) || "—", iRated: ratedIds.has(d.id), pickup: pickupState(pickups?.find((p) => p.deal_id === d.id)) };
  });
}

export async function unreadCount(userId: string): Promise<number> {
  const db = await userClient();
  const { count } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null);
  return count ?? 0;
}
