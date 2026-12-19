/**
 * Money helpers. All INR amounts are integer paise (1 ₹ = 100 paise); foreign prices are
 * integer minor units plus an ISO currency code. Never use floats for stored money.
 */

export type Paise = number;

export const CURRENCY_MINOR_DIGITS: Readonly<Record<string, number>> = {
  INR: 2, USD: 2, GBP: 2, EUR: 2, AED: 2, SGD: 2, CAD: 2, AUD: 2, JPY: 0,
};

export function minorDigits(currency: string): number {
  return CURRENCY_MINOR_DIGITS[currency.toUpperCase()] ?? 2;
}

/** Group an integer string the Indian way: 1,10,000 / 12,34,567. */
export function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3);
  return `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last3}`;
}

/**
 * Format paise as rupees: 11000000 → "₹1,10,000". Paise are shown only when non-zero
 * and `showPaise` is set (prices are whole rupees almost everywhere in the UI).
 */
export function formatInr(paise: Paise, opts: { showPaise?: boolean } = {}): string {
  if (!Number.isFinite(paise)) return "₹—";
  const negative = paise < 0;
  const abs = Math.round(Math.abs(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  let out = `₹${groupIndian(String(rupees))}`;
  if (opts.showPaise && rem !== 0) out += `.${String(rem).padStart(2, "0")}`;
  return negative ? `−${out}` : out;
}

/** Whole rupees → paise. */
export function rupeesToPaise(rupees: number): Paise {
  return Math.round(rupees * 100);
}

/** "1,10,000" or "110000.50" typed by a user → paise. Returns null for invalid input. */
export function parseRupees(input: string): Paise | null {
  const cleaned = input.replace(/[₹,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

/** Decimal amount in a currency (e.g. 249.99 USD) → integer minor units. */
export function toMinor(amount: number, currency: string): number {
  return Math.round(amount * 10 ** minorDigits(currency));
}

export function fromMinor(minor: number, currency: string): number {
  return minor / 10 ** minorDigits(currency);
}

/**
 * Convert a foreign price to paise using a rate expressed as INR per 1 unit of `currency`.
 * Result is rounded up to the next whole rupee so estimates never understate cost.
 */
export function convertToPaise(minor: number, currency: string, inrPerUnit: number): Paise {
  if (currency.toUpperCase() === "INR") return minor;
  const units = fromMinor(minor, currency);
  const paise = units * inrPerUnit * 100;
  return Math.ceil(paise / 100) * 100;
}

export function formatForeign(minor: number, currency: string): string {
  const digits = minorDigits(currency);
  const value = fromMinor(minor, currency);
  return `${currency.toUpperCase()} ${value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** Integer basis points (1000 = 10%) applied to paise, rounded to the nearest paisa. */
export function applyBp(paise: Paise, bp: number): Paise {
  return Math.round((paise * bp) / 10_000);
}
