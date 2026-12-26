import { describe, expect, it } from "vitest";
import type { RequestForMatch, TripForMatch } from "@/server/domain/types";
import {
  allowanceOk, categoryOk, corridorOk, deadlineOk, destinationOk, differentUsersOk, firstFailure,
  maxValueOk, notBlockedOk, notProhibitedOk, pickupOk, passesHardFilters, statusOk, tripInFutureOk, visibilityOk, weightOk,
  type FilterContext,
} from "./filters";

const BLR = "metro-blr";
const trip = (o: Partial<TripForMatch> = {}): TripForMatch => ({
  id: "t1", travellerId: "trav", fromCountry: "US", fromMetroId: "san-francisco", acceptsPickups: false, departureDate: null, toMetroId: BLR, arrivalDate: "2027-01-10",
  spareWeightKg: 5, committedWeightKg: 0, maxItemValuePaise: 20_000_000, categories: [],
  allowancePaise: 7_500_000, committedValuePaise: 0, laptopSlotFree: true, handoverOptions: ["meetup"],
  visibility: "public", status: "open", ...o,
});
const req = (o: Partial<RequestForMatch> = {}): RequestForMatch => ({
  id: "r1", requesterId: "shop", fromCountry: "US", kind: "buy", pickupMetroId: null, deliverMetroId: BLR, neededBy: "2027-01-20",
  estWeightKg: 0.5, quantity: 1, itemValuePaise: 2_500_000, rewardPaise: 200_000, acceptsDuty: false,
  restrictedLevel: "none", categorySlug: "electronics", visibility: "public", status: "open", ...o,
});
const ctx = (o: Partial<FilterContext> = {}): FilterContext => ({
  today: "2027-01-01", isBlocked: () => false, sharesCircle: () => false, ...o,
});

describe("corridor filter", () => {
  it("matches same origin country, case-insensitive", () => {
    expect(corridorOk(trip(), req())).toBe(true);
    expect(corridorOk(trip({ fromCountry: "us" }), req({ fromCountry: "US" }))).toBe(true);
  });
  it("rejects a different origin", () => expect(corridorOk(trip({ fromCountry: "GB" }), req())).toBe(false));
  it("Any country (null) matches every origin", () => {
    expect(corridorOk(trip({ fromCountry: "AE" }), req({ fromCountry: null }))).toBe(true);
  });
});

describe("pickup filter", () => {
  const box = (o: Partial<RequestForMatch> = {}) => req({ kind: "pickup", pickupMetroId: "san-francisco", visibility: "circles", ...o });
  const willing = (o: Partial<TripForMatch> = {}) => trip({ acceptsPickups: true, arrivalDate: "2027-01-10", ...o });
  const circle = ctx({ sharesCircle: () => true });
  it("matches someone leaving from the same city who offered", () => expect(firstFailure(willing(), box(), circle)).toBeNull());
  it("the same country is not enough: New York can't collect in San Francisco", () => {
    expect(firstFailure(willing({ fromMetroId: "new-york" }), box(), circle)).toBe("pickup");
    expect(pickupOk(willing({ fromMetroId: null }), box(), circle)).toBe(false);
  });
  it("needs the traveller to opt in and share a circle", () => {
    expect(pickupOk(willing({ acceptsPickups: false }), box(), circle)).toBe(false);
    expect(pickupOk(willing(), box(), ctx())).toBe(false);
  });
  it("leaves at least 3 days to collect, counted from departure", () => {
    expect(pickupOk(willing({ departureDate: "2027-01-04" }), box(), circle)).toBe(true);
    expect(pickupOk(willing({ departureDate: "2027-01-03" }), box(), circle)).toBe(false);
    expect(pickupOk(willing({ arrivalDate: "2027-01-04" }), box(), circle)).toBe(false); // departs the day before landing
  });
  it("doesn't touch ordinary requests", () => expect(pickupOk(trip(), req(), ctx())).toBe(true));
});

describe("destination filter (metro + aliases)", () => {
  it("same metro id matches (Bengaluru = Bangalore = BLR are one metro)", () => {
    expect(destinationOk(trip({ toMetroId: BLR }), req({ deliverMetroId: BLR }))).toBe(true);
  });
  it("different metro rejects", () => expect(destinationOk(trip(), req({ deliverMetroId: "metro-del" }))).toBe(false));
});

describe("deadline filter (IST calendar dates)", () => {
  it("arrival before deadline passes", () => expect(deadlineOk(trip(), req())).toBe(true));
  it("same-day deadline passes", () => {
    expect(deadlineOk(trip({ arrivalDate: "2027-01-20" }), req({ neededBy: "2027-01-20" }))).toBe(true);
  });
  it("arrival one day after deadline fails", () => {
    expect(deadlineOk(trip({ arrivalDate: "2027-01-21" }), req({ neededBy: "2027-01-20" }))).toBe(false);
  });
  it("no deadline passes", () => expect(deadlineOk(trip({ arrivalDate: "2030-01-01" }), req({ neededBy: null }))).toBe(true));
});

