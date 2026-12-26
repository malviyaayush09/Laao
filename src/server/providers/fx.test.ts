import { afterEach, describe, expect, it, vi } from "vitest";
import { frankfurterFx, MOCK_FX } from "./fx";

afterEach(() => vi.unstubAllGlobals());

describe("live exchange rates", () => {
  it("covers every launch currency, deriving AED from its dollar peg", async () => {
    // Shape of a real response on 24 Dec 2026: no AED.
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ base: "INR", rates: { AUD: 0.016519, CAD: 0.015463, EUR: 0.010065, GBP: 0.0084266, SGD: 0.013985, USD: 0.010765 } })));
    const rates = await frankfurterFx("https://fx.example").getDailyRates("2026-12-24");
    for (const c of Object.keys(MOCK_FX).filter((x) => x !== "JPY")) expect(rates[c], c).toBeGreaterThan(0);
    expect(rates.USD).toBeCloseTo(92.89, 1);
    expect(rates.AED).toBeCloseTo(25.29, 1);
  });
});
