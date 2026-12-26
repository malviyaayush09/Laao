"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { compareDates, isIsoDate, todayIst } from "@/lib/dates";
import { rupeesToPaise } from "@/lib/money";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { ActionError, actionViewer } from "@/server/auth";
import { checkRestricted } from "@/server/customs/restricted";
import { serviceClient } from "@/server/db/clients";
import { checkHandoverCode, handoverCode } from "@/server/deals/handover";
import { applyDealEvent, dealTitle, loadDeal, sideOf } from "@/server/deals/service";
import { serverEnv } from "@/server/env";
import { rematch } from "@/server/matching/service";
import { notify } from "@/server/notifications/dispatch";
import { collectProblem, PICKUP_CHECKS, PICKUP_MAX_ITEMS, PICKUP_MAX_PHOTOS, pickupProblem, REFUSE_REASONS, totalValue } from "@/server/pickup/rules";
import { loadRestrictedRules } from "@/server/pricingData";
import { type ActionResult, fail, ok, toFailure } from "./result";

const uuid = z.string().uuid();
const slug = z.string().regex(/^[a-z0-9_-]+$/);

function requireEnabled(): void {
  if (serverEnv().PICKUPS_ENABLED !== "true") throw new ActionError("not_allowed");
}

/** The pickup code is the handover code's twin, with its own nonce and purpose so one can never stand in for the other. */
const pickupKey = (dealId: string) => `pickup:${dealId}`;

const requestSchema = z.object({
  title: z.string().trim().min(3).max(140),
  categorySlug: slug,
  items: z.array(z.object({ name: z.string().trim().min(2).max(120), quantity: z.coerce.number().int().min(1).max(10), valueRupees: z.coerce.number().int().min(1).max(10_00_000) })).min(1).max(PICKUP_MAX_ITEMS),
  pickupCityId: slug,
  deliverCityId: slug,
  neededBy: z.string().refine(isIsoDate).nullable(),
  estWeightKg: z.coerce.number().positive().max(50),
  rewardRupees: z.coerce.number().int().min(100).max(10_00_000),
  acceptsDuty: z.boolean(),
  notes: z.string().trim().max(500).default(""),
}).refine((v) => !v.neededBy || compareDates(v.neededBy, todayIst()) >= 0, { path: ["neededBy"], message: "past" });

/** Posts a request to collect something already bought. Always circle-only. */
export async function createPickupRequest(input: z.input<typeof requestSchema>): Promise<ActionResult<{ id: string }>> {
  try {
    const viewer = await actionViewer();
    requireEnabled();
    const v = requestSchema.parse(input);
    const items = v.items.map((i) => ({ name: i.name, quantity: i.quantity, valuePaise: rupeesToPaise(i.valueRupees) }));
    const problem = pickupProblem({ categorySlug: v.categorySlug, items });
    if (problem) return fail(`pickup_${problem}`);
    const db = serviceClient();
    const [{ data: from }, { data: to }, circles, rules] = await Promise.all([
      db.from("cities").select("id, country_code").eq("id", v.pickupCityId).neq("country_code", "IN").maybeSingle(),
      db.from("cities").select("id").eq("id", v.deliverCityId).eq("country_code", "IN").maybeSingle(),
      db.from("circle_members").select("circle_id", { count: "exact", head: true }).eq("user_id", viewer.id),
      loadRestrictedRules(),
    ]);
    if (!from || !to) return fail("invalid_input");
    if (!circles.count) return fail("no_circle");
    const restricted = checkRestricted({ text: [v.title, ...items.map((i) => i.name), v.notes].join(" "), categorySlug: v.categorySlug }, rules);
    // Carrying a stranger's item leaves no room for "restricted, but let's see": both levels are refused.
    if (restricted.level !== "none") return fail("prohibited", { title: [...new Set(restricted.matches.map((m) => m.reasonKey))].join(",") });

    const value = totalValue(items);
    const { data, error } = await db.from("requests").insert({
      kind: "pickup", pickup_city_id: from.id, requester_id: viewer.id, title: v.title, category_slug: v.categorySlug, quantity: 1,
      price_minor: value, price_currency: "INR", price_inr_paise: value, reward_paise: rupeesToPaise(v.rewardRupees), from_country: from.country_code,
      deliver_city_id: v.deliverCityId, needed_by: v.neededBy, est_weight_kg: v.estWeightKg, accepts_duty: v.acceptsDuty, notes: v.notes || null, visibility: "circles",
    }).select("id").single();
    if (error) throw error;
    const list = await db.from("request_items").insert(items.map((i, position) => ({ request_id: data.id, position, name: i.name, quantity: i.quantity, value_paise: i.valuePaise })));
    if (list.error) {
      await db.from("requests").delete().eq("id", data.id); // never leave a pickup without its list
      throw list.error;
    }
    await rematch({ requestId: data.id });
    revalidatePath("/[locale]", "layout");
    return ok({ id: data.id });
  } catch (e) {
    return toFailure(e);
  }
}

