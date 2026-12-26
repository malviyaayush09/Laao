import { describe, expect, it } from "vitest";
import { collectProblem, PICKUP_MAX_PAISE, pickupProblem, totalValue } from "./rules";

const item = (rupees: number, quantity = 1) => ({ name: "AirPods", quantity, valuePaise: rupees * 100 });
const all = { opened: true, matches: true, unsealed: true, responsible: true };

describe("what may be sent", () => {
  it("accepts a listed item up to the cap", () => {
    expect(pickupProblem({ categorySlug: "electronics", items: [item(21_290)] })).toBeNull();
    expect(pickupProblem({ categorySlug: "books", items: [item(PICKUP_MAX_PAISE / 100)] })).toBeNull();
  });
  it("counts quantity towards the cap, so it can't be split to dodge it", () => {
    expect(totalValue([item(9_000, 3)])).toBe(2_700_000);
    expect(pickupProblem({ categorySlug: "electronics", items: [item(9_000, 3)] })).toBe("over_cap");
    expect(pickupProblem({ categorySlug: "electronics", items: [item(15_000), item(12_000)] })).toBe("over_cap");
  });
  it("refuses medicine-like and vague categories, and empty or endless lists", () => {
    for (const c of ["supplements", "cosmetics", "food", "other", "medicine"]) expect(pickupProblem({ categorySlug: c, items: [item(100)] })).toBe("category");
    expect(pickupProblem({ categorySlug: "books", items: [] })).toBe("no_items");
    expect(pickupProblem({ categorySlug: "books", items: Array.from({ length: 6 }, () => item(100)) })).toBe("too_many_items");
  });
});

describe("before the pickup code is accepted", () => {
  it("needs the address, every check and two photos", () => {
    expect(collectProblem({ hasAddress: true, checks: all, photos: 2 })).toBeNull();
    expect(collectProblem({ hasAddress: false, checks: all, photos: 2 })).toBe("no_address");
    expect(collectProblem({ hasAddress: true, checks: { ...all, opened: false }, photos: 2 })).toBe("checks");
    expect(collectProblem({ hasAddress: true, checks: {}, photos: 2 })).toBe("checks");
    expect(collectProblem({ hasAddress: true, checks: all, photos: 1 })).toBe("photos");
  });
});
