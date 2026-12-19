/**
 * Handover code: 6 digits = HMAC-SHA256(secret, dealId ‖ nonce) mod 10^6.
 * The plain code is never stored; the requester's app recomputes it from the nonce on request.
 * Single use, expires 7 days after landing, 5 wrong attempts lock entry for 15 minutes.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const HANDOVER_MAX_ATTEMPTS = 5;
export const HANDOVER_LOCK_MINUTES = 15;
export const HANDOVER_EXPIRY_DAYS_AFTER_LANDING = 7;

export function newNonce(): string {
  return randomBytes(16).toString("hex");
}

export function handoverCode(secret: string, dealId: string, nonceHex: string): string {
  if (secret.length < 32) throw new Error("HANDOVER_CODE_SECRET must be at least 32 characters");
  const mac = createHmac("sha256", secret).update(`${dealId}:${nonceHex}`).digest();
  const n = mac.readUInt32BE(0) % 1_000_000;
  return String(n).padStart(6, "0");
}

export interface HandoverState {
  attempts: number;
  lockedUntil: Date | null;
  usedAt: Date | null;
  expiresAt: Date | null; // null until the deal has landed
}

export type HandoverCheck =
  | { ok: true; next: HandoverState }
  | { ok: false; reason: "used" | "expired" | "locked" | "wrong" | "bad_format"; next: HandoverState; attemptsLeft: number };

export function checkHandoverCode(
  input: { secret: string; dealId: string; nonceHex: string; entered: string; state: HandoverState; now: Date },
): HandoverCheck {
  const { state, now } = input;
  const left = (s: HandoverState) => Math.max(0, HANDOVER_MAX_ATTEMPTS - s.attempts);
  if (state.usedAt) return { ok: false, reason: "used", next: state, attemptsLeft: 0 };
  if (state.expiresAt && now > state.expiresAt) return { ok: false, reason: "expired", next: state, attemptsLeft: 0 };
  if (state.lockedUntil && now < state.lockedUntil) return { ok: false, reason: "locked", next: state, attemptsLeft: 0 };

  const entered = input.entered.replace(/\s/g, "");
  if (!/^\d{6}$/.test(entered)) return { ok: false, reason: "bad_format", next: state, attemptsLeft: left(state) };

  const expected = handoverCode(input.secret, input.dealId, input.nonceHex);
  const match = timingSafeEqual(Buffer.from(entered), Buffer.from(expected));
  if (match) return { ok: true, next: { ...state, usedAt: now, attempts: 0, lockedUntil: null } };

  // An expired lock resets the counter.
  const base = state.lockedUntil && now >= state.lockedUntil ? 0 : state.attempts;
  const attempts = base + 1;
  const lockedUntil = attempts >= HANDOVER_MAX_ATTEMPTS ? new Date(now.getTime() + HANDOVER_LOCK_MINUTES * 60_000) : null;
  const next = { ...state, attempts: lockedUntil ? 0 : attempts, lockedUntil };
  return { ok: false, reason: lockedUntil ? "locked" : "wrong", next, attemptsLeft: lockedUntil ? 0 : left({ ...next, attempts }) };
}

export function handoverExpiry(landedAt: Date): Date {
  return new Date(landedAt.getTime() + HANDOVER_EXPIRY_DAYS_AFTER_LANDING * 86_400_000);
}
