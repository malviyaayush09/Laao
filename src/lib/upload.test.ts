import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_BYTES, uploadProblem } from "./upload";

describe("uploadProblem", () => {
  it("accepts photos and, where allowed, PDFs up to the limit", () => {
    expect(uploadProblem({ type: "image/jpeg", size: MAX_UPLOAD_BYTES }, { pdf: false })).toBeNull();
    expect(uploadProblem({ type: "application/pdf", size: 1000 }, { pdf: true })).toBeNull();
  });
  it("names the size when a file is too big", () => {
    expect(uploadProblem({ type: "application/pdf", size: 12.34 * 1024 * 1024 }, { pdf: true })).toEqual({ problem: "too_big", mb: 12.3 });
    // Never says "4 MB is too big, the limit is 4 MB".
    expect(uploadProblem({ type: "application/pdf", size: MAX_UPLOAD_BYTES + 1 }, { pdf: true })).toEqual({ problem: "too_big", mb: 4.1 });
  });
  it("refuses other types", () => {
    expect(uploadProblem({ type: "application/pdf", size: 10 }, { pdf: false })).toEqual({ problem: "type" });
    expect(uploadProblem({ type: "image/heic", size: 10 }, { pdf: true })).toEqual({ problem: "type" });
  });
});
