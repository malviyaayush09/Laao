import "server-only";
import { serverEnv } from "@/server/env";
import { todayIst } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { serviceClient } from "@/server/db/clients";
import type { Tables } from "@/server/db/types";
import { ActionError } from "@/server/auth";
import type { NotificationEvent } from "@/server/notifications/events";
import { notify } from "@/server/notifications/dispatch";
import { recomputeTrust } from "@/server/trust/recompute";
import { purchaseDeadline, purchaseOverdue } from "./deadline";
import { checkHandoverCode, handoverCode, handoverExpiry, newNonce } from "./handover";
import { type Actor, type DealEvent, type DealSnapshot, type Side, OFFER_TTL_HOURS, transition } from "./machine";

export type DealRow = Tables<"deals">;

export function sideOf(deal: DealRow, userId: string): Side | null {
  if (deal.traveller_id === userId) return "traveller";
  if (deal.requester_id === userId) return "requester";
  return null;
}

export async function bothRated(dealId: string): Promise<boolean> {
  const { count } = await serviceClient().from("ratings").select("id", { count: "exact", head: true }).eq("deal_id", dealId);
  return (count ?? 0) >= 2;
}

export function snapshotOf(deal: DealRow, rated: boolean, returnRequested = false): DealSnapshot {
  return {
    kind: deal.kind as DealSnapshot["kind"],
    returnRequested,
    status: deal.status,
    latestOfferBy: deal.latest_offer_by,
    counterRounds: deal.counter_rounds,
    offerExpiresAt: deal.offer_expires_at ? new Date(deal.offer_expires_at) : null,
    deliveredAt: deal.delivered_at ? new Date(deal.delivered_at) : null,
    bothRated: rated,
    paid: deal.payment_mode !== "pay_on_handover",
  };
}

export async function loadDeal(dealId: string): Promise<DealRow> {
  const { data, error } = await serviceClient().from("deals").select("*").eq("id", dealId).maybeSingle();
  if (error) throw error;
  if (!data) throw new ActionError("not_found");
  return data;
}

const EVENT_NOTIFY: Partial<Record<DealEvent, NotificationEvent>> = {
  counter: "counter", accept: "accepted", decline: "declined", withdraw: "cancelled", expire: "expired", cancel: "cancelled",
  auto_cancel: "cancelled", purchase: "purchased", collect: "collected", refuse_item: "refused", confirm_return: "returned", depart: "in_transit", land: "landed", deliver: "delivered", complete: "completed",
  auto_complete: "completed", dispute: "problem", resolve_release: "problem_resolved", resolve_refund: "problem_resolved",
};

/** Pickup deals: has the traveller asked to give the item back? */
export async function returnRequested(deal: DealRow): Promise<boolean> {
  if (deal.kind !== "pickup" || deal.status !== "PURCHASED") return false;
  const { data } = await serviceClient().from("deal_pickups").select("return_requested_at").eq("deal_id", deal.id).maybeSingle();
  return Boolean(data?.return_requested_at);
}

/**
 * Applies one event: TS state machine decides, SQL function persists status + deal_events atomically,
 * then side effects run (handover code, request status, trust, notifications).
 */
