/** Pure HTML → product preview parser: JSON-LD Product/Offer first, then OpenGraph / meta tags. */
import type { ProductPreview } from "@/server/providers/types";
import { toMinor } from "@/lib/money";

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)));
}

function metaContent(html: string, key: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]*>`, "i");
  const tag = re.exec(html)?.[0];
  if (!tag) return null;
  const content = /content=["']([^"']*)["']/i.exec(tag)?.[1];
  return content ? decodeEntities(content.trim()) : null;
}

type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };

function asArray(v: JsonValue | undefined): JsonValue[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

function findProduct(node: JsonValue): Record<string, JsonValue> | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const p = findProduct(n);
      if (p) return p;
    }
    return null;
  }
  if (node && typeof node === "object") {
    const types = asArray(node["@type"]).map(String);
    if (types.includes("Product")) return node;
    if (node["@graph"]) return findProduct(node["@graph"]);
  }
  return null;
}

function parsePrice(v: JsonValue | undefined): number | null {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/[^\d.]/g, ""));
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

export function parseProductHtml(html: string): ProductPreview {
  const out: ProductPreview = { title: null, imageUrl: null, priceMinor: null, currency: null, siteName: null };

  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const product = findProduct(JSON.parse(m[1] ?? "") as JsonValue);
      if (!product) continue;
      if (typeof product.name === "string") out.title = decodeEntities(product.name);
      const img = asArray(product.image)[0];
      if (typeof img === "string") out.imageUrl = img;
      else if (img && typeof img === "object" && !Array.isArray(img) && typeof img.url === "string") out.imageUrl = img.url;
      const offer = asArray(product.offers)[0];
      if (offer && typeof offer === "object" && !Array.isArray(offer)) {
        const price = parsePrice(offer.price ?? offer.lowPrice);
        const currency = typeof offer.priceCurrency === "string" ? offer.priceCurrency.toUpperCase() : null;
        if (price !== null && currency) {
          out.priceMinor = toMinor(price, currency);
          out.currency = currency;
        }
      }
      break;
    } catch {
      // ignore malformed JSON-LD
    }
  }

  out.title ??= metaContent(html, "og:title") ?? (/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() || null);
  out.imageUrl ??= metaContent(html, "og:image");
  out.siteName = metaContent(html, "og:site_name");
  if (out.priceMinor === null) {
    const amount = parsePrice(metaContent(html, "product:price:amount") ?? metaContent(html, "og:price:amount") ?? undefined);
    const currency = (metaContent(html, "product:price:currency") ?? metaContent(html, "og:price:currency"))?.toUpperCase() ?? null;
    if (amount !== null && currency) {
      out.priceMinor = toMinor(amount, currency);
      out.currency = currency;
    }
  }
  if (out.title) out.title = decodeEntities(out.title).slice(0, 140);
  return out;
}
