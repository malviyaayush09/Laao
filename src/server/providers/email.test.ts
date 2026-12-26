import { describe, expect, it, vi } from "vitest";
import { isReservedAddress, keepTestMailLocal } from "./email";

describe("test addresses", () => {
  it("recognises reserved domains only", () => {
    for (const a of ["priya@laao.test", "a@x.example", "b@foo.invalid", "c@localhost"]) expect(isReservedAddress(a)).toBe(true);
    for (const a of ["me@gmail.com", "test@company.in", "x@latest.com"]) expect(isReservedAddress(a)).toBe(false);
  });
  it("never sends them through the live provider", async () => {
    const live = { send: vi.fn(async () => ({ id: "live" })) };
    const local = { send: vi.fn(async () => ({ id: "local" })) };
    const mail = keepTestMailLocal(live, local);
    const msg = { subject: "s", html: "", text: "", tag: "t" };
    expect(await mail.send({ ...msg, to: "priya@laao.test" })).toEqual({ id: "local" });
    expect(await mail.send({ ...msg, to: "me@gmail.com" })).toEqual({ id: "live" });
    expect(live.send).toHaveBeenCalledTimes(1);
  });
});
