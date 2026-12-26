/**
 * Safety rules for "pick up and bring". They protect the traveller, who answers for everything in their bag.
 * Product rules, not law: see docs/proposals/pickup-and-bring.md and LEGAL_TODO #13.
 */

export const PICKUP_MAX_PAISE = 2_500_000; // ₹25,000 in total, until payments can be held
export const PICKUP_MAX_ITEMS = 5;
export const PICKUP_MIN_PHOTOS = 2;
export const PICKUP_MAX_PHOTOS = 6;
export const PICKUP_MIN_DAYS = 3;
/** Things that can be opened and recognised. No medicine, supplements, food, cosmetics, liquids or "other". */
export const PICKUP_CATEGORIES: readonly string[] = ["electronics", "phone", "laptop", "watch", "clothing", "shoes", "books", "toys", "baby"];

/** What the traveller confirms, item in hand, before the pickup code is accepted. */
export const PICKUP_CHECKS = ["opened", "matches", "unsealed", "responsible"] as const;
export type PickupCheck = (typeof PICKUP_CHECKS)[number];
export const REFUSE_REASONS = ["not_as_listed", "sealed", "nobody_there", "uneasy"] as const;
export type RefuseReason = (typeof REFUSE_REASONS)[number];

export interface PickupItem { name: string; quantity: number; valuePaise: number }
export type PickupProblem = "no_items" | "too_many_items" | "over_cap" | "category";

export const totalValue = (items: readonly PickupItem[]): number => items.reduce((sum, i) => sum + i.valuePaise * i.quantity, 0);

export function pickupProblem(r: { categorySlug: string; items: readonly PickupItem[] }): PickupProblem | null {
  if (!PICKUP_CATEGORIES.includes(r.categorySlug)) return "category";
  if (r.items.length === 0) return "no_items";
  if (r.items.length > PICKUP_MAX_ITEMS) return "too_many_items";
  if (totalValue(r.items) > PICKUP_MAX_PAISE) return "over_cap";
  return null;
}

/** Everything that must be true before the code can turn "accepted" into "collected". */
export function collectProblem(p: { hasAddress: boolean; checks: Partial<Record<PickupCheck, boolean>>; photos: number }): "no_address" | "checks" | "photos" | null {
  if (!p.hasAddress) return "no_address";
  if (!PICKUP_CHECKS.every((c) => p.checks[c] === true)) return "checks";
  if (p.photos < PICKUP_MIN_PHOTOS) return "photos";
  return null;
}
