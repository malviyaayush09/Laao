import { describe, expect, it } from "vitest";
import {
  DEAL_STATUSES, MAX_COUNTERS, TRANSITIONS, availableEvents, findRule, isTerminal, isUnlocked, transition,
  type DealEvent, type DealSnapshot, type DealStatus,
} from "./machine";

const now = new Date("2027-01-05T10:00:00Z");
const deal = (o: Partial<DealSnapshot> = {}): DealSnapshot => ({
  kind: "buy", returnRequested: false, status: "OFFERED", latestOfferBy: "traveller", counterRounds: 0,
  offerExpiresAt: new Date("2027-01-06T10:00:00Z"), deliveredAt: null, bothRated: false, paid: false, ...o,
});

const ALL_EVENTS: DealEvent[] = [
  "counter", "accept", "decline", "withdraw", "expire", "cancel", "auto_cancel", "purchase", "collect", "refuse_item", "confirm_return", "depart", "land",
  "deliver", "complete", "auto_complete", "dispute", "resolve_release", "resolve_refund", "refund",
];

describe("transition table", () => {
  it("terminal states have no outgoing transitions except CANCELLED→REFUNDED", () => {
    for (const s of DEAL_STATUSES.filter(isTerminal)) {
      const out = TRANSITIONS.filter((r) => r.from === s);
      if (s === "CANCELLED") expect(out.map((r) => r.event)).toEqual(["refund"]);
      else expect(out).toEqual([]);
    }
  });
  it("every (status, event) pair not in the table is rejected", () => {
    for (const s of DEAL_STATUSES) {
      for (const e of ALL_EVENTS) {
        if (findRule(s, e)) continue;
        for (const a of ["traveller", "requester", "system", "admin"] as const) {
          expect(transition(deal({ status: s }), e, a, now)).toEqual({ ok: false, error: "not_allowed" });
        }
      }
    }
  });
  it("every status is reachable from OFFERED", () => {
    const seen = new Set<DealStatus>(["OFFERED"]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const r of TRANSITIONS) if (seen.has(r.from) && !seen.has(r.to)) { seen.add(r.to); grew = true; }
    }
    expect([...seen].sort()).toEqual([...DEAL_STATUSES].sort());
  });
  it("unlocked statuses", () => {
    expect(isUnlocked("OFFERED")).toBe(false);
    expect(isUnlocked("ACCEPTED")).toBe(true);
    expect(isUnlocked("DECLINED")).toBe(false);
  });
});

describe("offers and counters", () => {
  it("only the other side may counter, accept or decline", () => {
    expect(transition(deal(), "accept", "traveller", now)).toEqual({ ok: false, error: "not_your_turn" });
    expect(transition(deal(), "counter", "traveller", now)).toEqual({ ok: false, error: "not_your_turn" });
    expect(transition(deal(), "decline", "traveller", now)).toEqual({ ok: false, error: "not_your_turn" });
    expect(transition(deal(), "accept", "requester", now).ok).toBe(true);
    expect(transition(deal(), "decline", "requester", now)).toMatchObject({ ok: true, to: "DECLINED" });
  });
  it("counter keeps OFFERED", () => {
    expect(transition(deal(), "counter", "requester", now)).toMatchObject({ ok: true, to: "OFFERED" });
  });
  it(`allows at most ${MAX_COUNTERS} counters`, () => {
    expect(transition(deal({ counterRounds: MAX_COUNTERS - 1, latestOfferBy: "requester" }), "counter", "traveller", now).ok).toBe(true);
    expect(transition(deal({ counterRounds: MAX_COUNTERS, latestOfferBy: "requester" }), "counter", "traveller", now))
      .toEqual({ ok: false, error: "counter_limit" });
  });
  it("after the counter limit the deal can still be accepted or declined", () => {
    const d = deal({ counterRounds: MAX_COUNTERS, latestOfferBy: "requester" });
    expect(transition(d, "accept", "traveller", now).ok).toBe(true);
  });
  it("only the maker of the latest offer may withdraw", () => {
    expect(transition(deal(), "withdraw", "requester", now)).toEqual({ ok: false, error: "not_your_turn" });
    expect(transition(deal(), "withdraw", "traveller", now)).toMatchObject({ ok: true, to: "CANCELLED" });
  });
  it("expired offers cannot be answered; system expires them after 48 h", () => {
    const late = new Date("2027-01-06T10:00:00Z");
    expect(transition(deal(), "accept", "requester", late)).toEqual({ ok: false, error: "offer_expired" });
    expect(transition(deal(), "expire", "system", now)).toEqual({ ok: false, error: "not_ready" });
    expect(transition(deal(), "expire", "system", late)).toMatchObject({ ok: true, to: "EXPIRED" });
    expect(transition(deal(), "expire", "traveller", late)).toEqual({ ok: false, error: "wrong_actor" });
  });
  it("accept unlocks contacts, opens chat, sets deadline and commits allowance", () => {
    const r = transition(deal(), "accept", "requester", now);
    expect(r.ok && r.effects).toEqual(expect.arrayContaining(["unlock_contacts", "open_chat", "set_purchase_deadline", "commit_allowance", "create_handover_code"]));
  });
});

