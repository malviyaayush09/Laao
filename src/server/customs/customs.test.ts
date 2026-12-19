import { describe, expect, it } from "vitest";
import { allowanceMeter, allowanceWarning } from "./allowance";
import { checkRestricted, type RestrictedRule } from "./restricted";

describe("allowance meter", () => {
  it("sums accepted items", () => {
    const m = allowanceMeter(7_500_000, [{ itemValuePaise: 2_000_000, categorySlug: "electronics", quantity: 1 }]);
    expect(m).toMatchObject({ usedPaise: 2_000_000, leftPaise: 5_500_000, pctUsed: 27, laptopSlotUsed: false });
  });
  it("puts the first single laptop in its own slot", () => {
    const m = allowanceMeter(7_500_000, [
      { itemValuePaise: 15_000_000, categorySlug: "laptop", quantity: 1 },
      { itemValuePaise: 9_000_000, categorySlug: "laptop", quantity: 1 },
    ]);
    expect(m.laptopSlotUsed).toBe(true);
    expect(m.usedPaise).toBe(9_000_000);
    expect(m.leftPaise).toBe(-1_500_000);
  });
  it("warns before going over", () => {
    const m = allowanceMeter(7_500_000, [{ itemValuePaise: 6_000_000, categorySlug: "watch", quantity: 1 }]);
    expect(allowanceWarning(m, { itemValuePaise: 1_000_000, categorySlug: "x", quantity: 1 })).toBe("near");
    expect(allowanceWarning(m, { itemValuePaise: 2_000_000, categorySlug: "x", quantity: 1 })).toBe("over");
    expect(allowanceWarning(m, { itemValuePaise: 100_000, categorySlug: "x", quantity: 1 })).toBe("none");
    expect(allowanceWarning(m, { itemValuePaise: 20_000_000, categorySlug: "laptop", quantity: 1 })).toBe("none");
  });
});

describe("restricted items", () => {
  const rules: RestrictedRule[] = [
    { id: "1", pattern: "drone", categorySlug: null, level: "restricted", reasonKey: "drones" },
    { id: "2", pattern: "/\\b(gold|silver)\\s+(bar|biscuit|coin)s?\\b/", categorySlug: null, level: "restricted", reasonKey: "bullion" },
    { id: "3", pattern: "e-cigarette", categorySlug: null, level: "prohibited", reasonKey: "ecig" },
    { id: "4", pattern: "*", categorySlug: "weapons", level: "prohibited", reasonKey: "weapons" },
  ];
  it("matches keywords as whole words, case-insensitively", () => {
    expect(checkRestricted({ text: "DJI Mini 4 Pro Drone", categorySlug: "electronics" }, rules).level).toBe("restricted");
    expect(checkRestricted({ text: "Androne toy", categorySlug: "toys" }, rules).level).toBe("none");
  });
  it("supports regex patterns", () => {
    expect(checkRestricted({ text: "24k gold coins", categorySlug: "other" }, rules).level).toBe("restricted");
  });
  it("prohibited wins over restricted", () => {
    const r = checkRestricted({ text: "drone and e-cigarette", categorySlug: "other" }, rules);
    expect(r.level).toBe("prohibited");
    expect(r.matches).toHaveLength(2);
  });
  it("whole categories can be blocked", () => {
    expect(checkRestricted({ text: "anything", categorySlug: "weapons" }, rules).level).toBe("prohibited");
  });
  it("clean items pass", () => {
    expect(checkRestricted({ text: "AirPods Pro 3", categorySlug: "electronics" }, rules)).toEqual({ level: "none", matches: [] });
  });
});
