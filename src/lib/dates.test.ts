import { describe, expect, it } from "vitest";
import { addDays, diffDays, formatDay, formatInstant, isIsoDate, istDate, istDayEnd, istDayStart, todayIst } from "./dates";

describe("dates (IST)", () => {
  it("maps instants to IST calendar days across the UTC midnight boundary", () => {
    expect(istDate(new Date("2026-01-11T18:29:59Z"))).toBe("2026-01-11");
    expect(istDate(new Date("2026-01-11T18:30:00Z"))).toBe("2026-01-12");
    expect(todayIst(new Date("2026-12-31T20:00:00Z"))).toBe("2027-01-01");
  });
  it("adds and diffs days", () => {
    expect(addDays("2026-02-27", 2)).toBe("2026-03-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(diffDays("2026-01-10", "2026-01-16")).toBe(6);
    expect(diffDays("2026-01-10", "2026-01-10")).toBe(0);
  });
  it("validates ISO dates", () => {
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-1-1")).toBe(false);
    expect(isIsoDate("2026-12-01")).toBe(true);
  });
  it("gives IST day bounds", () => {
    expect(istDayStart("2026-01-12").toISOString()).toBe("2026-01-11T18:30:00.000Z");
    expect(istDayEnd("2026-01-12").toISOString()).toBe("2026-01-12T18:29:59.999Z");
  });
  it("formats like 12 Jan", () => {
    const now = new Date("2026-06-01T00:00:00Z");
    expect(formatDay("2026-01-12", now)).toBe("12 Jan");
    expect(formatDay("2027-01-12", now)).toBe("12 Jan 2027");
    expect(formatInstant("2026-01-12T18:10:00Z", now)).toBe("12 Jan, 23:40");
  });
});