export async function applyDealEvent(input: {
  dealId: string;
  event: DealEvent;
  actor: Actor;
  actorId: string | null;
  payload?: Record<string, unknown>;
  patch?: Record<string, unknown>;
  now?: Date;
}): Promise<DealRow> {
  const db = serviceClient();
  const now = input.now ?? new Date();
  const deal = await loadDeal(input.dealId);
  const [rated, returning] = await Promise.all([bothRated(deal.id), returnRequested(deal)]);
  const result = transition(snapshotOf(deal, rated, returning), input.event, input.actor, now);
  if (!result.ok) throw new ActionError(result.error);

  const patch: Record<string, unknown> = { ...(input.patch ?? {}) };
  if (result.effects.includes("set_purchase_deadline") && deal.trip_id) {
    const { data: trip } = await db.from("trips").select("arrival_date, departure_date").eq("id", deal.trip_id).single();
    if (trip) patch.purchase_deadline = purchaseDeadline({ departureDate: trip.departure_date, arrivalDate: trip.arrival_date, today: todayIst(now) });
  }

  const { data: updated, error } = await db.rpc("apply_deal_transition", {
    p_deal_id: deal.id, p_expected: deal.status, p_event: input.event, p_actor_id: input.actorId,
    p_actor_kind: input.actor, p_payload: (input.payload ?? {}) as never, p_patch: patch as never,
  });
  if (error) {
    if (error.code === "40001") throw new ActionError("stale_state");
    throw error;
  }
  const next = updated as DealRow;

  // ---- side effects ----
  if (result.effects.includes("create_handover_code")) {
    await db.from("handover_codes").upsert({ deal_id: deal.id, nonce: newNonce(), attempts: 0, locked_until: null, used_at: null, expires_at: null });
  }
  if (input.event === "accept" && deal.kind === "pickup") {
    await db.from("deal_pickups").upsert({ deal_id: deal.id, code_nonce: newNonce() });
  }
  if (next.status === "LANDED" && next.landed_at) {
    await db.from("handover_codes").update({ expires_at: handoverExpiry(new Date(next.landed_at)).toISOString() }).eq("deal_id", deal.id);
  }
  if (result.effects.includes("mark_request_matched") && deal.request_id) {
    await db.from("requests").update({ status: "matched" }).eq("id", deal.request_id).eq("status", "open");
  }
  if (result.effects.includes("reopen_request") && deal.request_id) {
    await db.from("requests").update({ status: "open" }).eq("id", deal.request_id).eq("status", "matched");
  }
  if (result.effects.includes("mark_request_fulfilled") && deal.request_id) {
    await db.from("requests").update({ status: "fulfilled" }).eq("id", deal.request_id);
  }
  if (result.effects.includes("penalise_canceller") && input.actorId) await recomputeTrust(input.actorId);
  if (next.status === "COMPLETED") {
    await Promise.all([next.traveller_id, next.requester_id].filter((x): x is string => Boolean(x)).map(recomputeTrust));
  }

  const n = EVENT_NOTIFY[input.event];
  if (n) await notifyParties(next, n, input.actorId);
  return next;
}

export async function dealTitle(deal: DealRow): Promise<string> {
  if (!deal.request_id) return "Laao deal";
  const { data } = await serviceClient().from("requests").select("title").eq("id", deal.request_id).maybeSingle();
  return data?.title ?? "Laao deal";
}

/** Notifies the counterparty (or both, for system events). */
export async function notifyParties(deal: DealRow, event: NotificationEvent, actorId: string | null): Promise<void> {
  const title = await dealTitle(deal);
  const targets = [deal.traveller_id, deal.requester_id].filter((u): u is string => Boolean(u) && u !== actorId);
  for (const userId of targets) {
    await notify({ userId, event, params: { title }, link: `/deals/${deal.id}`, dedupeKey: `deal:${deal.id}:${event}:${deal.status}:${deal.counter_rounds}` });
  }
}

/** Lazy jobs, run whenever a deal is read: expire stale offers, auto-cancel unpurchased deals, finish deals both people have rated. */
export async function settleDeal(deal: DealRow, now = new Date()): Promise<DealRow> {
  try {
    if (deal.status === "OFFERED" && deal.offer_expires_at && now >= new Date(deal.offer_expires_at)) {
      return await applyDealEvent({ dealId: deal.id, event: "expire", actor: "system", actorId: null, now });
    }
    if (deal.status === "ACCEPTED" && deal.purchase_deadline && purchaseOverdue(deal.purchase_deadline, todayIst(now))) {
      return await applyDealEvent({ dealId: deal.id, event: "auto_cancel", actor: "system", actorId: null, patch: { cancel_reason: "no_receipt_by_deadline" }, now });
    }
    if (deal.status === "DELIVERED" && (await bothRated(deal.id))) {
      await revealRatings(deal.id);
      return await applyDealEvent({ dealId: deal.id, event: "complete", actor: "system", actorId: null, now });
    }
    if (deal.status === "DELIVERED" && deal.delivered_at && now.getTime() - Date.parse(deal.delivered_at) >= 7 * 86_400_000) {
      await revealRatings(deal.id);
      return await applyDealEvent({ dealId: deal.id, event: "auto_complete", actor: "system", actorId: null, now });
    }
  } catch (e) {
    if (!(e instanceof ActionError)) console.error("[settleDeal]", e);
  }
  return deal;
}

