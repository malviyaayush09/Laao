import { describe, expect, it } from "vitest";
import { purchaseDeadline, purchaseOverdue } from "./deadline";

describe("purchase deadline", () => {
  it("is 3 days before departure", () => {
    expect(purchaseDeadline({ departureDate: "2027-01-10", arrivalDate: "2027-01-11", today: "2027-01-01" })).toBe("2027-01-07");
  });
  it("falls back to arrival", () => {
    expect(purchaseDeadline({ departureDate: null, arrivalDate: "2027-01-11", today: "2027-01-01" })).toBe("2027-01-08");
  });
  it("is never before tomorrow", () => {
    expect(purchaseDeadline({ departureDate: null, arrivalDate: "2027-01-03", today: "2027-01-01" })).toBe("2027-01-02");
  });
  it("is overdue only after the deadline day", () => {
    expect(purchaseOverdue("2027-01-07", "2027-01-07")).toBe(false);
    expect(purchaseOverdue("2027-01-07", "2027-01-08")).toBe(true);
  });
});
