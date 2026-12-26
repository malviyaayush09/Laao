import type { IsoDate } from "@/lib/dates";
import type { FxProvider } from "./types";

/** Deterministic rates for dev and tests (INR per unit). */
export const MOCK_FX: Readonly<Record<string, number>> = {
  INR: 1, USD: 85.5, GBP: 108.2, EUR: 92.4, AED: 23.28, SGD: 64.1, CAD: 61.3, AUD: 55.6, JPY: 0.56,
};

export const mockFx: FxProvider = {
  async getDailyRates() {
    return { ...MOCK_FX };
  },
};

/** The UAE dirham is pegged at 3.6725 per US dollar (Central Bank of the UAE, since 1997). The ECB doesn't publish it. */
const AED_PER_USD = 3.6725;

/** Frankfurter (ECB reference rates, free, no key). Converts base→INR quotes into INR per unit. */
export function frankfurterFx(baseUrl: string): FxProvider {
  return {
    async getDailyRates(date: IsoDate) {
      const res = await fetch(`${baseUrl}/${date}?base=INR`, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(`FX fetch failed: ${res.status}`);
      const body = (await res.json()) as { rates?: Record<string, number> };
      const out: Record<string, number> = { INR: 1 };
      for (const [quote, perInr] of Object.entries(body.rates ?? {})) {
        if (perInr > 0) out[quote] = 1 / perInr;
      }
      if (out.USD && !out.AED) out.AED = out.USD / AED_PER_USD;
      return out;
    },
  };
}
