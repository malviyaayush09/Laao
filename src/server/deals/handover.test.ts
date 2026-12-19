import { describe, expect, it } from "vitest";
import { checkHandoverCode, handoverCode, handoverExpiry, type HandoverState } from "./handover";

const secret = "x".repeat(32);
const nonce = "00112233445566778899aabbccddeeff";
const now = new Date("2027-01-10T10:00:00Z");
const fresh: HandoverState = { attempts: 0, lockedUntil: null, usedAt: null, expiresAt: handoverExpiry(now) };
const code = handoverCode(secret, "deal-1", nonce);

describe("handover code", () => {
  it("is 6 digits, deterministic per deal+nonce and differs across deals", () => {
    expect(code).toMatch(/^\d{6}$/);
    expect(handoverCode(secret, "deal-1", nonce)).toBe(code);
    expect(handoverCode(secret, "deal-2", nonce)).not.toBe(code);
  });
  it("rejects a short secret", () => expect(() => handoverCode("short", "d", nonce)).toThrow());
  it("accepts the right code once", () => {
    const r = checkHandoverCode({ secret, dealId: "deal-1", nonceHex: nonce, entered: code, state: fresh, now });
    expect(r.ok).toBe(true);
    const again = checkHandoverCode({ secret, dealId: "deal-1", nonceHex: nonce, entered: code, state: r.next, now });
    expect(again).toMatchObject({ ok: false, reason: "used" });
  });
  it("counts wrong attempts and locks after 5", () => {
    let state = fresh;
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 1; i <= 4; i++) {
      const r = checkHandoverCode({ secret, dealId: "deal-1", nonceHex: nonce, entered: wrong, state, now });
      expect(r).toMatchObject({ ok: false, reason: "wrong", attemptsLeft: 5 - i });
      state = r.next;
    }
    const fifth = checkHandoverCode({ secret, dealId: "deal-1", nonceHex: nonce, entered: wrong, state, now });
    expect(fifth).toMatchObject({ ok: false, reason: "locked" });
    const whileLocked = checkHandoverCode({ secret, dealId: "deal-1", nonceHex: nonce, entered: code, state: fifth.next, now });
    expect(whileLocked).toMatchObject({ ok: false, reason: "locked" });
    const later = new Date(now.getTime() + 16 * 60_000);
    expect(checkHandoverCode({ secret, dealId: "deal-1", nonceHex: nonce, entered: code, state: fifth.next, now: later }).ok).toBe(true);
  });
  it("expires 7 days after landing", () => {
    const late = new Date(now.getTime() + 7 * 86_400_000 + 1);
    expect(checkHandoverCode({ secret, dealId: "deal-1", nonceHex: nonce, entered: code, state: fresh, now: late }))
      .toMatchObject({ ok: false, reason: "expired" });
  });
  it("rejects malformed input without counting it", () => {
    const r = checkHandoverCode({ secret, dealId: "deal-1", nonceHex: nonce, entered: "12a", state: fresh, now });
    expect(r).toMatchObject({ ok: false, reason: "bad_format", attemptsLeft: 5 });
  });
  it("ignores spaces", () => {
    const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
    expect(checkHandoverCode({ secret, dealId: "deal-1", nonceHex: nonce, entered: spaced, state: fresh, now }).ok).toBe(true);
  });
});
