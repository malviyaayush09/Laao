import { describe, expect, it } from "vitest";
import { thingFor } from "./things";

describe("thingFor", () => {
  it("reads the name before the category", () => {
    expect(thingFor("AirPods Pro 3, white", "electronics")).toBe("earbuds");
    expect(thingFor("Kindle Paperwhite 16 GB", "electronics")).toBe("reader");
    expect(thingFor("Levi’s 511 jeans, 32/32", "clothing")).toBe("jeans");
    expect(thingFor("Garmin Forerunner 265", "watch")).toBe("watch");
  });
  it("falls back to the category, then to a parcel", () => {
    expect(thingFor("Something nice", "books")).toBe("book");
    expect(thingFor("Something nice", "other")).toBe("parcel");
    expect(thingFor("कुछ")).toBe("parcel");
  });
});
