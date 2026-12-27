/**
 * Deal state machine — the single source of truth for deal status changes.
 * Pure: no I/O. The SQL function apply_deal_transition() mirrors TRANSITIONS (a test checks they agree).
 */

export const DEAL_STATUSES = [
  "OFFERED", "ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED", "DELIVERED", "COMPLETED",
  "DECLINED", "CANCELLED", "EXPIRED", "DISPUTED", "REFUNDED",
] as const;
export type DealStatus = (typeof DEAL_STATUSES)[number];

export const TERMINAL_STATUSES: readonly DealStatus[] = ["COMPLETED", "DECLINED", "CANCELLED", "EXPIRED", "REFUNDED"];
/** Statuses in which both parties' contact details and chat are unlocked. */
export const UNLOCKED_STATUSES: readonly DealStatus[] = ["ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED", "DELIVERED", "COMPLETED", "DISPUTED"];
/** Statuses whose item value counts against the trip's customs allowance. */
export const ALLOWANCE_STATUSES: readonly DealStatus[] = ["ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED", "DELIVERED"];

export type DealEvent =
  | "counter" | "accept" | "decline" | "withdraw" | "expire" | "cancel" | "auto_cancel"
  | "purchase" | "collect" | "refuse_item" | "confirm_return" | "depart" | "land" | "deliver" | "complete" | "auto_complete"
  | "dispute" | "resolve_release" | "resolve_refund" | "refund";

export type Side = "traveller" | "requester";
export type Actor = Side | "system" | "admin";

interface Rule {
  from: DealStatus;
  event: DealEvent;
  to: DealStatus;
  actors: readonly Actor[];
}

export const MAX_COUNTERS = 3;
export const OFFER_TTL_HOURS = 48;
export const DISPUTE_WINDOW_HOURS = 48;
export const RATING_WINDOW_DAYS = 7;

/** Allowed transitions. Extra guards (whose turn it is, counter limit, windows) live in `transition`. */
export const TRANSITIONS: readonly Rule[] = [
  { from: "OFFERED", event: "counter", to: "OFFERED", actors: ["traveller", "requester"] },
  { from: "OFFERED", event: "accept", to: "ACCEPTED", actors: ["traveller", "requester"] },
  { from: "OFFERED", event: "decline", to: "DECLINED", actors: ["traveller", "requester"] },
  { from: "OFFERED", event: "withdraw", to: "CANCELLED", actors: ["traveller", "requester"] },
  { from: "OFFERED", event: "expire", to: "EXPIRED", actors: ["system"] },
  { from: "ACCEPTED", event: "purchase", to: "PURCHASED", actors: ["traveller"] },
  // Pick up and bring: PURCHASED means "the traveller has the item" in both kinds of deal.
  { from: "ACCEPTED", event: "collect", to: "PURCHASED", actors: ["traveller"] },
  { from: "ACCEPTED", event: "refuse_item", to: "CANCELLED", actors: ["traveller"] },
  { from: "PURCHASED", event: "confirm_return", to: "CANCELLED", actors: ["requester"] },
  { from: "ACCEPTED", event: "cancel", to: "CANCELLED", actors: ["traveller", "requester"] },
  { from: "ACCEPTED", event: "auto_cancel", to: "CANCELLED", actors: ["system"] },
  { from: "PURCHASED", event: "depart", to: "IN_TRANSIT", actors: ["traveller", "system"] },
  { from: "IN_TRANSIT", event: "land", to: "LANDED", actors: ["traveller", "system"] },
  { from: "LANDED", event: "deliver", to: "DELIVERED", actors: ["traveller"] },
  { from: "DELIVERED", event: "complete", to: "COMPLETED", actors: ["system"] },
  { from: "DELIVERED", event: "auto_complete", to: "COMPLETED", actors: ["system"] },
  { from: "ACCEPTED", event: "dispute", to: "DISPUTED", actors: ["traveller", "requester"] },
  { from: "PURCHASED", event: "dispute", to: "DISPUTED", actors: ["traveller", "requester"] },
  { from: "IN_TRANSIT", event: "dispute", to: "DISPUTED", actors: ["traveller", "requester"] },
  { from: "LANDED", event: "dispute", to: "DISPUTED", actors: ["traveller", "requester"] },
  { from: "DELIVERED", event: "dispute", to: "DISPUTED", actors: ["traveller", "requester"] },
  { from: "DISPUTED", event: "resolve_release", to: "COMPLETED", actors: ["admin"] },
  { from: "DISPUTED", event: "resolve_refund", to: "REFUNDED", actors: ["admin"] },
  { from: "CANCELLED", event: "refund", to: "REFUNDED", actors: ["system"] },
];

export type DealKind = "buy" | "pickup";
/** Events that exist for only one kind of deal. */
const ONLY_FOR: Partial<Record<DealEvent, DealKind>> = { purchase: "buy", collect: "pickup", refuse_item: "pickup", confirm_return: "pickup" };
/** Leaving a deal this way is never held against anyone. */
const BLAMELESS: readonly DealEvent[] = ["refuse_item", "confirm_return"];

export interface DealSnapshot {
  kind: DealKind;
  /** Pickup only: the traveller has asked to give the item back. */
  returnRequested: boolean;
  status: DealStatus;
  /** Side that made the most recent offer or counter (only meaningful while OFFERED). */
  latestOfferBy: Side;
  counterRounds: number;
  offerExpiresAt: Date | null;
  deliveredAt: Date | null;
  bothRated: boolean;
  /** Payment mode: P1 deals are pay-on-handover and never refund through us. */
  paid: boolean;
}

