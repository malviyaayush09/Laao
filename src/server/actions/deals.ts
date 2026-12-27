"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { rupeesToPaise } from "@/lib/money";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { ActionError, actionViewer } from "@/server/auth";
import { serviceClient } from "@/server/db/clients";
import {
  applyDealEvent, counterOffer, dealTitle, loadDeal, offerExpiry, revealHandoverCode, settleDeal, sideOf, submitHandoverCode,
} from "@/server/deals/service";
import { PROBLEM_DETAILS_MAX, PROBLEM_DETAILS_MIN, PROBLEM_REASONS } from "@/server/deals/problemReasons";
import { notify, notifyAdmins } from "@/server/notifications/dispatch";
import { loadFees } from "@/server/pricingData";
import { platformFee } from "@/server/pricing/fees";
import { scanMessage } from "@/server/safety/rules";
import { type ActionResult, fail, ok, toFailure } from "./result";

const uuid = z.string().uuid();
const reward = z.coerce.number().int().min(100).max(10_00_000);

function refresh(dealId?: string) {
  revalidatePath("/[locale]", "layout");
  if (dealId) revalidatePath(`/[locale]/(app)/deals/${dealId}`, "page");
}

async function partyDeal(dealId: string, userId: string) {
  const deal = await loadDeal(dealId);
  const side = sideOf(deal, userId);
  if (!side) throw new ActionError("not_found");
  return { deal, side };
}

/** Traveller offers to carry a request, or requester invites a traveller's trip. */
export async function makeOffer(input: { tripId: string; requestId: string; rewardRupees: number; message?: string }): Promise<ActionResult<{ dealId: string }>> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ tripId: uuid, requestId: uuid, rewardRupees: reward, message: z.string().trim().max(500).optional() }).parse(input);
    const db = serviceClient();
    const [{ data: trip }, { data: req }] = await Promise.all([
      db.from("trips").select("traveller_id, status, visibility").eq("id", v.tripId).single(),
      db.from("requests").select("requester_id, status, title, visibility").eq("id", v.requestId).single(),
    ]);
    if (!trip || !req) return fail("not_found");
    const side = trip.traveller_id === viewer.id ? "traveller" : req.requester_id === viewer.id ? "requester" : null;
    if (!side) return fail("not_found");
    const { data: match } = await db.from("matches").select("id").eq("trip_id", v.tripId).eq("request_id", v.requestId).eq("is_stale", false).maybeSingle();
    if (!match) return fail("not_matched");
    const other = side === "traveller" ? req.requester_id : trip.traveller_id;
    if (other) {
      const { data: blocked } = await db.from("blocks").select("blocker_id").or(`and(blocker_id.eq.${viewer.id},blocked_id.eq.${other}),and(blocker_id.eq.${other},blocked_id.eq.${viewer.id})`).limit(1);
      if (blocked?.length) return fail("blocked");
      // Matches are refreshed later, so check now: they may have left the circle, or it may have closed.
      if (trip.visibility === "circles" || req.visibility === "circles") {
        const { data: together } = await db.rpc("shares_circle", { a: viewer.id, b: other });
        if (!together) return fail("not_matched");
      }
    }
    // Offer text is pre-acceptance: mask phone numbers.
    const scanned = v.message ? scanMessage(v.message, { contactsUnlocked: false }) : null;
    const rewardPaise = rupeesToPaise(v.rewardRupees);
    const fee = platformFee(rewardPaise, await loadFees());
    const { data: deal, error } = await db.rpc("create_deal", {
      p_trip_id: v.tripId, p_request_id: v.requestId, p_by_side: side, p_by_user: viewer.id, p_reward_paise: rewardPaise,
      p_message: scanned?.body ?? null, p_offer_expires_at: offerExpiry(), p_fee_paise: fee,
    });
    if (error) {
      if (error.code === "23505") return fail("already_offered");
      throw error;
    }
    const row = deal as { id: string };
    if (other) await notify({ userId: other, event: "offer", params: { title: req.title }, link: `/deals/${row.id}`, dedupeKey: `deal:${row.id}:offer` });
    refresh();
    return ok({ dealId: row.id });
  } catch (e) {
    return toFailure(e);
  }
}

