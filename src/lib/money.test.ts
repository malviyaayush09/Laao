import { describe, expect, it } from "vitest";
import { applyBp, convertToPaise, formatInr, groupIndian, parseRupees, toMinor } from "./money";

describe("money", () => {
  it("groups the Indian way", () => {
    expect(groupIndian("100")).toBe("100");
    expect(groupIndian("1000")).toBe("1,000");
    expect(groupIndian("110000")).toBe("1,10,000");
    expect(groupIndian("12345678")).toBe("1,23,45,678");
  });
  it("formats paise as rupees", () => {
    expect(formatInr(11_000_000)).toBe("₹1,10,000");
    expect(formatInr(0)).toBe("₹0");
    expect(formatInr(9_950, { showPaise: true })).toBe("₹99.50");
    expect(formatInr(-150_000)).toBe("−₹1,500");
  });
  it("parses typed rupees", () => {
    expect(parseRupees("1,10,000")).toBe(11_000_000);
    expect(parseRupees("₹ 99.5")).toBe(9_950);
    expect(parseRupees("abc")).toBeNull();
    expect(parseRupees("1.234")).toBeNull();
  });
  it("converts foreign minor units, rounding up to whole rupees", () => {
    expect(toMinor(249.99, "USD")).toBe(24_999);
    expect(convertToPaise(24_999, "USD", 85.5)).toBe(2_137_500); // 21374.1 → 21375
    expect(convertToPaise(5_000, "INR", 1)).toBe(5_000);
    expect(convertToPaise(1000, "JPY", 0.56)).toBe(56_000);
  });
  it("applies basis points", () => {
    expect(applyBp(200_000, 1000)).toBe(20_000);
  });
});
