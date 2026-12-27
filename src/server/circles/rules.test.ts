import { describe, expect, it } from "vitest";
import { canRemove, canStartCircle, circleReport, hasRoom, MAX_CIRCLE_MEMBERS, MAX_CIRCLES_RUN, successor, tidyName, usesReservedName, type CircleMember } from "./rules";

const m = (userId: string, role: CircleMember["role"], day: number): CircleMember => ({ userId, role, joinedAt: `2026-12-0${day}T00:00:00Z` });
const family = [m("ayush", "owner", 1), m("meera", "member", 3), m("rohan", "member", 2)];

describe("starting a circle", () => {
  it("stops at the limit", () => {
    expect(canStartCircle(MAX_CIRCLES_RUN - 1)).toBe(true);
    expect(canStartCircle(MAX_CIRCLES_RUN)).toBe(false);
  });
  it("stops new people when it's full", () => {
    expect(hasRoom(MAX_CIRCLE_MEMBERS - 1)).toBe(true);
    expect(hasRoom(MAX_CIRCLE_MEMBERS)).toBe(false);
  });
  it("tidies spaces in the name", () => expect(tidyName("  Malviya \n family ")).toBe("Malviya family"));
  it.each(["Laao Support", "LAAO", "L a a o help", "La-ao", "L@@o team", "लाओ टीम"])("keeps %s for Laao", (n) => expect(usesReservedName(n)).toBe(true));
  it.each(["Malviya family", "IIT Delhi 2019", "मालवीय परिवार", "Laos trip", "Kala Aoki fans"])("allows %s", (n) => expect(usesReservedName(n)).toBe(false));
});

describe("removing someone", () => {
  it("is for the person running it", () => {
    expect(canRemove(family, "ayush", "meera")).toBe(true);
    expect(canRemove(family, "meera", "rohan")).toBe(false);
    expect(canRemove(family, "stranger", "rohan")).toBe(false);
  });
  it("never themselves, another owner or someone who isn't in it", () => {
    expect(canRemove(family, "ayush", "ayush")).toBe(false);
    expect(canRemove(family, "ayush", "stranger")).toBe(false);
    expect(canRemove([...family, m("dev", "owner", 4)], "ayush", "dev")).toBe(false);
  });
});

describe("a report about a circle", () => {
  const id = "0b8f6d1e-1111-4222-8333-444455556666";
  it("keeps the circle and the words apart", () => {
    expect(circleReport.read(circleReport.write(id, "Selling fakes\ncircle:x"))).toEqual({ circleId: id, details: "Selling fakes\ncircle:x" });
    expect(circleReport.read(circleReport.write(id, ""))).toEqual({ circleId: id, details: "" });
  });
  it("doesn't mistake an ordinary report for one", () => { for (const d of [null, "", "circle:abc\nhello", `They said circle:${id}\n`]) expect(circleReport.read(d)).toBeNull(); });
});

describe("when the person running it leaves", () => {
  it("passes to whoever has been there longest", () => expect(successor(family, "ayush")?.userId).toBe("rohan"));
  it("changes nothing when a member leaves", () => expect(successor(family, "meera")).toBeNull());
  it("has nobody to pass to when they were alone", () => expect(successor([m("ayush", "owner", 1)], "ayush")).toBeNull());
});