export async function respondToOffer(input: { dealId: string; action: "accept" | "decline" | "withdraw" | "counter"; rewardRupees?: number; message?: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ dealId: uuid, action: z.enum(["accept", "decline", "withdraw", "counter"]), rewardRupees: reward.optional(), message: z.string().trim().max(500).optional() }).parse(input);
    const { deal, side } = await partyDeal(v.dealId, viewer.id);
    if (v.action === "counter") {
      if (!v.rewardRupees) return fail("invalid_input", { rewardRupees: "required" });
      const msg = v.message ? scanMessage(v.message, { contactsUnlocked: false }).body : null;
      await counterOffer(deal, side, viewer.id, rupeesToPaise(v.rewardRupees), msg);
    } else {
      if (v.action === "accept" && deal.request_id) {
        const { data: req } = await serviceClient().from("requests").select("status").eq("id", deal.request_id).single();
        if (req && req.status !== "open") return fail("request_taken");
      }
      await applyDealEvent({ dealId: deal.id, event: v.action, actor: side, actorId: viewer.id });
    }
    refresh(deal.id);
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

export async function cancelDeal(input: { dealId: string; reason: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ dealId: uuid, reason: z.string().trim().min(2).max(200) }).parse(input);
    const { deal, side } = await partyDeal(v.dealId, viewer.id);
    await applyDealEvent({ dealId: deal.id, event: "cancel", actor: side, actorId: viewer.id, patch: { cancel_reason: v.reason }, payload: { reason: v.reason } });
    refresh(deal.id);
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

/** Either side: something went wrong. The deal stops until an admin decides; the other person sees what was written. */
export async function reportProblem(input: { dealId: string; reason: string; details: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ dealId: uuid, reason: z.enum(PROBLEM_REASONS), details: z.string().trim().min(PROBLEM_DETAILS_MIN).max(PROBLEM_DETAILS_MAX) }).parse(input);
    const { deal, side } = await partyDeal(v.dealId, viewer.id);
    const db = serviceClient();
    const { data: row, error } = await db.from("reports").insert({ reporter_id: viewer.id, target_kind: "deal", target_id: deal.id, reason: "other", details: v.details }).select("id").single();
    if (error) throw error;
    try {
      await applyDealEvent({ dealId: deal.id, event: "dispute", actor: side, actorId: viewer.id, payload: { reason: v.reason, report_id: row.id } });
    } catch (e) {
      await db.from("reports").delete().eq("id", row.id); // the deal moved on meanwhile, so there is nothing to look into
      throw e;
    }
    await notifyAdmins(await dealTitle(deal), `problem:${row.id}`);
    refresh(deal.id);
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

const RECEIPT_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

/** Traveller uploads the receipt (private bucket) → PURCHASED. */
export async function uploadReceipt(form: FormData): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const dealId = uuid.parse(form.get("dealId"));
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return fail("invalid_input", { file: "required" });
    if (file.size > MAX_UPLOAD_BYTES) return fail("invalid_input", { file: "too_large" });
    const ext = RECEIPT_TYPES[file.type];
    if (!ext) return fail("invalid_input", { file: "type" });
    const totalRaw = form.get("total");
    const total = totalRaw ? z.coerce.number().positive().max(1_00_00_000).parse(totalRaw) : null;
    const currency = form.get("currency") ? z.string().regex(/^[A-Z]{3}$/).parse(form.get("currency")) : null;

    const { deal, side } = await partyDeal(dealId, viewer.id);
    if (side !== "traveller") return fail("wrong_actor");
    if (deal.status !== "ACCEPTED") return fail("not_allowed");
    const db = serviceClient();
    const path = `${deal.id}/${randomUUID()}.${ext}`;
    const up = await db.storage.from("receipts").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
    if (up.error) throw up.error;
    await db.from("receipts").insert({
      deal_id: deal.id, uploaded_by: viewer.id, storage_path: path,
      total_minor: total && currency ? Math.round(total * 100) : null, currency,
    });
    await applyDealEvent({ dealId: deal.id, event: "purchase", actor: "traveller", actorId: viewer.id, payload: { receipt_path: path } });
    refresh(deal.id);
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

