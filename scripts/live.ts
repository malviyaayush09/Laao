/**
 * Everything that touches the live site. Reads only .env.live.local, never .env.local, so practice and live can't mix.
 *   pnpm test-site:deploy <address>   publish the practice app as a test site (uses .env.local; the one exception)
 *   pnpm live:check    are the live settings complete and safe?
 *   pnpm live:db       create or update the live database (migrations and reference data; never sample data)
 *   pnpm live:deploy   check, build, make sure nothing from the practice project is inside, then publish to Cloudflare
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { parse } from "dotenv";

registerHooks({ resolve: (s, c, next) => (s === "server-only" ? { url: "data:text/javascript,export{}", shortCircuit: true } : next(s, c)) });
const { liveProblems } = await import("../src/server/env");
const { SETTINGS } = await import("../cloudflare.settings.ts");

const FILE = ".env.live.local";
const read = (f: string): Record<string, string> => (existsSync(f) ? parse(readFileSync(f)) : {});
const live = read(FILE);
const devRef = read(".env.local").LAAO_DEV_PROJECT_REF ?? "";
const refOf = (url = "") => /^https:\/\/([a-z0-9]+)\.supabase\.co/.exec(url)?.[1] ?? "";

function check(): string[] {
  if (!existsSync(FILE)) return [`${FILE} doesn't exist`];
  const out: string[] = [];
  for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_DB_URL"]) if (!live[k]) out.push(`${k} is empty`);
  const ref = refOf(live.NEXT_PUBLIC_SUPABASE_URL);
  if (live.NEXT_PUBLIC_SUPABASE_URL && !ref) out.push("NEXT_PUBLIC_SUPABASE_URL should look like https://abcdefghijkl.supabase.co");
  if (ref && ref === devRef) out.push("This is your PRACTICE Supabase project. The live site needs its own");
  if (ref && live.SUPABASE_DB_URL && !live.SUPABASE_DB_URL.includes(ref)) out.push("SUPABASE_DB_URL belongs to a different project than NEXT_PUBLIC_SUPABASE_URL");
  if (/YOUR-PASSWORD/.test(live.SUPABASE_DB_URL ?? "")) out.push("SUPABASE_DB_URL still says [YOUR-PASSWORD]");
  if (live.APP_ENV !== "live") out.push("APP_ENV must be live");
  return [...out, ...liveProblems(live)];
}

function run(cmd: string, args: string[], env: Record<string, string> = {}): void {
  const r = spawnSync("pnpm", ["exec", cmd, ...args], { stdio: "inherit", shell: process.platform === "win32", env: { ...process.env, ...env } });
  if (r.status !== 0) {
    console.error(`\nStopped: ${cmd} failed.`);
    process.exit(r.status ?? 1);
  }
}

const filesIn = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesIn(path.join(dir, e.name)) : [path.join(dir, e.name)]));

/** Uploads the finished build with only the settings the app reads; the database password stays on this computer. */
function publish(values: Record<string, string>): void {
  const tmp = path.join(".cloudflare", "secrets.tmp.json");
  writeFileSync(tmp, JSON.stringify(Object.fromEntries(SETTINGS.map((k) => [k, values[k] ?? (k === "PICKUPS_ENABLED" ? "false" : "")]))));
  try {
    run("cf", ["deploy", "--prebuilt", "--secrets-file", tmp]);
  } finally {
    rmSync(tmp, { force: true });
  }
}

function build(mode: string, values: Record<string, string>): (readonly [string, Buffer])[] {
  run("vite", ["build", "--mode", mode], Object.fromEntries(Object.entries(values).filter(([k]) => k.startsWith("NEXT_PUBLIC_"))));
  const files = filesIn(".cloudflare/output").map((f) => [f, readFileSync(f)] as const);
  for (const k of ["SUPABASE_SERVICE_ROLE_KEY", "SMTP_PASS", "HANDOVER_CODE_SECRET", "CRON_SECRET"]) {
    if (values[k] && files.some(([, body]) => body.includes(values[k] ?? ""))) throw new Error(`${k} ended up inside the build. Not publishing.`);
  }
  return files;
}

const cmd = process.argv[2];

if (cmd === "test-site") {
  // A public copy of the practice app, on the practice database. Usage: pnpm test-site:deploy https://laao-test.<you>.workers.dev
  const site = process.argv[3] ?? "";
  if (!/^https:\/\/laao-test\.[a-z0-9-]+\.workers\.dev$/.test(site)) throw new Error("Give the test address, like https://laao-test.yourname.workers.dev");
  const values = { ...read(".env.local"), APP_ENV: "test", NEXT_PUBLIC_SITE_URL: site, FX_PROVIDER: "frankfurter", LINK_PREVIEW_PROVIDER: "live", PICKUPS_ENABLED: "true" };
  build("test-site", values);
  publish(values);
  process.exit(0);
}

const problems = check();
if (problems.length) {
  console.error(`Not ready. Fix these in ${FILE}:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
console.log("Live settings look good.");

if (cmd === "db") {
  run("tsx", ["scripts/db.ts", "push"], { LAAO_TARGET: "live", SUPABASE_DB_URL: live.SUPABASE_DB_URL ?? "", LAAO_LIVE_PROJECT_REF: refOf(live.NEXT_PUBLIC_SUPABASE_URL) });
} else if (cmd === "deploy" || cmd === "build") {
  const mixed = devRef ? build("live", live).filter(([, body]) => body.includes(devRef)) : build("live", live).slice(0, 0);
  if (mixed.length) throw new Error(`The build contains the practice project in ${mixed[0]?.[0]}. Not publishing.`);
  console.log("The build is clean: no practice data, no secrets.");
  if (cmd === "deploy") publish(live);
}
