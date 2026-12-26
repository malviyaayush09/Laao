import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cityName, hubFor, stripSrc, worldPoint } from "./route-map";

describe("route map", () => {
  it("splits US and Canada by coast", () => {
    expect(hubFor("US", "San Francisco (SFO)")).toBe("US-W");
    expect(hubFor("US", "New York (JFK)")).toBe("US-E");
    expect(hubFor("CA", "Vancouver (YVR)")).toBe("CA-W");
    expect(hubFor("GB")).toBe("GB");
    expect(hubFor("JP")).toBeNull();
  });
  it("points at files that exist", () => {
    for (const [c, city] of [["US", "SFO"], ["US", ""], ["CA", ""], ["AE", ""], ["AU", ""], ["IE", ""]] as const) {
      for (const m of ["bengaluru", "mumbai", "delhi", "hyderabad", "chennai", "kochi", "pune", "kolkata"]) {
        expect(existsSync(`public${stripSrc(c, city, m)}`)).toBe(true);
      }
    }
    expect(stripSrc("JP", "", "delhi")).toBeNull();
    expect(worldPoint("metro", "bengaluru")).not.toBeNull();
  });
  it("trims airport codes for display", () => expect(cityName("San Francisco (SFO)")).toBe("San Francisco"));
});