export type Effect =
  | "set_purchase_deadline" | "create_handover_code" | "commit_allowance" | "release_allowance"
  | "unlock_contacts" | "open_chat" | "use_handover_code" | "start_rating_window"
  | "penalise_canceller" | "reopen_request" | "mark_request_matched" | "mark_request_fulfilled" | "notify";

export type TransitionResult =
  | { ok: true; to: DealStatus; effects: Effect[] }
  | { ok: false; error: TransitionError };

export type TransitionError =
  | "not_allowed" | "wrong_actor" | "not_your_turn" | "counter_limit" | "offer_expired"
  | "dispute_window_closed" | "not_ready";

export function findRule(from: DealStatus, event: DealEvent): Rule | undefined {
  return TRANSITIONS.find((r) => r.from === from && r.event === event);
}

export function isTerminal(s: DealStatus): boolean {
  return TERMINAL_STATUSES.includes(s);
}

export function isUnlocked(s: DealStatus): boolean {
  return UNLOCKED_STATUSES.includes(s);
}

export function otherSide(s: Side): Side {
  return s === "traveller" ? "requester" : "traveller";
}

const EFFECTS: Partial<Record<`${DealStatus}>${DealStatus}`, Effect[]>> = {
  "OFFERED>ACCEPTED": ["set_purchase_deadline", "create_handover_code", "commit_allowance", "unlock_contacts", "open_chat", "mark_request_matched", "notify"],
  "OFFERED>OFFERED": ["notify"],
  "OFFERED>DECLINED": ["notify"],
  "OFFERED>CANCELLED": ["notify"],
  "OFFERED>EXPIRED": ["notify"],
  "ACCEPTED>PURCHASED": ["notify"],
  "ACCEPTED>CANCELLED": ["release_allowance", "penalise_canceller", "reopen_request", "notify"],
  "PURCHASED>CANCELLED": ["release_allowance", "reopen_request", "notify"],
  "PURCHASED>IN_TRANSIT": ["notify"],
  "IN_TRANSIT>LANDED": ["notify"],
  "LANDED>DELIVERED": ["use_handover_code", "start_rating_window", "mark_request_fulfilled", "notify"],
  "DELIVERED>COMPLETED": ["notify"],
  "DISPUTED>COMPLETED": ["mark_request_fulfilled", "notify"],
  "DISPUTED>REFUNDED": ["release_allowance", "reopen_request", "notify"],
  "CANCELLED>REFUNDED": ["notify"],
};

/**
 * Decide whether `event` by `actor` is allowed on `deal` at time `now`.
 * Returns the next status and the side effects the service must perform.
 */
export function transition(deal: DealSnapshot, event: DealEvent, actor: Actor, now: Date): TransitionResult {
  const rule = findRule(deal.status, event);
  if (!rule) return { ok: false, error: "not_allowed" };
  if (ONLY_FOR[event] && ONLY_FOR[event] !== deal.kind) return { ok: false, error: "not_allowed" };
  if (!rule.actors.includes(actor)) return { ok: false, error: "wrong_actor" };
  if (event === "confirm_return" && !deal.returnRequested) return { ok: false, error: "not_ready" };

  if (deal.status === "OFFERED" && (actor === "traveller" || actor === "requester")) {
    if (deal.offerExpiresAt && now >= deal.offerExpiresAt) return { ok: false, error: "offer_expired" };
    const theirTurn = actor !== deal.latestOfferBy;
    if ((event === "counter" || event === "accept" || event === "decline") && !theirTurn) {
      return { ok: false, error: "not_your_turn" };
    }
    if (event === "withdraw" && theirTurn) return { ok: false, error: "not_your_turn" };
    if (event === "counter" && deal.counterRounds >= MAX_COUNTERS) return { ok: false, error: "counter_limit" };
  }

  if (event === "expire" && (!deal.offerExpiresAt || now < deal.offerExpiresAt)) {
    return { ok: false, error: "not_ready" };
  }

  if (event === "dispute" && deal.status === "DELIVERED") {
    const closes = deal.deliveredAt ? deal.deliveredAt.getTime() + DISPUTE_WINDOW_HOURS * 3_600_000 : 0;
    if (now.getTime() > closes) return { ok: false, error: "dispute_window_closed" };
  }

  if (event === "complete" && !deal.bothRated) return { ok: false, error: "not_ready" };
  if (event === "auto_complete") {
    const due = deal.deliveredAt ? deal.deliveredAt.getTime() + RATING_WINDOW_DAYS * 86_400_000 : Infinity;
    if (now.getTime() < due) return { ok: false, error: "not_ready" };
  }

  if (event === "refund" && !deal.paid) return { ok: false, error: "not_ready" };

  const effects = [...(EFFECTS[`${deal.status}>${rule.to}`] ?? ["notify"])].filter((e) => !(e === "penalise_canceller" && BLAMELESS.includes(event)));
  return { ok: true, to: rule.to, effects };
}

/** Events the given side may trigger right now (drives which buttons the UI shows). */
export function availableEvents(deal: DealSnapshot, side: Side, now: Date): DealEvent[] {
  const events = new Set(TRANSITIONS.filter((r) => r.from === deal.status).map((r) => r.event));
  return [...events].filter((e) => transition(deal, e, side, now).ok);
}
