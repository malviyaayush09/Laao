/**
 * Calendar dates that users think of as days (arrival, needed-by, purchase deadline) are
 * "YYYY-MM-DD" strings in India Standard Time. Only this module converts instants to IST days.
 * IST is a fixed UTC+05:30 offset with no DST, so plain arithmetic is safe.
 */

export type IsoDate = string; // YYYY-MM-DD

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export function isIsoDate(s: string): s is IsoDate {
  if (!ISO_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** The IST calendar day of an instant. */
export function istDate(instant: Date = new Date()): IsoDate {
  return new Date(instant.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Today in IST. Pass `now` in tests. */
export function todayIst(now: Date = new Date()): IsoDate {
  return istDate(now);
}

function toUtcMidnight(d: IsoDate): number {
  if (!isIsoDate(d)) throw new Error(`Invalid date: ${d}`);
  return Date.parse(`${d}T00:00:00Z`);
}

export function addDays(d: IsoDate, days: number): IsoDate {
  return new Date(toUtcMidnight(d) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from a to b (b − a). Same day → 0. */
export function diffDays(a: IsoDate, b: IsoDate): number {
  return Math.round((toUtcMidnight(b) - toUtcMidnight(a)) / DAY_MS);
}

export function compareDates(a: IsoDate, b: IsoDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Start of an IST day as an instant (00:00 IST). */
export function istDayStart(d: IsoDate): Date {
  return new Date(toUtcMidnight(d) - IST_OFFSET_MS);
}

/** End of an IST day as an instant (23:59:59.999 IST). */
export function istDayEnd(d: IsoDate): Date {
  return new Date(toUtcMidnight(d) + DAY_MS - 1 - IST_OFFSET_MS);
}

/** "12 Jan" (adds the year when it is not the current IST year). */
export function formatDay(d: IsoDate, now: Date = new Date()): string {
  const [y, m, day] = d.split("-");
  const label = `${Number(day)} ${MONTHS[Number(m) - 1] ?? ""}`;
  return y === todayIst(now).slice(0, 4) ? label : `${label} ${y}`;
}

/** "12 Jan, 23:40" for an instant, in IST. */
export function formatInstant(iso: string | Date, now: Date = new Date()): string {
  const t = typeof iso === "string" ? new Date(iso) : iso;
  const shifted = new Date(t.getTime() + IST_OFFSET_MS).toISOString();
  return `${formatDay(shifted.slice(0, 10), now)}, ${shifted.slice(11, 16)}`;
}
