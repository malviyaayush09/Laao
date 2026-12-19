/**
 * Live link preview: SSRF-safe fetch (DNS resolved once and pinned, private ranges rejected, http(s) only,
 * 5 s timeout, 1 MB cap, no cookies, max 3 redirects) then parse. Any failure → null (form stays manual).
 */
import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import type { LinkPreviewProvider } from "@/server/providers/types";
import { parseProductHtml } from "./parse";
import { isAllowedUrl, isPrivateIp } from "./ssrf";

const MAX_BYTES = 1_000_000;
const TIMEOUT_MS = 5_000;

async function safeGet(raw: string, redirectsLeft: number): Promise<string | null> {
  const url = isAllowedUrl(raw);
  if (!url) return null;
  const addrs = await lookup(url.hostname, { all: true });
  if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) return null;
  const pinned = addrs[0];
  if (!pinned) return null;
  const pinnedLookup: LookupFunction = (_host, opts, cb) => {
    if (opts && typeof opts === "object" && "all" in opts && opts.all) {
      cb(null, [{ address: pinned.address, family: pinned.family }]);
    } else {
      cb(null, pinned.address, pinned.family);
    }
  };

  return new Promise((resolve) => {
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.get(url, {
      lookup: pinnedLookup,
      timeout: TIMEOUT_MS,
      headers: { "user-agent": "LaaoBot/1.0 (+product preview)", accept: "text/html,application/xhtml+xml" },
    }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location && redirectsLeft > 0) {
        res.resume();
        resolve(safeGet(new URL(res.headers.location, url).toString(), redirectsLeft - 1));
        return;
      }
      if (status !== 200 || !String(res.headers["content-type"] ?? "").includes("html")) {
        res.resume();
        resolve(null);
        return;
      }
      let size = 0;
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => {
        size += c.length;
        if (size > MAX_BYTES) {
          req.destroy();
          resolve(Buffer.concat(chunks).toString("utf8"));
          return;
        }
        chunks.push(c);
      });
      res.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      res.on("error", () => resolve(null));
    });
    req.on("timeout", () => { req.destroy(); resolve(null); });
    req.on("error", () => resolve(null));
  });
}

export const liveLinkPreview: LinkPreviewProvider = {
  async fetch(url) {
    try {
      const html = await safeGet(url, 3);
      if (!html) return null;
      const p = parseProductHtml(html);
      return p.title || p.priceMinor ? p : null;
    } catch {
      return null;
    }
  },
};

/** Mock: recognises a few fixture URLs so dev and tests can exercise autofill without the network. */
export const mockLinkPreview: LinkPreviewProvider = {
  async fetch(url) {
    if (!isAllowedUrl(url)) return null;
    if (url.includes("airpods")) {
      return { title: "Apple AirPods Pro 3", imageUrl: null, priceMinor: 24_900, currency: "USD", siteName: "Example Store" };
    }
    if (url.includes("kindle")) {
      return { title: "Kindle Paperwhite (16 GB)", imageUrl: null, priceMinor: 15_999, currency: "USD", siteName: "Example Store" };
    }
    return null;
  },
};
