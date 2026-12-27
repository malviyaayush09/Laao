import { describe, expect, it } from "vitest";
import { escapeHtml } from "./dispatch";

describe("escapeHtml", () => {
  it("stops a name or title from becoming part of an email", () => {
    expect(escapeHtml(`<a href="x">Win & 'claim'</a>`)).toBe("&#60;a href=&#34;x&#34;&#62;Win &#38; &#39;claim&#39;&#60;/a&#62;");
  });
  it("leaves ordinary words alone in any language", () => expect(escapeHtml("Priya ने ₹2,000")).toBe("Priya ने ₹2,000"));
});