export async function receiptUrl(input: { dealId: string }): Promise<ActionResult<{ url: string } | null>> {
  try {
    const viewer = await actionViewer();
    const { deal } = await partyDeal(uuid.parse(input.dealId), viewer.id);
    const db = serviceClient();
    const { data } = await db.from("receipts").select("storage_path").eq("deal_id", deal.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!data) return ok(null);
    const signed = await db.storage.from("receipts").createSignedUrl(data.storage_path, 600);
    return ok(signed.data ? { url: signed.data.signedUrl } : null);
  } catch (e) {
    return toFailure(e);
  }
}

export async function markTransit(input: { dealId: string; event: "depart" | "land" }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ dealId: uuid, event: z.enum(["depart", "land"]) }).parse(input);
    const { deal, side } = await partyDeal(v.dealId, viewer.id);
    await applyDealEvent({ dealId: deal.id, event: v.event, actor: side, actorId: viewer.id });
    refresh(deal.id);
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

/** Requester only: shows the 6-digit code (recomputed; never stored). */
export async function getHandoverCode(input: { dealId: string }): Promise<ActionResult<{ code: string }>> {
  try {
    const viewer = await actionViewer();
    const { deal, side } = await partyDeal(uuid.parse(input.dealId), viewer.id);
    if (side !== "requester") return fail("wrong_actor");
    if (!["ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED"].includes(deal.status)) return fail("not_allowed");
    return ok({ code: await revealHandoverCode(deal) });
  } catch (e) {
    return toFailure(e);
  }
}

export async function enterHandoverCode(input: { dealId: string; code: string }): Promise<ActionResult<{ attemptsLeft?: number }>> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ dealId: uuid, code: z.string().trim().max(12) }).parse(input);
    const { deal, side } = await partyDeal(v.dealId, viewer.id);
    if (side !== "traveller") return fail("wrong_actor");
    if (deal.status !== "LANDED") return fail("not_allowed");
    const res = await submitHandoverCode(deal, viewer.id, v.code);
    refresh(deal.id);
    if (!res.ok) return { ok: false, error: `code_${res.reason}`, fields: { attemptsLeft: String(res.attemptsLeft) } };
    return ok({});
  } catch (e) {
    return toFailure(e);
  }
}

const TAGS = ["on_time", "friendly", "as_described", "good_packing", "clear_comms"] as const;

export async function rateDeal(input: { dealId: string; stars: number; tags: string[]; comment?: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ dealId: uuid, stars: z.coerce.number().int().min(1).max(5), tags: z.array(z.enum(TAGS)).max(5), comment: z.string().trim().max(500).optional() }).parse(input);
    const { deal, side } = await partyDeal(v.dealId, viewer.id);
    if (deal.status !== "DELIVERED") return fail("not_allowed");
    const ratee = side === "traveller" ? deal.requester_id : deal.traveller_id;
    const db = serviceClient();
    const { error } = await db.from("ratings").insert({ deal_id: deal.id, rater_id: viewer.id, ratee_id: ratee, stars: v.stars, tags: v.tags, comment: v.comment || null });
    if (error) {
      if (error.code === "23505") return fail("already_rated");
      throw error;
    }
    await settleDeal(deal); // completes the deal once both have rated
    refresh(deal.id);
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

// ---------- chat ----------