async function pickupDeal(dealId: string, side: "traveller" | "requester", statuses: string[]) {
  const viewer = await actionViewer();
  const deal = await loadDeal(uuid.parse(dealId));
  const mine = sideOf(deal, viewer.id);
  if (!mine || deal.kind !== "pickup") throw new ActionError("not_found");
  if (mine !== side) throw new ActionError("wrong_actor");
  if (!statuses.includes(deal.status)) throw new ActionError("not_allowed");
  const { data: pickup } = await serviceClient().from("deal_pickups").select("*").eq("deal_id", deal.id).single();
  if (!pickup) throw new ActionError("not_found");
  return { viewer, deal, pickup };
}

function refresh(): void {
  revalidatePath("/[locale]", "layout");
}

/** Shopper: who has the item, and where. */
export async function setPickupDetails(input: { dealId: string; name: string; phone: string; address: string; permission: boolean }): Promise<ActionResult> {
  try {
    const { deal, pickup } = await pickupDeal(input.dealId, "requester", ["ACCEPTED"]);
    const v = z.object({
      name: z.string().trim().min(2).max(60), phone: z.string().transform((s) => s.replace(/[\s()-]/g, "")).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/)),
      address: z.string().trim().min(8).max(300), permission: z.literal(true),
    }).parse(input);
    const { error } = await serviceClient().from("deal_pickups").update({ giver_name: v.name, giver_phone_e164: v.phone, address: v.address }).eq("deal_id", deal.id);
    if (error) throw error;
    if (!pickup.address && deal.traveller_id) {
      await notify({ userId: deal.traveller_id, event: "pickup_ready", params: { title: await dealTitle(deal) }, link: `/deals/${deal.id}`, dedupeKey: `deal:${deal.id}:pickup_ready` });
    }
    refresh();
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

/** Shopper: the code to pass on to whoever is holding the item. */
export async function getPickupCode(input: { dealId: string }): Promise<ActionResult<{ code: string }>> {
  try {
    const { deal, pickup } = await pickupDeal(input.dealId, "requester", ["ACCEPTED"]);
    return ok({ code: handoverCode(serverEnv().HANDOVER_CODE_SECRET, pickupKey(deal.id), pickup.code_nonce) });
  } catch (e) {
    return toFailure(e);
  }
}

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Traveller: a photo of the opened item, taken at pickup. */
export async function addPickupPhoto(form: FormData): Promise<ActionResult<{ count: number }>> {
  try {
    const { deal, pickup } = await pickupDeal(String(form.get("dealId")), "traveller", ["ACCEPTED"]);
    const file = form.get("file");
    const ext = file instanceof File ? PHOTO_TYPES[file.type] : undefined;
    if (!(file instanceof File) || !ext || file.size === 0 || file.size > MAX_UPLOAD_BYTES) return fail("invalid_input");
    if (pickup.photo_paths.length >= PICKUP_MAX_PHOTOS) return fail("too_many");
    const db = serviceClient();
    const path = `${deal.id}/${randomUUID()}.${ext}`;
    const up = await db.storage.from("pickup-photos").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
    if (up.error) throw up.error;
    const { error } = await db.from("deal_pickups").update({ photo_paths: [...pickup.photo_paths, path] }).eq("deal_id", deal.id);
    if (error) throw error;
    refresh();
    return ok({ count: pickup.photo_paths.length + 1 });
  } catch (e) {
    return toFailure(e);
  }
}

