import { describe, expect, it } from "vitest";
import { parseProductHtml } from "./parse";
import { isAllowedUrl, isPrivateIp } from "./ssrf";

describe("SSRF guard", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "0.0.0.0", "::1", "fd00::1", "::ffff:127.0.0.1", "100.64.0.1"])(
    "blocks private address %s",
    (ip) => expect(isPrivateIp(ip)).toBe(true),
  );
  it("allows public addresses", () => {
    expect(isPrivateIp("93.184.216.34")).toBe(false);
    expect(isPrivateIp("2606:4700::1111")).toBe(false);
  });
  it("allows only http(s) URLs on standard ports without credentials", () => {
    expect(isAllowedUrl("https://example.com/p/1")).not.toBeNull();
    expect(isAllowedUrl("file:///etc/passwd")).toBeNull();
    expect(isAllowedUrl("http://localhost:3000")).toBeNull();
    expect(isAllowedUrl("http://user:pw@example.com")).toBeNull();
    expect(isAllowedUrl("http://example.com:8080")).toBeNull();
    expect(isAllowedUrl("http://169.254.169.254/latest/meta-data")).toBeNull();
    expect(isAllowedUrl("not a url")).toBeNull();
  });
});

describe("product HTML parser", () => {
  it("reads JSON-LD Product offers", () => {
    const html = `<html><head><script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"AirPods Pro &amp; case","image":["https://img/x.jpg"],"offers":{"@type":"Offer","price":"249.00","priceCurrency":"usd"}}</script></head></html>`;
    expect(parseProductHtml(html)).toEqual({ title: "AirPods Pro & case", imageUrl: "https://img/x.jpg", priceMinor: 24_900, currency: "USD", siteName: null });
  });
  it("finds products inside @graph", () => {
    const html = `<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":["Product"],"name":"Kindle","offers":[{"lowPrice":159.99,"priceCurrency":"USD"}]}]}</script>`;
    expect(parseProductHtml(html)).toMatchObject({ title: "Kindle", priceMinor: 15_999, currency: "USD" });
  });
  it("falls back to OpenGraph", () => {
    const html = `<meta property="og:title" content="Nike Air Max"><meta property="og:image" content="https://i/n.jpg"><meta property="product:price:amount" content="120"><meta property="product:price:currency" content="GBP"><meta property="og:site_name" content="Shop">`;
    expect(parseProductHtml(html)).toEqual({ title: "Nike Air Max", imageUrl: "https://i/n.jpg", priceMinor: 12_000, currency: "GBP", siteName: "Shop" });
  });
  it("survives malformed JSON-LD and uses <title>", () => {
    expect(parseProductHtml(`<script type="application/ld+json">{bad</script><title> Thing </title>`).title).toBe("Thing");
  });
});