describe("fulfilment", () => {
  it("only the traveller marks purchased, departed, landed and delivered", () => {
    expect(transition(deal({ status: "ACCEPTED" }), "purchase", "requester", now)).toEqual({ ok: false, error: "wrong_actor" });
    expect(transition(deal({ status: "ACCEPTED" }), "purchase", "traveller", now)).toMatchObject({ ok: true, to: "PURCHASED" });
    expect(transition(deal({ status: "PURCHASED" }), "depart", "traveller", now)).toMatchObject({ ok: true, to: "IN_TRANSIT" });
    expect(transition(deal({ status: "IN_TRANSIT" }), "land", "traveller", now)).toMatchObject({ ok: true, to: "LANDED" });
    expect(transition(deal({ status: "LANDED" }), "deliver", "requester", now)).toEqual({ ok: false, error: "wrong_actor" });
    expect(transition(deal({ status: "LANDED" }), "deliver", "traveller", now)).toMatchObject({ ok: true, to: "DELIVERED" });
  });
  it("cannot skip steps", () => {
    expect(transition(deal({ status: "ACCEPTED" }), "land", "traveller", now).ok).toBe(false);
    expect(transition(deal({ status: "PURCHASED" }), "deliver", "traveller", now).ok).toBe(false);
  });
  it("either side may cancel after accept; the system auto-cancels at the purchase deadline", () => {
    const r = transition(deal({ status: "ACCEPTED" }), "cancel", "requester", now);
    expect(r).toMatchObject({ ok: true, to: "CANCELLED" });
    expect(r.ok && r.effects).toContain("release_allowance");
    expect(transition(deal({ status: "ACCEPTED" }), "auto_cancel", "system", now).ok).toBe(true);
    expect(transition(deal({ status: "PURCHASED" }), "cancel", "requester", now).ok).toBe(false);
  });
});

describe("pick up and bring", () => {
  const p = (o: Partial<DealSnapshot> = {}) => deal({ kind: "pickup", status: "ACCEPTED", ...o });
  it("is collected, not bought, and only by the traveller", () => {
    expect(transition(p(), "collect", "traveller", now)).toMatchObject({ ok: true, to: "PURCHASED" });
    expect(transition(p(), "collect", "requester", now)).toEqual({ ok: false, error: "wrong_actor" });
    expect(transition(p(), "purchase", "traveller", now)).toEqual({ ok: false, error: "not_allowed" });
  });
  it("pickup events don't exist for ordinary deals", () => {
    for (const e of ["collect", "refuse_item"] as const) expect(transition(deal({ status: "ACCEPTED" }), e, "traveller", now)).toEqual({ ok: false, error: "not_allowed" });
    expect(transition(deal({ status: "PURCHASED", returnRequested: true }), "confirm_return", "requester", now)).toEqual({ ok: false, error: "not_allowed" });
  });
  it("refusing at the door reopens the request and never penalises", () => {
    const r = transition(p(), "refuse_item", "traveller", now);
    expect(r).toMatchObject({ ok: true, to: "CANCELLED" });
    expect(r.ok && r.effects).toEqual(expect.arrayContaining(["reopen_request", "release_allowance"]));
    expect(r.ok && r.effects).not.toContain("penalise_canceller");
    const cancel = transition(p(), "cancel", "traveller", now);
    expect(cancel.ok && cancel.effects).toContain("penalise_canceller");
  });
  it("closes a give-back only when asked for, and only when the shopper confirms", () => {
    const held = p({ status: "PURCHASED" });
    expect(transition(held, "confirm_return", "requester", now)).toEqual({ ok: false, error: "not_ready" });
    expect(transition({ ...held, returnRequested: true }, "confirm_return", "traveller", now)).toEqual({ ok: false, error: "wrong_actor" });
    expect(transition({ ...held, returnRequested: true }, "confirm_return", "requester", now)).toMatchObject({ ok: true, to: "CANCELLED" });
  });
});

