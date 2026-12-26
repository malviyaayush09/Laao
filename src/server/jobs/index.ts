import "server-only";
import { addDays, todayIst } from "@/lib/dates";
import { serviceClient } from "@/server/db/clients";
import { dealTitle, settleDeal } from "@/server/deals/service";
import { inrPerUnit } from "@/server/fxRates";
import { rematch } from "@/server/matching/service";
import { notify } from "@/server/notifications/dispatch";

/** expire-offers + auto-cancel + auto-complete: sweep deals whose time has passed (also applied lazily on read). */
export async function sweepDeals(): Promise<number> {
  const db = serviceClient();
  const now = new Date();
  const today = todayIst(now);
  const [offered, accepted, delivered] = await Promise.all([
    db.from("deals").select("*").eq("status", "OFFERED").lte("offer_expires_at", now.toISOString()).limit(500),
    db.from("deals").select("*").eq("status", "ACCEPTED").lt("purchase_deadline", today).limit(500),
    db.from("deals").select("*").eq("status", "DELIVERED").lte("delivered_at", new Date(now.getTime() - 7 * 86_400_000).toISOString()).limit(500),
  ]);
  let n = 0;
  for (const d of [...(offered.data ?? []), ...(accepted.data ?? []), ...(delivered.data ?? [])]) {
    const after = await settleDeal(d, now);
    if (after.status !== d.status) n++;
  }
  return n;
}

/** The giver never signed up: forget their name, phone and address 7 days after the deal ends. */
export async function erasePickupDetails(): Promise<number> {
  const db = serviceClient();
  const cutoff = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { data } = await db.from("deal_pickups").select("deal_id, deals!inner(closed_at)").not("address", "is", null).lte("deals.closed_at", cutoff).limit(500);
  const ids = (data ?? []).map((p) => p.deal_id);
  if (ids.length) await db.from("deal_pickups").update({ giver_name: null, giver_phone_e164: null, address: null }).in("deal_id", ids);
  return ids.length;
}

/** Purchase reminders 48 h and 24 h before the deadline. */
export async function purchaseReminders(): Promise<number> {
  const db = serviceClient();
  const today = todayIst();
  const { data } = await db.from("deals").select("*").eq("status", "ACCEPTED").in("purchase_deadline", [addDays(today, 1), addDays(today, 2)]);
  for (const d of data ?? []) {
    if (!d.traveller_id || !d.purchase_deadline) continue;
    await notify({ userId: d.traveller_id, event: "purchase_reminder", params: { title: await dealTitle(d), date: d.purchase_deadline }, link: `/deals/${d.id}`, dedupeKey: `remind:${d.id}:${today}` });
  }
  return data?.length ?? 0;
}

export async function nightlyRematch(): Promise<number> {
  return rematch({}, { notify: true });
}

/** Saved-search alerts: new trips/requests since the last alert that fit the filters. */
export async function savedSearchAlerts(): Promise<number> {
  const db = serviceClient();
  const { data: searches } = await db.from("saved_searches").select("*").eq("alert", true).limit(1000);
  let sent = 0;
  for (const s of searches ?? []) {
    const f = s.filters as { from?: string; to?: string; dateFrom?: string; dateTo?: string; category?: string; minReward?: number };
    const since = s.last_alerted_at ?? s.created_at;
    let count = 0;
    if (s.kind === "trips") {
      let q = db.from("trips").select("id", { count: "exact", head: true }).eq("status", "open").gt("created_at", since).neq("traveller_id", s.user_id);
      if (f.from) q = q.eq("from_country", f.from);
      if (f.to) q = q.eq("to_city_id", f.to);
      if (f.dateFrom) q = q.gte("arrival_date", f.dateFrom);
      if (f.dateTo) q = q.lte("arrival_date", f.dateTo);
      count = (await q).count ?? 0;
    } else {
      let q = db.from("requests").select("id", { count: "exact", head: true }).eq("status", "open").gt("created_at", since).neq("requester_id", s.user_id);
      if (f.from) q = q.eq("from_country", f.from);
      if (f.to) q = q.eq("deliver_city_id", f.to);
      if (f.category) q = q.eq("category_slug", f.category);
      if (f.minReward) q = q.gte("reward_paise", f.minReward * 100);
      count = (await q).count ?? 0;
    }
    if (count > 0) {
      await notify({ userId: s.user_id, event: "saved_search_hit", params: { label: s.label }, link: `/explore?tab=${s.kind}`, dedupeKey: `search:${s.id}:${todayIst()}` });
      sent++;
    }
    await db.from("saved_searches").update({ last_alerted_at: new Date().toISOString() }).eq("id", s.id);
  }
  return sent;
}

export async function fxRefresh(): Promise<number> {
  await inrPerUnit("USD");
  return 1;
}

export const JOBS: Record<string, () => Promise<number>> = {
  "sweep-deals": sweepDeals,
  "purchase-reminders": purchaseReminders,
  rematch: nightlyRematch,
  "erase-pickup-details": erasePickupDetails,
  "saved-searches": savedSearchAlerts,
  "fx-refresh": fxRefresh,
};
