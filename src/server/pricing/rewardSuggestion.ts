/**
 * Rule-based reward suggestion.
 * base = value-banded % of item value + ₹300 per kg, × urgency multiplier,
 * blended 50/50 with the corridor median of accepted rewards when at least 5 exist.
 * Range = base × [0.8, 1.25], rounded to ₹50, minimum ₹300.
 */

export interface RewardSuggestionInput {
  itemPaise: number;
  weightKg: number;
  daysToDeadline: number | null;
  corridorAcceptedRewardsPaise: number[];
}

export interface RewardSuggestion {
  lowPaise: number;
  highPaise: number;
}

export type RewardFlag = "low" | "ok" | "high";

const MIN_REWARD_PAISE = 30_000;
const PER_KG_PAISE = 30_000;

function valuePct(itemPaise: number): number {
  const rupees = itemPaise / 100;
  if (rupees <= 10_000) return 0.12;
  if (rupees <= 50_000) return 0.08;
  if (rupees <= 1_00_000) return 0.06;
  return 0.05;
}

function urgency(days: number | null): number {
  if (days === null) return 1;
  if (days <= 3) return 1.3;
  if (days <= 7) return 1.15;
  return 1;
}

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  if (s.length === 0) return 0;
  return s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
}

const round50 = (paise: number) => Math.round(paise / 5_000) * 5_000;

export function suggestReward(i: RewardSuggestionInput): RewardSuggestion {
  let base = (i.itemPaise * valuePct(i.itemPaise) + Math.max(0, i.weightKg) * PER_KG_PAISE) * urgency(i.daysToDeadline);
  if (i.corridorAcceptedRewardsPaise.length >= 5) base = (base + median(i.corridorAcceptedRewardsPaise)) / 2;
  const low = Math.max(MIN_REWARD_PAISE, round50(base * 0.8));
  const high = Math.max(low + 5_000, round50(base * 1.25));
  return { lowPaise: low, highPaise: high };
}

/** Flag rewards well outside the suggested range (half the low, or 2× the high). */
export function flagReward(rewardPaise: number, s: RewardSuggestion): RewardFlag {
  if (rewardPaise < s.lowPaise * 0.5) return "low";
  if (rewardPaise > s.highPaise * 2) return "high";
  return "ok";
}
