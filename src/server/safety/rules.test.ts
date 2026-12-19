import { describe, expect, it } from "vitest";
import { isLookalikeDomain, scanMessage } from "./rules";

const locked = { contactsUnlocked: false };
const open = { contactsUnlocked: true };

describe("chat safety rules", () => {
  it.each([
    "Please pay advance before I buy",
    "Can you send the money first?",
    "advance de do bhai",
    "pehle payment karo",
    "पहले पैसे भेजो",
    "Just a small token amount",
  ])("flags advance-payment pressure: %s", (msg) => {
    expect(scanMessage(msg, open).flags).toContain("advance_payment");
  });
  it.each(["send to my friend's account", "mere bhai ka nahi, mera dost account", "my brother's upi is fine"])(
    "flags third-party accounts: %s",
    (msg) => {
      const f = scanMessage(msg, open).flags;
      expect(f.includes("third_party_account") || f.includes("upi_handle")).toBe(true);
    },
  );
  it("flags UPI handles", () => {
    expect(scanMessage("pay rohan.k@okaxis", open).flags).toContain("upi_handle");
    expect(scanMessage("send on phonepe", open).flags).toContain("upi_handle");
  });
  it("masks phone numbers before acceptance and flags them", () => {
    const r = scanMessage("call me on 98450 12345 or +91-9845012345", locked);
    expect(r.flags).toContain("phone_number");
    expect(r.body).not.toMatch(/98450/);
  });
  it("leaves phone numbers alone after acceptance", () => {
    const r = scanMessage("my number is 9845012345", open);
    expect(r.body).toContain("9845012345");
    expect(r.flags).not.toContain("phone_number");
  });
  it("does not mistake prices or dates for phones", () => {
    const r = scanMessage("It costs 24999 and I land on 12 Jan 2027", locked);
    expect(r.flags).toEqual([]);
    expect(r.body).toBe("It costs 24999 and I land on 12 Jan 2027");
  });
  it("flags lookalike payment links", () => {
    expect(isLookalikeDomain("razorpaay.com")).toBe(true);
    expect(isLookalikeDomain("paytm-secure-pay.in")).toBe(true);
    expect(isLookalikeDomain("paytm.com")).toBe(false);
    expect(isLookalikeDomain("www.amazon.in")).toBe(false);
    expect(scanMessage("pay here https://rozarpay.in/x", open).flags).toContain("lookalike_link");
  });
  it("leaves normal chat clean", () => {
    expect(scanMessage("Bought it! Landing on Friday night.", locked).flags).toEqual([]);
  });
});
