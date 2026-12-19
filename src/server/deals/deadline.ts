import { addDays, compareDates, type IsoDate } from "@/lib/dates";

/**
 * Purchase deadline: 3 days before departure (or arrival when no departure date),
 * never earlier than tomorrow (IST).
 */
export function purchaseDeadline(input: { departureDate: IsoDate | null; arrivalDate: IsoDate; today: IsoDate }): IsoDate {
  const anchor = input.departureDate ?? input.arrivalDate;
  const target = addDays(anchor, -3);
  const min = addDays(input.today, 1);
  return compareDates(target, min) < 0 ? min : target;
}

/** True when an ACCEPTED deal has passed its purchase deadline without a receipt. */
export function purchaseOverdue(deadline: IsoDate, today: IsoDate): boolean {
  return compareDates(today, deadline) > 0;
}
