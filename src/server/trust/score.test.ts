import { describe, expect, it } from "vitest";
import { computeTrust, type TrustInputs } from "./score";

const none: TrustInputs = {
  phoneVerified: false, emailVerified: false, idVerified: false, circleMember: false, flightVerified: false,
  dealsCompleted: 0, avgRating: null, ratingCount: 0, onTimePurchaseRate: null, purchasesCounted: 0,
  accountAgeDays: 0, disputesLost: 0, cancellationsAfterAccept180d: 0,
};

describe("trust score v1", () => {
  it("starts at 10 and lists what raises it", () => {
    const t = computeTrust(none);
    expect(t.score).toBe(10);
    expect(t.improve.map((l) => l.key)).toContain("id_verified");
  });
  it("adds verifications and caps deals at +21", () => {
    const t = computeTrust({ ...none, phoneVerified: true, emailVerified: true, circleMember: true, dealsCompleted: 10 });
    expect(t.score).toBe(10 + 10 + 5 + 10 + 21);
    expect(t.breakdown).toContainEqual({ key: "deals_completed", points: 21 });
  });
  it("needs 3 ratings before ratings count", () => {
    expect(computeTrust({ ...none, avgRating: 5, ratingCount: 2 }).score).toBe(10);
    expect(computeTrust({ ...none, avgRating: 4.6, ratingCount: 3 }).score).toBe(20);
    expect(computeTrust({ ...none, avgRating: 4.2, ratingCount: 3 }).score).toBe(15);
    expect(computeTrust({ ...none, avgRating: 2.5, ratingCount: 5 }).score).toBe(0);
  });
  it("penalises lost disputes and cancellations, clamped at 0", () => {
    expect(computeTrust({ ...none, phoneVerified: true, cancellationsAfterAccept180d: 1 }).score).toBe(15);
    expect(computeTrust({ ...none, disputesLost: 2 }).score).toBe(0);
  });
  it("is clamped at 100", () => {
    const max = computeTrust({
      ...none, phoneVerified: true, emailVerified: true, idVerified: true, circleMember: true, flightVerified: true,
      dealsCompleted: 20, avgRating: 5, ratingCount: 20, onTimePurchaseRate: 1, purchasesCounted: 10, accountAgeDays: 400,
    });
    expect(max.score).toBe(96);
    expect(computeTrust({ ...none, phoneVerified: true, emailVerified: true, idVerified: true, circleMember: true, flightVerified: true, dealsCompleted: 20, avgRating: 5, ratingCount: 20, onTimePurchaseRate: 1, purchasesCounted: 10, accountAgeDays: 400 }).score).toBeLessThanOrEqual(100);
  });
  it("on-time bonus needs 3 purchases at ≥90%", () => {
    expect(computeTrust({ ...none, onTimePurchaseRate: 1, purchasesCounted: 2 }).score).toBe(10);
    expect(computeTrust({ ...none, onTimePurchaseRate: 0.9, purchasesCounted: 3 }).score).toBe(15);
  });
});