describe("trip in future", () => {
  it("arrival today (IST) passes", () => expect(tripInFutureOk(trip({ arrivalDate: "2027-01-01" }), ctx())).toBe(true));
  it("arrival yesterday fails", () => expect(tripInFutureOk(trip({ arrivalDate: "2026-12-31" }), ctx())).toBe(false));
});

describe("weight filter", () => {
  it("uses weight × quantity", () => {
    expect(weightOk(trip({ spareWeightKg: 1 }), req({ estWeightKg: 0.5, quantity: 2 }))).toBe(true);
    expect(weightOk(trip({ spareWeightKg: 1 }), req({ estWeightKg: 0.5, quantity: 3 }))).toBe(false);
  });
  it("subtracts weight already committed", () => {
    expect(weightOk(trip({ spareWeightKg: 5, committedWeightKg: 4.8 }), req({ estWeightKg: 0.5 }))).toBe(false);
  });
  it("exact fit passes despite float error", () => {
    expect(weightOk(trip({ spareWeightKg: 0.3 }), req({ estWeightKg: 0.1, quantity: 3 }))).toBe(true);
  });
});

describe("max item value", () => {
  it("equal to max passes, above fails", () => {
    expect(maxValueOk(trip({ maxItemValuePaise: 2_500_000 }), req())).toBe(true);
    expect(maxValueOk(trip({ maxItemValuePaise: 2_499_999 }), req())).toBe(false);
  });
});

describe("allowance filter", () => {
  it("fits within remaining allowance", () => expect(allowanceOk(trip(), req())).toBe(true));
  it("exactly exhausting the allowance passes", () => {
    expect(allowanceOk(trip({ committedValuePaise: 5_000_000 }), req({ itemValuePaise: 2_500_000 }))).toBe(true);
  });
  it("allowance exhausted fails", () => {
    expect(allowanceOk(trip({ committedValuePaise: 7_000_000 }), req({ itemValuePaise: 2_500_000 }))).toBe(false);
  });
  it("requester accepting duty bypasses allowance", () => {
    expect(allowanceOk(trip({ committedValuePaise: 7_500_000 }), req({ acceptsDuty: true }))).toBe(true);
  });
  it("foreign-tourist allowance is smaller", () => {
    expect(allowanceOk(trip({ allowancePaise: 2_500_000 }), req({ itemValuePaise: 3_000_000 }))).toBe(false);
  });
  it("one laptop uses the separate laptop slot", () => {
    const laptop = req({ categorySlug: "laptop", itemValuePaise: 15_000_000 });
    expect(allowanceOk(trip({ laptopSlotFree: true }), laptop)).toBe(true);
    expect(allowanceOk(trip({ laptopSlotFree: false }), laptop)).toBe(false);
    expect(allowanceOk(trip({ laptopSlotFree: true }), { ...laptop, quantity: 2 })).toBe(false);
  });
});

describe("prohibited and category", () => {
  it("prohibited items never match; restricted may", () => {
    expect(notProhibitedOk(req({ restrictedLevel: "prohibited" }))).toBe(false);
    expect(notProhibitedOk(req({ restrictedLevel: "restricted" }))).toBe(true);
  });
  it("empty category list means any", () => expect(categoryOk(trip({ categories: [] }), req())).toBe(true));
  it("category must be in the list", () => {
    expect(categoryOk(trip({ categories: ["clothing"] }), req())).toBe(false);
    expect(categoryOk(trip({ categories: ["clothing", "electronics"] }), req())).toBe(true);
  });
});

describe("parties", () => {
  it("same user never matches", () => expect(differentUsersOk(trip({ travellerId: "u" }), req({ requesterId: "u" }))).toBe(false));
  it("blocked in either direction fails", () => {
    const c = ctx({ isBlocked: (a, b) => (a === "shop" && b === "trav") || (a === "trav" && b === "shop") });
    expect(notBlockedOk(trip(), req(), c)).toBe(false);
  });
  it("circle-only posts need a shared circle", () => {
    expect(visibilityOk(trip({ visibility: "circles" }), req(), ctx())).toBe(false);
    expect(visibilityOk(trip(), req({ visibility: "circles" }), ctx())).toBe(false);
    expect(visibilityOk(trip({ visibility: "circles" }), req(), ctx({ sharesCircle: () => true }))).toBe(true);
  });
  it("only open posts match", () => {
    expect(statusOk(trip({ status: "full" }), req())).toBe(false);
    expect(statusOk(trip(), req({ status: "matched" }))).toBe(false);
  });
});

describe("firstFailure", () => {
  it("returns null for a good pair", () => {
    expect(firstFailure(trip(), req(), ctx())).toBeNull();
    expect(passesHardFilters(trip(), req(), ctx())).toBe(true);
  });
  it("names the failing filter", () => {
    expect(firstFailure(trip({ fromCountry: "GB" }), req(), ctx())).toBe("corridor");
    expect(firstFailure(trip({ arrivalDate: "2027-01-25" }), req(), ctx())).toBe("deadline");
    expect(firstFailure(trip({ committedValuePaise: 7_400_000 }), req(), ctx())).toBe("allowance");
  });
});
