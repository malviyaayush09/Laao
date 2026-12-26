import { describe, expect, it } from "vitest";
import type { PartyStats, RequestForMatch, TripForMatch } from "@/server/domain/types";
import { scoreMatch } from "./score";
import { computeMatches, shouldNotifyMatch } from "./run";

const trip: TripForMatch = {
  id: "t1", travellerId: "trav", fromCountry: "US", fromMetroId: "san-francisco", acceptsPickups: false, departureDate: null, toMetroId: "blr", arrivalDate: "2027-01-10",
  spareWeightKg: 5, committedWeightKg: 0, maxItemValuePaise: 20_000_000, categories: [],
  allowancePaise: 7_500_000, committedValuePaise: 0, laptopSlotFree: true, handoverOptions: ["meetup"],
  visibility: "public", status: "open",
};
const request: RequestForMatch = {
  id: "r1", requesterId: "shop", fromCountry: "US", kind: "buy", pickupMetroId: null, deliverMetroId: "blr", neededBy: "2027-01-16",
  estWeightKg: 0.5, quantity: 1, itemValuePaise: 2_500_000, rewardPaise: 200_000, acceptsDuty: false,
  restrictedLevel: "none", categorySlug: "electronics", visibility: "public", status: "open",
};
const stats = (o: Partial<PartyStats> = {}): PartyStats => ({
  userId: "x", trustScore: 50, dealsCompleted: 0, responseRate: null, idVerified: false, ...o,
});

describe("scoreMatch", () => {
  it("is within 0–100 and gives plain reasons", () => {
    const r = scoreMatch({ trip, request, traveller: stats({ idVerified: true, dealsCompleted: 3 }), requester: stats(), sharesCircle: false });
    expect(r.score).toBeGreaterThan(0);
    expect(r.score).toBeLessThanOrEqual(100);
    expect(r.reasons).toEqual([
      { key: "same_route" },
      { key: "lands_before", params: { days: 6 } },
      { key: "id_verified" },
      { key: "deals_done", params: { count: 3 } },
      { key: "good_reward" },
    ]);
  });
  it("rewards trust and circles", () => {
    const low = scoreMatch({ trip, request, traveller: stats({ trustScore: 10 }), requester: stats(), sharesCircle: false });
    const high = scoreMatch({ trip, request, traveller: stats({ trustScore: 90 }), requester: stats(), sharesCircle: true });
    expect(high.score).toBeGreaterThan(low.score);
    expect(high.reasons).toContainEqual({ key: "shared_circle" });
  });
  it("same-day deadline says so", () => {
    const r = scoreMatch({ trip, request: { ...request, neededBy: "2027-01-10" }, traveller: stats(), requester: stats(), sharesCircle: false });
    expect(r.reasons).toContainEqual({ key: "lands_on_deadline" });
  });
  it("Any-country request gets the any reason", () => {
    const r = scoreMatch({ trip, request: { ...request, fromCountry: null }, traveller: stats(), requester: stats(), sharesCircle: false });
    expect(r.reasons[0]).toEqual({ key: "any_country" });
  });
});

describe("computeMatches", () => {
  const ctx = { today: "2027-01-01", isBlocked: () => false, sharesCircle: () => false };
  it("drops failing pairs and ranks by score", () => {
    const rich = { ...request, id: "r2", rewardPaise: 600_000 };
    const wrongCity = { ...request, id: "r3", deliverMetroId: "del" };
    const cheap = { ...request, rewardPaise: 20_000 };
    const out = computeMatches([trip], [{ ...cheap, id: "r1" }, rich, wrongCity], new Map(), ctx);
    expect(out.map((m) => m.requestId)).toEqual(["r2", "r1"]);
  });
});

describe("shouldNotifyMatch (dedupe)", () => {
  const base = { today: "2027-01-01", daysToDeadline: 30, rewardPaise: 100_000, suggestedHighPaise: 100_000 };
  it("first notification of the day goes out", () => expect(shouldNotifyMatch({ ...base, lastNotifiedDay: null })).toBe(true));
  it("second one the same day is suppressed", () => expect(shouldNotifyMatch({ ...base, lastNotifiedDay: "2027-01-01" })).toBe(false));
  it("urgent requests bypass dedupe", () => {
    expect(shouldNotifyMatch({ ...base, lastNotifiedDay: "2027-01-01", daysToDeadline: 5 })).toBe(true);
  });
  it("high rewards bypass dedupe", () => {
    expect(shouldNotifyMatch({ ...base, lastNotifiedDay: "2027-01-01", rewardPaise: 150_000 })).toBe(true);
  });
});
