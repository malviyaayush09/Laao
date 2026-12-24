"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { compareDates, diffDays, isIsoDate, todayIst } from "@/lib/dates";
import { convertToPaise, rupeesToPaise, toMinor } from "@/lib/money";
import { actionViewer } from "@/server/auth";
import { checkRestricted } from "@/server/customs/restricted";
import { serviceClient } from "@/server/db/clients";
import { inrPerUnit } from "@/server/fxRates";
import { rematch } from "@/server/matching/service";
import { corridorRewards, loadDuty, loadFees, loadRestrictedRules, residentAllowancePaise } from "@/server/pricingData";
import { type LandedCost, landedCost } from "@/server/pricing/landedCost";
import { flagReward, type RewardFlag, suggestReward } from "@/server/pricing/rewardSuggestion";
import { linkPreview } from "@/server/providers";
import type { ProductPreview } from "@/server/providers/types";
import { type ActionResult, fail, ok, toFailure } from "./result";

const urlSchema = z.string().trim().url().max(2000).refine((u) => /^https?:\/\//i.test(u));

/** Link autofill. Any failure returns null data silently (the form stays manual). */
export async function previewProductLink(input: { url: string }): Promise<ActionResult<ProductPreview | null>> {
  try {
    await actionViewer();
    const parsed = urlSchema.safeParse(input.url);
    if (!parsed.success) return ok(null);
    return ok(await linkPreview().fetch(parsed.data));
  } catch {
    return ok(null);
  }
}

const quoteSchema = z.object({
  title: z.string().trim().max(140).default(""),
  categorySlug: z.string().regex(/^[a-z_]+$/),
  quantity: z.coerce.number().int().min(1).max(10),
  price: z.coerce.number().positive().max(1_00_00_000),
  currency: z.string().regex(/^[A-Z]{3}$/),
  indiaPriceRupees: z.coerce.number().positive().max(1_00_00_000).nullable(),
  rewardRupees: z.coerce.number().int().min(0).max(10_00_000),
  fromCountry: z.string().regex(/^[A-Z]{2}$/).nullable(),
  deliverCityId: z.string().regex(/^[a-z0-9-]+$/),
  neededBy: z.string().refine(isIsoDate).nullable(),
  estWeightKg: z.coerce.number().positive().max(50),
  acceptsDuty: z.boolean(),
  notes: z.string().trim().max(500).default(""),
});

export interface Quote {
  priceInrPaise: number;
  fxRate: number;
  fxDate: string;
  suggestion: { lowPaise: number; highPaise: number };
  rewardFlag: RewardFlag;
  landed: LandedCost;
  restricted: { level: "none" | "restricted" | "prohibited"; reasons: string[] };
}

async function buildQuote(v: z.infer<typeof quoteSchema>): Promise<Quote> {
  const minorEach = toMinor(v.price, v.currency);
  const { rate, date } = await inrPerUnit(v.currency);
  const priceInrPaise = convertToPaise(minorEach * v.quantity, v.currency, rate);
  const daysToDeadline = v.neededBy ? diffDays(todayIst(), v.neededBy) : null;
  const [fees, duty, rules, allowance, corridor] = await Promise.all([
    loadFees(), loadDuty(v.categorySlug), loadRestrictedRules(), residentAllowancePaise(), corridorRewards(v.fromCountry, v.deliverCityId),
  ]);
  const suggestion = suggestReward({ itemPaise: priceInrPaise, weightKg: v.estWeightKg * v.quantity, daysToDeadline, corridorAcceptedRewardsPaise: corridor });
  const rewardPaise = rupeesToPaise(v.rewardRupees);
  const restricted = checkRestricted({ text: `${v.title} ${v.notes}`, categorySlug: v.categorySlug }, rules);
  return {
    priceInrPaise, fxRate: rate, fxDate: date, suggestion,
    rewardFlag: rewardPaise > 0 ? flagReward(rewardPaise, suggestion) : "ok",
    landed: landedCost({
      itemPaise: priceInrPaise, rewardPaise, indiaPricePaise: v.indiaPriceRupees ? rupeesToPaise(v.indiaPriceRupees) : null,
      allowanceLeftPaise: allowance, acceptsDuty: v.acceptsDuty, duty, fees,
    }),
    restricted: { level: restricted.level, reasons: [...new Set(restricted.matches.map((m) => m.reasonKey))] },
  };
}

export async function quoteRequest(input: z.input<typeof quoteSchema>): Promise<ActionResult<Quote>> {
  try {
    await actionViewer();
    return ok(await buildQuote(quoteSchema.parse(input)));
  } catch (e) {
    return toFailure(e);
  }
}

const createSchema = quoteSchema.extend({
  title: z.string().trim().min(3).max(140),
  productUrl: urlSchema.nullable(),
  imageUrl: urlSchema.nullable(),
  rewardRupees: z.coerce.number().int().min(100).max(10_00_000),
  visibility: z.enum(["public", "circles"]),
}).refine((v) => !v.neededBy || compareDates(v.neededBy, todayIst()) >= 0, { path: ["neededBy"], message: "past" });

export async function createRequest(input: z.input<typeof createSchema>): Promise<ActionResult<{ id: string }>> {
  try {
    const viewer = await actionViewer();
    const v = createSchema.parse(input);
    const quote = await buildQuote(v);
    if (quote.restricted.level === "prohibited") return fail("prohibited", { title: quote.restricted.reasons.join(",") });
    const db = serviceClient();
    const [{ data: city }, { data: cat }] = await Promise.all([
      db.from("cities").select("id").eq("id", v.deliverCityId).eq("country_code", "IN").maybeSingle(),
      db.from("categories").select("slug").eq("slug", v.categorySlug).maybeSingle(),
    ]);
    if (!city || !cat) return fail("invalid_input");
    const { data, error } = await db.from("requests").insert({
      requester_id: viewer.id, title: v.title, product_url: v.productUrl, image_url: v.imageUrl, category_slug: v.categorySlug,
      quantity: v.quantity, price_minor: toMinor(v.price, v.currency) * v.quantity, price_currency: v.currency,
      price_inr_paise: quote.priceInrPaise, fx_rate_date: quote.fxDate,
      india_price_paise: v.indiaPriceRupees ? rupeesToPaise(v.indiaPriceRupees) : null, reward_paise: rupeesToPaise(v.rewardRupees),
      from_country: v.fromCountry, deliver_city_id: v.deliverCityId, needed_by: v.neededBy, est_weight_kg: v.estWeightKg,
      accepts_duty: v.acceptsDuty, notes: v.notes || null, restricted_level: quote.restricted.level === "restricted" ? "restricted" : "none",
      restricted_reason: quote.restricted.reasons.join(",") || null, visibility: v.visibility,
    }).select("id").single();
    if (error) throw error;
    await rematch({ requestId: data.id });
    revalidatePath("/[locale]", "layout");
    return ok({ id: data.id });
  } catch (e) {
    return toFailure(e);
  }
}

export async function cancelRequest(input: { requestId: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const { requestId } = z.object({ requestId: z.string().uuid() }).parse(input);
    const db = serviceClient();
    const { data: open } = await db.from("deals").select("id").eq("request_id", requestId).in("status", ["ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED"]).limit(1);
    if (open?.length) return fail("has_active_deals");
    await db.from("requests").update({ status: "cancelled" }).eq("id", requestId).eq("requester_id", viewer.id);
    await db.from("matches").update({ is_stale: true }).eq("request_id", requestId);
    revalidatePath("/[locale]", "layout");
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}
