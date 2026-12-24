import "server-only";
import { serviceClient } from "@/server/db/clients";
import { allowanceMeter, type AllowanceMeter } from "@/server/customs/allowance";
import { ALLOWANCE_STATUSES } from "@/server/deals/machine";
import type { Tables } from "@/server/db/types";

/** Allowance meter for a trip (customs_rules for the trip's passenger class, effective on arrival). */
export async function tripAllowance(trip: Tables<"trips">): Promise<{ meter: AllowanceMeter; sourceUrl: string | null }> {
  const db = serviceClient();
  const [{ data: rule }, { data: deals }] = await Promise.all([
    db.from("customs_rules").select("value_paise, source_url").eq("rule_key", "free_allowance").eq("passenger_class", trip.passenger_class)
      .lte("effective_from", trip.arrival_date).order("effective_from", { ascending: false }).limit(1).maybeSingle(),
    db.from("deals").select("item_value_paise, request_id").eq("trip_id", trip.id).in("status", [...ALLOWANCE_STATUSES]),
  ]);
  const reqIds = (deals ?? []).map((d) => d.request_id).filter((x): x is string => Boolean(x));
  const { data: reqs } = reqIds.length ? await db.from("requests").select("id, category_slug, quantity").in("id", reqIds) : { data: [] };
  const byId = new Map((reqs ?? []).map((r) => [r.id, r]));
  const items = (deals ?? []).map((d) => {
    const r = d.request_id ? byId.get(d.request_id) : undefined;
    return { itemValuePaise: d.item_value_paise, categorySlug: r?.category_slug ?? "other", quantity: r?.quantity ?? 1 };
  });
  return { meter: allowanceMeter(rule?.value_paise ?? 0, items), sourceUrl: rule?.source_url ?? null };
}
