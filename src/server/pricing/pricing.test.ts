import { describe, expect, it } from "vitest";
import { platformFee } from "./fees";
import { estimateDuty, landedCost } from "./landedCost";
import { flagReward, median, suggestReward } from "./rewardSuggestion";

const feesOn = { feePctBp: 1000, feeMinPaise: 9_900, appliesInPhase1: true };
const feesOff = { ...feesOn, appliesInPhase1: false };

describe("platform fee", () => {
  it("is 10% of reward with a ₹99 minimum", () => {
    expect(platformFee(200_000, feesOn)).toBe(20_000);
    expect(platformFee(50_000, feesOn)).toBe(9_900);
  });
  it("is zero during the free beta", () => expect(platformFee(200_000, feesOff)).toBe(0));
});

describe("landed cost", () => {
  const base = { itemPaise: 2_000_000, rewardPaise: 200_000, indiaPricePaise: 3_000_000, allowanceLeftPaise: 7_500_000, acceptsDuty: false, duty: { rateBp: 3850, cessBp: 0 }, fees: feesOff };
  it("computes savings", () => {
    const r = landedCost(base);
    expect(r.totalPaise).toBe(2_200_000);
    expect(r.savingPaise).toBe(800_000);
    expect(r.savingPct).toBe(27);
    expect(r.cheaper).toBe(true);
    expect(r.feeWaived).toBe(true);
  });
  it("says plainly when it is not cheaper", () => {
    const r = landedCost({ ...base, indiaPricePaise: 2_100_000 });
    expect(r.cheaper).toBe(false);
    expect(r.savingPaise).toBe(-100_000);
  });
  it("without an India price there is no saving claim", () => {
    const r = landedCost({ ...base, indiaPricePaise: null });
    expect(r.cheaper).toBeNull();
    expect(r.savingPct).toBeNull();
  });
  it("estimates duty only on value above the allowance, only if the requester accepts duty", () => {
    expect(landedCost({ ...base, allowanceLeftPaise: 1_000_000 }).dutyPaise).toBe(0);
    const r = landedCost({ ...base, allowanceLeftPaise: 1_000_000, acceptsDuty: true });
    expect(r.dutyPaise).toBe(385_000);
    expect(estimateDuty(1_000_000, { rateBp: 1000, cessBp: 1000 })).toBe(110_000);
  });
  it("includes the fee when fees apply", () => {
    expect(landedCost({ ...base, fees: feesOn }).feePaise).toBe(20_000);
  });
});

describe("reward suggestion", () => {
  it("scales with value and weight, with a floor", () => {
    const small = suggestReward({ itemPaise: 100_000, weightKg: 0.1, daysToDeadline: null, corridorAcceptedRewardsPaise: [] });
    expect(small.lowPaise).toBe(30_000);
    const phone = suggestReward({ itemPaise: 8_000_000, weightKg: 0.5, daysToDeadline: null, corridorAcceptedRewardsPaise: [] });
    expect(phone.lowPaise).toBeGreaterThan(300_000);
    expect(phone.highPaise).toBeGreaterThan(phone.lowPaise);
  });
  it("urgent requests suggest more", () => {
    const calm = suggestReward({ itemPaise: 2_000_000, weightKg: 1, daysToDeadline: 30, corridorAcceptedRewardsPaise: [] });
    const rush = suggestReward({ itemPaise: 2_000_000, weightKg: 1, daysToDeadline: 2, corridorAcceptedRewardsPaise: [] });
    expect(rush.highPaise).toBeGreaterThan(calm.highPaise);
  });
  it("blends the corridor median once 5 accepted deals exist", () => {
    const four = suggestReward({ itemPaise: 2_000_000, weightKg: 1, daysToDeadline: null, corridorAcceptedRewardsPaise: [1e6, 1e6, 1e6, 1e6] });
    const five = suggestReward({ itemPaise: 2_000_000, weightKg: 1, daysToDeadline: null, corridorAcceptedRewardsPaise: [1e6, 1e6, 1e6, 1e6, 1e6] });
    expect(five.highPaise).toBeGreaterThan(four.highPaise);
  });
  it("flags unusual rewards", () => {
    const s = { lowPaise: 200_000, highPaise: 300_000 };
    expect(flagReward(50_000, s)).toBe("low");
    expect(flagReward(250_000, s)).toBe("ok");
    expect(flagReward(700_000, s)).toBe("high");
  });
  it("median", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBe(0);
  });
});
