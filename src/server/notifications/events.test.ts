import { describe, expect, it } from "vitest";
import { channelsFor, groupOf } from "./events";

describe("notification channels", () => {
  it("groups events", () => {
    expect(groupOf("counter")).toBe("offer");
    expect(groupOf("landed")).toBe("deal_update");
    expect(groupOf("purchase_reminder")).toBe("reminder");
    expect(groupOf("circle_joined")).toBe("circle");
    expect(groupOf("problem")).toBe("deal_update");
  });
  it("uses defaults without prefs", () => {
    expect(channelsFor("accepted", [])).toEqual(["inapp", "push", "email"]);
    expect(channelsFor("message", [])).toEqual(["inapp", "push"]);
  });
  it("respects prefs but always keeps in-app", () => {
    const prefs = [
      { event: "deal_update", channel: "push", enabled: false },
      { event: "deal_update", channel: "inapp", enabled: false },
      { event: "deal_update", channel: "whatsapp", enabled: true },
    ];
    expect(channelsFor("accepted", prefs)).toEqual(["inapp", "email", "whatsapp"]);
  });
});
