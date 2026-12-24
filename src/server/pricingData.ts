import "server-only";
import { serviceClient } from "@/server/db/clients";
import type { RestrictedRule } from "@/server/customs/restricted";
import type { FeeConfig } from "@/server/pricing/fees";
import type { DutyRate } from "@/server/pricing/landedCost";

export async function loadFees(): Promise<FeeConfig> {
  const { data } = await serviceClient().from("fees_config").select("*").order("effective_from", { ascending: false }).limit(1).maybeSingle();
  return { feePctBp: data?.fee_pct_bp ?? 1000, feeMinPaise: data?.fee_min_paise ?? 9900, appliesInPhase1: data?.applies_in_phase1 ?? false };
}

export async function loadDuty(categorySlug: string): Promise<DutyRate | null> {
  const { data } = await serviceClient().from("duty_rates").select("*").or(`category_slug.eq.${categorySlug},category_slug.is.null`).order("effective_from", { ascending: false });
  const row = (data ?? []).find((r) => r.category_slug === categorySlug) ?? (data ?? [])[0];
  return row ? { rateBp: row.rate_bp, cessBp: row.cess_bp } : null;
}

export async function loadRestrictedRules(): Promise<RestrictedRule[]> {
  const { data } = await serviceClient().from("restricted_items").select("*");
  return (data ?? []).map((r) => ({ id: r.id, pattern: r.pattern, categorySlug: r.category_slug, level: r.level as RestrictedRule["level"], reasonKey: r.reason_key }));
}

export async function residentAllowancePaise(): Promise<number> {
  const { data } = await serviceClient().from("customs_rules").select("value_paise").eq("rule_key", "free_allowance").eq("passenger_class", "resident_or_indian_origin").order("effective_from", { ascending: false }).limit(1).maybeSingle();
  return data?.value_paise ?? 0;
}

/** Accepted rewards on this corridor (origin country → destination metro) for the reward suggestion blend. */
export async function corridorRewards(fromCountry: string | null, deliverCityId: string): Promise<number[]> {
  if (!fromCountry) return [];
  const db = serviceClient();
  const { data } = await db.from("deals").select("agreed_reward_paise, requests!inner(from_country, deliver_city_id)")
    .not("accepted_at", "is", null).eq("requests.from_country", fromCountry).eq("requests.deliver_city_id", deliverCityId).limit(200);
  return (data ?? []).map((d) => d.agreed_reward_paise);
}
