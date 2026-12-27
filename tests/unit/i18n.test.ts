import { globSync, readFileSync } from "node:fs";
import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import { CLIENT_NAMESPACES } from "../../src/i18n/client-namespaces";

type Tree = { [k: string]: string | Tree };
function flatten(t: Tree, prefix = ""): Record<string, string> {
  return Object.entries(t).reduce<Record<string, string>>((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return typeof v === "string" ? { ...acc, [key]: v } : { ...acc, ...flatten(v, key) };
  }, {});
}
const E = flatten(en as Tree);
const H = flatten(hi as Tree);
const args = (msg: string) => [...msg.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]).sort();

describe("i18n catalogues", () => {
  it("sends the browser every group of text a client component uses", () => {
    const used = globSync("src/**/*.{ts,tsx}").map((f) => readFileSync(f, "utf8")).filter((s) => /^"use client"/.test(s))
      .flatMap((s) => [...s.matchAll(/useTranslations\("(\w+)"\)/g)].map((m) => m[1]));
    expect(used.length).toBeGreaterThan(10);
    expect([...new Set(used)].filter((n) => !(CLIENT_NAMESPACES as readonly (string | undefined)[]).includes(n))).toEqual([]);
  });
  it("hi has exactly the keys en has", () => {
    expect(Object.keys(H).sort()).toEqual(Object.keys(E).sort());
  });
  it.each(Object.keys(E))("%s parses as ICU in both locales with the same arguments", (key) => {
    expect(() => new IntlMessageFormat(E[key] ?? "", "en")).not.toThrow();
    expect(() => new IntlMessageFormat(H[key] ?? "", "hi")).not.toThrow();
    expect([...new Set(args(H[key] ?? ""))]).toEqual([...new Set(args(E[key] ?? ""))]);
  });
});
