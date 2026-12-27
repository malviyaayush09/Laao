/** Quick looks while designing: photographs pages with the login saved by `ui-review.ts keep`. LOOK=name[,name] pnpm tsx tests/perf/look.ts [1440,375] [light|dark] [full] [hi] */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.env.REVIEW_BASE ?? "http://localhost:3200";
const OUT = process.env.REVIEW_OUT ?? "tests/perf/reports/look";
const STATE = "tests/perf/reports/look/state.json";
const args = process.argv.slice(2);
const widths = (args.find((a) => /^[\d,]+$/.test(a)) ?? "1440,375").split(",").map(Number);
const hi = args.includes("hi"), full = args.includes("full"), dark = args.includes("dark");
type Login = { cookies: never[]; origins: never[] };
mkdirSync(OUT, { recursive: true });
const saved = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) as { state: Login; joining?: Login; fresh?: Login; urls: [string, string][] } : { state: undefined, joining: undefined, fresh: undefined, urls: [] };
const anon: [string, string][] = [["landing", "/"], ["sign-in", "/sign-in"], ["guide-out", "/guide"], ["legal", "/legal"], ["legal-safety", "/legal/safety"], ["not-found", "/nothing-here"]];
const want = (process.env.LOOK ?? "").split(",").filter(Boolean);
const joining: [string, string][] = [["onboarding", "/onboarding"], ["fresh-home", "/"], ["fresh-deals", "/deals"], ["fresh-profile", "/profile"], ["fresh-circles", "/circles"], ["fresh-notifications", "/notifications"]];
const list = [...saved.urls, ...joining, ...anon].filter(([n]) => want.length === 0 || want.includes(n));
const browser = await chromium.launch();
const queue = [...list];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, url] = next;
    const ctx = await browser.newContext({ baseURL: BASE, colorScheme: dark ? "dark" : "light", storageState: anon.some(([n]) => n === name) ? undefined : name === "onboarding" ? saved.joining : name.startsWith("fresh-") ? saved.fresh : saved.state });
    const p = await ctx.newPage();
    for (const w of widths) {
      await p.setViewportSize({ width: w, height: w < 700 ? 812 : 900 });
      await p.goto((hi ? "/hi" : "") + url);
      await p.waitForFunction(() => !document.querySelector("[aria-busy=true]")).catch(() => undefined);
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(200);
      const wideBy = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (wideBy > 0) console.log(`${name} @${w}: page ${wideBy} px too wide`);
      if (full) await p.addStyleTag({ content: ".dock{position:static!important}" });
      await p.screenshot({ path: `${OUT}/${name}-${w}${dark ? "-dark" : ""}${hi ? "-hi" : ""}.png`, fullPage: full });
    }
    await ctx.close();
  }
}));
await browser.close();
