/**
 * Lighthouse (mobile, default throttling) on Home, Explore and a Request detail page of the PRODUCTION build,
 * signed in as a fresh test user (session cookie passed as an extra header). Also reports Home's first-load JS (gzip).
 * Usage: pnpm build && pnpm start   (other terminal)  then  pnpm tsx tests/perf/lighthouse.ts
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { chromium } from "@playwright/test";
import { onboard, removeTestUsers, signIn } from "../e2e/helpers";

const BASE = process.env.LH_BASE ?? "http://localhost:3000";
const OUT = "tests/perf/reports";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const email = `lh-${Date.now()}@laao.test`;
await signIn(page, email);
await onboard(page, "Lighthouse");
// A request detail page from the sample data.
await page.goto("/explore?tab=requests");
const href = await page.locator('a[href*="/requests/"]').first().getAttribute("href");

// Home first-load JS: sum of gzipped script bytes the page loads.
const scripts = new Set<string>();
page.on("response", (r) => { if (r.request().resourceType() === "script") scripts.add(r.url()); });
await page.goto("/", { waitUntil: "networkidle" });
let jsGz = 0;
for (const u of scripts) jsGz += gzipSync(Buffer.from(await (await ctx.request.get(u)).body())).length;

const cookie = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
const headersFile = `${OUT}/headers.json`;
writeFileSync(headersFile, JSON.stringify({ Cookie: cookie }));
const chromePath = chromium.executablePath();
await browser.close();

const targets: [string, string][] = [["home", "/"], ["explore", "/explore"], ["request", href ?? "/explore"]];
const rows: string[] = [];
for (const [name, path] of targets) {
  const file = `${OUT}/${name}.json`;
  rmSync(file, { force: true });
  try {
    execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", [
    "--yes", "lighthouse@12", `${BASE}${path}`, "--quiet", "--only-categories=performance,accessibility",
    "--output=json", `--output-path=${file}`, `--extra-headers=${headersFile}`, `--chrome-path=${chromePath}`,
    "--chrome-flags=--headless=new --no-sandbox",
  ], { stdio: "inherit", shell: process.platform === "win32" });
  } catch (e) {
    // Windows: chrome-launcher can fail to delete its temp profile (EPERM) after writing the report.
    if (!existsSync(file)) throw e;
  }
  const r = JSON.parse(readFileSync(file, "utf8")) as { categories: Record<string, { score: number }>; audits: Record<string, { displayValue?: string }> };
  rows.push(`${name.padEnd(8)} perf ${Math.round(r.categories.performance!.score * 100)}  a11y ${Math.round(r.categories.accessibility!.score * 100)}  LCP ${r.audits["largest-contentful-paint"]?.displayValue}  TBT ${r.audits["total-blocking-time"]?.displayValue}`);
}
writeFileSync(headersFile, "{}"); // don't leave a session cookie on disk
console.log(rows.join("\n"));
console.log(`home JS (gzip): ${(jsGz / 1024).toFixed(1)} KB across ${scripts.size} scripts`);
await removeTestUsers([email]);