export async function revealRatings(dealId: string): Promise<void> {
  await serviceClient().from("ratings").update({ revealed_at: new Date().toISOString() }).eq("deal_id", dealId).is("revealed_at", null);
}

// ---------- offers ----------

export function offerExpiry(now = new Date()): string {
  return new Date(now.getTime() + OFFER_TTL_HOURS * 3_600_000).toISOString();
}

export async function counterOffer(deal: DealRow, side: Side, userId: string, rewardPaise: number, message: string | null): Promise<DealRow> {
  const db = serviceClient();
  const round = deal.counter_rounds + 2; // opening offer is round 1
  const next = await applyDealEvent({
    dealId: deal.id, event: "counter", actor: side, actorId: userId,
    payload: { reward_paise: rewardPaise, round },
    patch: { latest_offer_by: side, counter_rounds: deal.counter_rounds + 1, agreed_reward_paise: rewardPaise, offer_expires_at: offerExpiry() },
  });
  await db.from("offers").insert({ deal_id: deal.id, round, by_user_id: userId, by_side: side, reward_paise: rewardPaise, message });
  return next;
}

// ---------- handover ----------

export async function revealHandoverCode(deal: DealRow): Promise<string> {
  const { data } = await serviceClient().from("handover_codes").select("nonce").eq("deal_id", deal.id).single();
  if (!data) throw new ActionError("not_found");
  return handoverCode(serverEnv().HANDOVER_CODE_SECRET, deal.id, data.nonce);
}

export async function submitHandoverCode(deal: DealRow, travellerId: string, entered: string): Promise<{ ok: true } | { ok: false; reason: string; attemptsLeft: number }> {
  const db = serviceClient();
  const { data: row } = await db.from("handover_codes").select("*").eq("deal_id", deal.id).single();
  if (!row) throw new ActionError("not_found");
  const check = checkHandoverCode({
    secret: serverEnv().HANDOVER_CODE_SECRET, dealId: deal.id, nonceHex: row.nonce, entered, now: new Date(),
    state: {
      attempts: row.attempts, lockedUntil: row.locked_until ? new Date(row.locked_until) : null,
      usedAt: row.used_at ? new Date(row.used_at) : null, expiresAt: row.expires_at ? new Date(row.expires_at) : null,
    },
  });
  // Persist attempt state first (rate limit holds even if the transition below fails).
  await db.from("handover_codes").update({
    attempts: check.next.attempts, locked_until: check.next.lockedUntil?.toISOString() ?? null, used_at: check.next.usedAt?.toISOString() ?? null,
  }).eq("deal_id", deal.id);
  if (!check.ok) return { ok: false, reason: check.reason, attemptsLeft: check.attemptsLeft };
  await applyDealEvent({ dealId: deal.id, event: "deliver", actor: "traveller", actorId: travellerId });
  await notifyRatingRequest(deal);
  return { ok: true };
}

async function notifyRatingRequest(deal: DealRow): Promise<void> {
  const title = await dealTitle(deal);
  for (const userId of [deal.traveller_id, deal.requester_id].filter((u): u is string => Boolean(u))) {
    await notify({ userId, event: "rating_request", params: { title }, link: `/deals/${deal.id}`, dedupeKey: `deal:${deal.id}:rate` });
  }
}

export function rewardLabel(paise: number): string {
  return formatInr(paise);
}