export async function sendMessage(input: { dealId: string; body?: string; quickReplyKey?: string }): Promise<ActionResult<{ flags: string[] }>> {
  try {
    const viewer = await actionViewer();
    const v = z.object({
      dealId: uuid, body: z.string().trim().min(1).max(2000).optional(),
      quickReplyKey: z.enum(["quick_bought", "quick_landed", "quick_meet"]).optional(),
    }).refine((x) => x.body || x.quickReplyKey).parse(input);
    const { deal, side } = await partyDeal(v.dealId, viewer.id);
    if (!["ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED", "DELIVERED", "COMPLETED", "DISPUTED"].includes(deal.status)) return fail("chat_locked");
    const other = side === "traveller" ? deal.requester_id : deal.traveller_id;
    const db = serviceClient();
    if (other) {
      const { data: blocked } = await db.from("blocks").select("blocker_id").or(`and(blocker_id.eq.${viewer.id},blocked_id.eq.${other}),and(blocker_id.eq.${other},blocked_id.eq.${viewer.id})`).limit(1);
      if (blocked?.length) return fail("blocked");
    }
    const scanned = v.body ? scanMessage(v.body, { contactsUnlocked: true }) : { body: null, flags: [] as string[] };
    const { error } = await db.from("messages").insert({
      deal_id: deal.id, sender_id: viewer.id, body: scanned.body ?? null, quick_reply_key: v.quickReplyKey ?? null, safety_flags: scanned.flags,
    });
    if (error) throw error;
    if (other) {
      const hour = new Date().toISOString().slice(0, 13);
      await notify({ userId: other, event: "message", params: { title: await dealTitle(deal) }, link: `/deals/${deal.id}/chat`, dedupeKey: `msg:${deal.id}:${hour}` });
    }
    return ok({ flags: scanned.flags });
  } catch (e) {
    return toFailure(e);
  }
}

export async function sendChatImage(form: FormData): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const dealId = uuid.parse(form.get("dealId"));
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0 || file.size > MAX_UPLOAD_BYTES) return fail("invalid_input");
    const ext = RECEIPT_TYPES[file.type];
    if (!ext || ext === "pdf") return fail("invalid_input");
    const { deal, side } = await partyDeal(dealId, viewer.id);
    if (!["ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED", "DELIVERED", "COMPLETED", "DISPUTED"].includes(deal.status)) return fail("chat_locked");
    const db = serviceClient();
    const other = side === "traveller" ? deal.requester_id : deal.traveller_id;
    if (other) {
      const { data: blocked } = await db.from("blocks").select("blocker_id").or(`and(blocker_id.eq.${viewer.id},blocked_id.eq.${other}),and(blocker_id.eq.${other},blocked_id.eq.${viewer.id})`).limit(1);
      if (blocked?.length) return fail("blocked");
    }
    const path = `${deal.id}/${randomUUID()}.${ext}`;
    const up = await db.storage.from("chat-images").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
    if (up.error) throw up.error;
    await db.from("messages").insert({ deal_id: deal.id, sender_id: viewer.id, image_path: path });
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

export async function markChatRead(input: { dealId: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const { deal } = await partyDeal(uuid.parse(input.dealId), viewer.id);
    await serviceClient().from("messages").update({ read_at: new Date().toISOString() }).eq("deal_id", deal.id).neq("sender_id", viewer.id).is("read_at", null);
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

export async function chatImageUrls(input: { dealId: string; paths: string[] }): Promise<ActionResult<Record<string, string>>> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ dealId: uuid, paths: z.array(z.string().max(200)).max(50) }).parse(input);
    const { deal } = await partyDeal(v.dealId, viewer.id);
    const own = v.paths.filter((p) => p.startsWith(`${deal.id}/`));
    if (!own.length) return ok({});
    const { data } = await serviceClient().storage.from("chat-images").createSignedUrls(own, 600);
    return ok(Object.fromEntries((data ?? []).flatMap((d) => (d.signedUrl && d.path ? [[d.path, d.signedUrl] as const] : []))));
  } catch (e) {
    return toFailure(e);
  }
}
