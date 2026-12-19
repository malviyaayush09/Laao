import { applyBp } from "@/lib/money";
import { type FeeConfig, platformFee } from "./fees";

export interface DutyRate {
  rateBp: number; // e.g. 3850 = 38.5% (placeholder, needs_verification)
  cessBp: number;
}

export interface LandedCostInput {
  itemPaise: number;
  rewardPaise: number;
  indiaPricePaise: number | null;
  /** Free allowance left for this item; duty is estimated only on the value above it. */
  allowanceLeftPaise: number;
  acceptsDuty: boolean;
  duty: DutyRate | null;
  fees: FeeConfig;
}

export interface LandedCost {
  itemPaise: number;
  rewardPaise: number;
  feePaise: number;
  feeWaived: boolean;
  dutyPaise: number;
  totalPaise: number;
  indiaPricePaise: number | null;
  /** Positive = cheaper than India. null when no India price was given. */
  savingPaise: number | null;
  savingPct: number | null;
  cheaper: boolean | null;
}

export function estimateDuty(dutiableValuePaise: number, duty: DutyRate | null): number {
  if (!duty || dutiableValuePaise <= 0) return 0;
  const base = applyBp(dutiableValuePaise, duty.rateBp);
  return base + applyBp(base, duty.cessBp);
}

export function landedCost(i: LandedCostInput): LandedCost {
  const feePaise = platformFee(i.rewardPaise, i.fees);
  const over = Math.max(0, i.itemPaise - Math.max(0, i.allowanceLeftPaise));
  const dutyPaise = i.acceptsDuty ? estimateDuty(over, i.duty) : 0;
  const totalPaise = i.itemPaise + i.rewardPaise + feePaise + dutyPaise;
  let savingPaise: number | null = null;
  let savingPct: number | null = null;
  let cheaper: boolean | null = null;
  if (i.indiaPricePaise !== null && i.indiaPricePaise > 0) {
    savingPaise = i.indiaPricePaise - totalPaise;
    savingPct = Math.round((savingPaise / i.indiaPricePaise) * 100);
    cheaper = savingPaise > 0;
  }
  return {
    itemPaise: i.itemPaise, rewardPaise: i.rewardPaise, feePaise, feeWaived: !i.fees.appliesInPhase1,
    dutyPaise, totalPaise, indiaPricePaise: i.indiaPricePaise, savingPaise, savingPct, cheaper,
  };
}
