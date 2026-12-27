import { describe, expect, it } from "vitest";
import { keepInvite, returnTo } from "./return-to";

const invite = "/join/0123456789abcdef";

describe("where sign-in returns to", () => {
  it("goes back to an invite", () => {
    expect(returnTo(invite)).toBe(invite);
    expect(keepInvite("/onboarding", invite)).toBe("/onboarding?next=%2Fjoin%2F0123456789abcdef");
  });
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", `${invite}/../../x`, `${invite}?a=1`, `https://evil.example${invite}`, "/settings", "", undefined, null, [invite]])(
    "ignores %s", (next) => {
      expect(returnTo(next)).toBe("/");
      expect(keepInvite("/sign-in", next)).toBe("/sign-in");
    });
});
