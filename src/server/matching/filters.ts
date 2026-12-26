/**
 * Hard filters. Each is a pure function returning true when the pair may match.
 * A trip/request pair is a candidate only when every filter passes.
 */
import { addDays, compareDates, diffDays, type IsoDate } from "@/lib/dates";
import { PICKUP_MIN_DAYS } from "@/server/pickup/rules";
import type { RequestForMatch, TripForMatch } from "@/server/domain/types";

export interface FilterContext {
  today: IsoDate;
  isBlocked: (a: string, b: string) => boolean;
  sharesCircle: (a: string, b: string) => boolean;
}

export type FilterKey =
  | "corridor"
  | "pickup"
  | "destination"
  | "deadline"
  | "trip_in_future"
  | "weight"
  | "max_value"
  | "allowance"
  | "prohibited"
  | "category"
  | "same_user"
  | "blocked"
  | "visibility"
  | "status";

/** Origin country matches, or the request accepts Any country. */
export function corridorOk(t: TripForMatch, r: RequestForMatch): boolean {
  return r.fromCountry === null || r.fromCountry.toUpperCase() === t.fromCountry.toUpperCase();
}

/**
 * An already-bought item has to be collected in person: the traveller leaves from that city, has offered to do pickups,
 * shares a circle with the shopper, and still has time to go there.
 */
export function pickupOk(t: TripForMatch, r: RequestForMatch, ctx: FilterContext): boolean {
  if (r.kind !== "pickup") return true;
  if (!t.acceptsPickups || t.fromMetroId === null || t.fromMetroId !== r.pickupMetroId) return false;
  if (!ctx.sharesCircle(t.travellerId, r.requesterId)) return false;
  return diffDays(ctx.today, t.departureDate ?? addDays(t.arrivalDate, -1)) >= PICKUP_MIN_DAYS;
}

/** Destination is the same metro (aliases are normalised to a metro id when posting). */
export function destinationOk(t: TripForMatch, r: RequestForMatch): boolean {
  return t.toMetroId === r.deliverMetroId;
}

/** Trip lands on or before the needed-by date (same day passes). No deadline → ok. */
export function deadlineOk(t: TripForMatch, r: RequestForMatch): boolean {
  return r.neededBy === null || compareDates(t.arrivalDate, r.neededBy) <= 0;
}

/** Trip arrives today or later (IST). */
export function tripInFutureOk(t: TripForMatch, ctx: FilterContext): boolean {
  return compareDates(t.arrivalDate, ctx.today) >= 0;
}

export function requiredWeightKg(r: RequestForMatch): number {
  return Math.round(r.estWeightKg * r.quantity * 10) / 10;
}

/** Remaining spare weight covers the request. */
export function weightOk(t: TripForMatch, r: RequestForMatch): boolean {
  const remaining = Math.max(0, t.spareWeightKg - t.committedWeightKg);
  return remaining + 1e-9 >= requiredWeightKg(r);
}

/** Item value does not exceed the traveller's max. */
export function maxValueOk(t: TripForMatch, r: RequestForMatch): boolean {
  return r.itemValuePaise <= t.maxItemValuePaise;
}

/**
 * Remaining duty-free allowance covers the item, unless the requester accepted paying duty.
 * One new laptop rides outside the general allowance while the trip's laptop slot is free.
 */
export function allowanceOk(t: TripForMatch, r: RequestForMatch): boolean {
  if (r.acceptsDuty) return true;
  if (r.categorySlug === "laptop" && r.quantity === 1 && t.laptopSlotFree) return true;
  const remaining = t.allowancePaise - t.committedValuePaise;
  return remaining >= r.itemValuePaise;
}

export function notProhibitedOk(r: RequestForMatch): boolean {
  return r.restrictedLevel !== "prohibited";
}

/** Traveller carries this category (empty list = any category). */
export function categoryOk(t: TripForMatch, r: RequestForMatch): boolean {
  return t.categories.length === 0 || t.categories.includes(r.categorySlug);
}

export function differentUsersOk(t: TripForMatch, r: RequestForMatch): boolean {
  return t.travellerId !== r.requesterId;
}

export function notBlockedOk(t: TripForMatch, r: RequestForMatch, ctx: FilterContext): boolean {
  return !ctx.isBlocked(t.travellerId, r.requesterId);
}

/** Each side may see the other's post (circle-only posts need a shared circle). */
export function visibilityOk(t: TripForMatch, r: RequestForMatch, ctx: FilterContext): boolean {
  const share = () => ctx.sharesCircle(t.travellerId, r.requesterId);
  if (t.visibility === "circles" && !share()) return false;
  if (r.visibility === "circles" && !share()) return false;
  return true;
}

export function statusOk(t: TripForMatch, r: RequestForMatch): boolean {
  return t.status === "open" && r.status === "open";
}

/** Runs all filters in order and returns the first failure, or null when the pair passes. */
export function firstFailure(t: TripForMatch, r: RequestForMatch, ctx: FilterContext): FilterKey | null {
  if (!statusOk(t, r)) return "status";
  if (!differentUsersOk(t, r)) return "same_user";
  if (!notBlockedOk(t, r, ctx)) return "blocked";
  if (!visibilityOk(t, r, ctx)) return "visibility";
  if (!notProhibitedOk(r)) return "prohibited";
  if (!corridorOk(t, r)) return "corridor";
  if (!pickupOk(t, r, ctx)) return "pickup";
  if (!destinationOk(t, r)) return "destination";
  if (!tripInFutureOk(t, ctx)) return "trip_in_future";
  if (!deadlineOk(t, r)) return "deadline";
  if (!categoryOk(t, r)) return "category";
  if (!weightOk(t, r)) return "weight";
  if (!maxValueOk(t, r)) return "max_value";
  if (!allowanceOk(t, r)) return "allowance";
  return null;
}

export function passesHardFilters(t: TripForMatch, r: RequestForMatch, ctx: FilterContext): boolean {
  return firstFailure(t, r, ctx) === null;
}
