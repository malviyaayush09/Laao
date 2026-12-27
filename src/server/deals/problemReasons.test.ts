import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import { isProblemReason, PROBLEM_REASONS } from "./problemReasons";

describe("problem reasons", () => {
  it("knows its own and refuses anything else", () => {
    for (const r of PROBLEM_REASONS) expect(isProblemReason(r)).toBe(true);
    for (const r of ["scam", "", null, undefined, 3, {}]) expect(isProblemReason(r)).toBe(false);
  });
  it("has words for each one in both languages", () => {
    for (const r of PROBLEM_REASONS) for (const m of [en, hi]) expect(m.problem[`reason_${r}`]).toBeTruthy();
  });
});
