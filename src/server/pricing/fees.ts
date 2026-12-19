import { applyBp } from "@/lib/money";

export interface FeeConfig {
  feePctBp: number; // 1000 = 10%
  feeMinPaise: number;
  appliesInPhase1: boolean; // false → "Free during beta"
}

/** Platform fee = max(pct × reward, minimum), or 0 while fees are switched off. */
export function platformFee(rewardPaise: number, cfg: FeeConfig): number {
  if (!cfg.appliesInPhase1) return 0;
  return Math.max(applyBp(rewardPaise, cfg.feePctBp), cfg.feeMinPaise);
}
