import { describe, expect, it } from "vitest";
import { settle } from "./settle";

describe("settle", () => {
  it("passes results through", async () => expect(await settle(Promise.resolve({ ok: true as const, data: 1 }))).toEqual({ ok: true, data: 1 }));
  it("turns a request that never got through into a failure", async () => expect(await settle(Promise.reject<{ ok: true }>(new Error("503")))).toEqual({ ok: false, error: "network" }));
});
