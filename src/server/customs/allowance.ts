/** Customs allowance meter for one trip. Values come from customs_rules (needs_verification). */

export interface AllowanceMeter {
  allowancePaise: number;
  usedPaise: number;
  leftPaise: number;
  pctUsed: number; // 0–100+
  laptopSlotUsed: boolean;
}

export interface AcceptedItem {
  itemValuePaise: number;
  categorySlug: string;
  quantity: number;
}

/**
 * The first single laptop rides in the separate laptop slot; everything else counts against
 * the general allowance. Allowances cannot be pooled, so the meter is per traveller per trip.
 */
export function allowanceMeter(allowancePaise: number, accepted: AcceptedItem[]): AllowanceMeter {
  let laptopSlotUsed = false;
  let usedPaise = 0;
  for (const item of accepted) {
    if (!laptopSlotUsed && item.categorySlug === "laptop" && item.quantity === 1) {
      laptopSlotUsed = true;
      continue;
    }
    usedPaise += item.itemValuePaise;
  }
  const leftPaise = allowancePaise - usedPaise;
  const pctUsed = allowancePaise > 0 ? Math.round((usedPaise / allowancePaise) * 100) : 100;
  return { allowancePaise, usedPaise, leftPaise, pctUsed, laptopSlotUsed };
}

export type AllowanceWarning = "none" | "near" | "over";

/** Would accepting this item push the traveller over (or within 10% of) the allowance? */
export function allowanceWarning(meter: AllowanceMeter, item: AcceptedItem): AllowanceWarning {
  if (item.categorySlug === "laptop" && item.quantity === 1 && !meter.laptopSlotUsed) return "none";
  const after = meter.usedPaise + item.itemValuePaise;
  if (after > meter.allowancePaise) return "over";
  if (after > meter.allowancePaise * 0.9) return "near";
  return "none";
}