describe("completion and ratings", () => {
  const delivered = deal({ status: "DELIVERED", deliveredAt: new Date("2027-01-05T09:00:00Z") });
  it("completes when both rated", () => {
    expect(transition(delivered, "complete", "system", now)).toEqual({ ok: false, error: "not_ready" });
    expect(transition({ ...delivered, bothRated: true }, "complete", "system", now)).toMatchObject({ ok: true, to: "COMPLETED" });
  });
  it("auto-completes 7 days after delivery", () => {
    expect(transition(delivered, "auto_complete", "system", now).ok).toBe(false);
    expect(transition(delivered, "auto_complete", "system", new Date("2027-01-12T09:00:00Z")).ok).toBe(true);
  });
});

describe("disputes", () => {
  it("can be opened from ACCEPTED through LANDED", () => {
    for (const s of ["ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED"] as const) {
      expect(transition(deal({ status: s }), "dispute", "requester", now)).toMatchObject({ ok: true, to: "DISPUTED" });
    }
  });
  it("from DELIVERED only within 48 h", () => {
    const d = deal({ status: "DELIVERED", deliveredAt: new Date("2027-01-05T09:00:00Z") });
    expect(transition(d, "dispute", "requester", now).ok).toBe(true);
    expect(transition(d, "dispute", "requester", new Date("2027-01-07T09:00:01Z"))).toEqual({ ok: false, error: "dispute_window_closed" });
  });
  it("only admins resolve", () => {
    const d = deal({ status: "DISPUTED" });
    expect(transition(d, "resolve_release", "traveller", now)).toEqual({ ok: false, error: "wrong_actor" });
    expect(transition(d, "resolve_release", "admin", now)).toMatchObject({ ok: true, to: "COMPLETED" });
    expect(transition(d, "resolve_refund", "admin", now)).toMatchObject({ ok: true, to: "REFUNDED" });
  });
  it("puts the request back up when a deal is called off, and closes it when it counts as done", () => {
    const off = transition(deal({ status: "DISPUTED" }), "resolve_refund", "admin", now);
    const done = transition(deal({ status: "DISPUTED" }), "resolve_release", "admin", now);
    expect(off.ok && off.effects).toEqual(expect.arrayContaining(["release_allowance", "reopen_request", "notify"]));
    expect(done.ok && done.effects).toEqual(expect.arrayContaining(["mark_request_fulfilled", "notify"]));
  });
  it("pay-on-handover deals never refund through the platform", () => {
    expect(transition(deal({ status: "CANCELLED" }), "refund", "system", now)).toEqual({ ok: false, error: "not_ready" });
    expect(transition(deal({ status: "CANCELLED", paid: true }), "refund", "system", now).ok).toBe(true);
  });
});

describe("availableEvents", () => {
  it("lists what each side can do", () => {
    expect(availableEvents(deal(), "requester", now).sort()).toEqual(["accept", "counter", "decline"]);
    expect(availableEvents(deal(), "traveller", now)).toEqual(["withdraw"]);
    expect(availableEvents(deal({ status: "LANDED" }), "traveller", now).sort()).toEqual(["deliver", "dispute"]);
  });
});