/** Traveller: checks done and code entered → collected. The checks are enforced here, not only on the screen. */
export async function collectItem(input: { dealId: string; checks: Record<string, boolean>; code: string }): Promise<ActionResult> {
  try {
    const { viewer, deal, pickup } = await pickupDeal(input.dealId, "traveller", ["ACCEPTED"]);
    const checks = z.object(Object.fromEntries(PICKUP_CHECKS.map((c) => [c, z.boolean().default(false)]))).parse(input.checks);
    const problem = collectProblem({ hasAddress: Boolean(pickup.address), checks, photos: pickup.photo_paths.length });
    if (problem) return fail(`collect_${problem}`);
    const now = new Date();
    const check = checkHandoverCode({
      secret: serverEnv().HANDOVER_CODE_SECRET, dealId: pickupKey(deal.id), nonceHex: pickup.code_nonce, entered: z.string().max(12).parse(input.code), now,
      state: { attempts: pickup.attempts, lockedUntil: pickup.locked_until ? new Date(pickup.locked_until) : null, usedAt: pickup.collected_at ? new Date(pickup.collected_at) : null, expiresAt: null },
    });
    await serviceClient().from("deal_pickups").update({
      attempts: check.next.attempts, locked_until: check.next.lockedUntil?.toISOString() ?? null, collected_at: check.next.usedAt?.toISOString() ?? null,
      ...(check.ok ? { checklist: checks as never } : {}),
    }).eq("deal_id", deal.id);
    if (!check.ok) return { ok: false, error: `code_${check.reason}`, fields: { attemptsLeft: String(check.attemptsLeft) } };
    await applyDealEvent({ dealId: deal.id, event: "collect", actor: "traveller", actorId: viewer.id, payload: { photos: pickup.photo_paths.length } });
    refresh();
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

/** Traveller: walks away at the door. No reason is a bad one, and it never affects their trust score. */
export async function refuseItem(input: { dealId: string; reason: string }): Promise<ActionResult> {
  try {
    const { viewer, deal } = await pickupDeal(input.dealId, "traveller", ["ACCEPTED"]);
    const reason = z.enum(REFUSE_REASONS).parse(input.reason);
    await applyDealEvent({ dealId: deal.id, event: "refuse_item", actor: "traveller", actorId: viewer.id, patch: { cancel_reason: reason }, payload: { reason } });
    refresh();
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

/** Traveller: can't fly after all, and needs to give the item back. */
export async function requestReturn(input: { dealId: string }): Promise<ActionResult> {
  try {
    const { deal } = await pickupDeal(input.dealId, "traveller", ["PURCHASED"]);
    await serviceClient().from("deal_pickups").update({ return_requested_at: new Date().toISOString() }).eq("deal_id", deal.id);
    if (deal.requester_id) await notify({ userId: deal.requester_id, event: "return_requested", params: { title: await dealTitle(deal) }, link: `/deals/${deal.id}`, dedupeKey: `deal:${deal.id}:return_requested` });
    refresh();
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

/** Shopper: the item is back with its owner. Closes the deal and reopens the request. */
export async function confirmReturn(input: { dealId: string }): Promise<ActionResult> {
  try {
    const { viewer, deal } = await pickupDeal(input.dealId, "requester", ["PURCHASED"]);
    await applyDealEvent({ dealId: deal.id, event: "confirm_return", actor: "requester", actorId: viewer.id, patch: { cancel_reason: "returned" } });
    refresh();
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}
