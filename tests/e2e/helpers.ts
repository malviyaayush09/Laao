import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { expect, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { deflateSync } from "node:zlib";

config({ path: ".env.local", quiet: true });

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** IST calendar day `offsetDays` from today, as YYYY-MM-DD (same arithmetic as src/lib/dates.ts). */
export function istDate(offsetDays = 0): string {
  return new Date(Date.now() + IST_OFFSET_MS + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

function supabaseEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!url || !key) throw new Error("E2E needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  // Same guard as the RLS tests: never read a database other than local or the named dev project.
  const host = new URL(url).hostname;
  const ref = process.env.LAAO_DEV_PROJECT_REF;
  if (!["localhost", "127.0.0.1"].includes(host) && !(ref && host.startsWith(`${ref}.`))) {
    throw new Error("E2E only runs against localhost or the dev project named in LAAO_DEV_PROJECT_REF.");
  }
  return { url, key };
}

/**
 * Reads the sign-in code the mock EmailProvider wrote to public.dev_outbox (EMAIL_PROVIDER=mock).
 * Read-only, capped query; polls up to ~10 s for a row newer than `since`.
 */
export async function readOtp(email: string, since: Date): Promise<string> {
  const { url, key } = supabaseEnv();
  const db = createClient(url, key, { auth: { persistSession: false } });
  // Allow a little clock skew between this machine and the database.
  const after = new Date(since.getTime() - 5_000).toISOString();
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const { data, error } = await db
      .from("dev_outbox")
      .select("subject, body, created_at")
      .eq("channel", "email")
      .eq("recipient", email.toLowerCase())
      .gte("created_at", after)
      .order("created_at", { ascending: false })
      .limit(1);
    if (error) throw new Error(`dev_outbox read failed: ${error.message}`);
    const row = data?.[0] as { subject: string | null; body: string } | undefined;
    const code = row ? (/(\d{6,10})/.exec(row.subject ?? "")?.[1] ?? /(\d{6,10})/.exec(row.body)?.[1]) : undefined;
    if (code) return code;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No sign-in code in dev_outbox for ${email} (is EMAIL_PROVIDER=mock?)`);
}

/** Email-code sign-in. Ends on /onboarding for a new user. `fromHere` uses the sign-in page already open. */
export async function signIn(page: Page, email: string, opts: { fromHere?: boolean } = {}): Promise<void> {
  if (!opts.fromHere) await page.goto("/sign-in");
  // Phone sign-in is off in dev; if it is on, switch to the email tab.
  const emailTab = page.getByRole("tab", { name: "Email", exact: true });
  if (await emailTab.isVisible()) await emailTab.click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  const since = new Date();
  await page.getByRole("button", { name: "Send code", exact: true }).click();
  await expect(page.getByLabel("Sign-in code")).toBeVisible({ timeout: 30_000 });
  const code = await readOtp(email, since);
  await page.getByLabel("Sign-in code").fill(code);
  await page.getByRole("button", { name: "Verify and continue", exact: true }).click();
  await page.waitForURL(/\/onboarding/, { timeout: 30_000 });
}

/** Three-step onboarding: name → home city (Bengaluru) → language + required consent. Ends on home, or on `landsOn`. */
export async function onboard(page: Page, name: string, { homeCityId = "bengaluru", landsOn = "/" } = {}): Promise<void> {
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await page.getByLabel("Your name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await page.getByLabel("Home city", { exact: true }).selectOption(homeCityId);
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(page.getByText("Step 3 of 3")).toBeVisible();
  await page.getByLabel("App language", { exact: true }).selectOption("en");
  await page.getByRole("checkbox", { name: /I agree to the Terms and Privacy Policy/ }).check();
  await page.getByRole("button", { name: "Start using Laao", exact: true }).click();
  await page.waitForURL((u) => u.pathname === landsOn || (landsOn === "/" && u.pathname === "/en"), { timeout: 30_000 });
}

// ---------- tiny PNG ----------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** A real PNG of random pixels, so it stays large: 1700 px is about 8.5 MB, like a phone photo. */
export function bigPhoto(size = 1700): Buffer {
  const raw = randomBytes((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) raw[y * (size * 3 + 1)] = 0;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 0 })), chunk("IEND", Buffer.alloc(0))]);
}

/** Deletes test accounts (@laao.test only) with their trips and requests, so runs leave nothing behind in the dev project. */
export async function removeTestUsers(emails: string[]): Promise<void> {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", { auth: { persistSession: false } });
  const { data } = await db.from("profile_contacts").select("user_id").in("email", emails.filter((e) => e.endsWith("@laao.test")));
  const ids = (data ?? []).map((r) => r.user_id as string);
  if (!ids.length) return;
  const { data: asked } = await db.from("requests").select("id").in("requester_id", ids);
  const { data: photos } = await db.from("request_photos").select("storage_path").in("request_id", (asked ?? []).map((r) => r.id as string));
  if (photos?.length) await db.storage.from("request-photos").remove(photos.map((p) => p.storage_path as string));
  await db.from("reports").delete().in("reporter_id", ids);
  await Promise.all([db.from("trips").delete().in("traveller_id", ids), db.from("requests").delete().in("requester_id", ids)]);
  for (const id of ids) {
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) throw new Error(`A test account was left behind (${id}): ${error.message}`);
  }
}
