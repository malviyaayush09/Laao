import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { onboard, removeTestUsers } from "./helpers";

/**
 * "Continue with Google", with a stand-in for Google. Everything else is the real practice project: requests pass through this
 * server to Supabase, except the two that would involve Google. Needs a build that points at it and has the button on:
 *   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3199 NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true pnpm build
 *   GOOGLE_STANDIN=1 pnpm e2e google
 */
test.skip(!process.env.GOOGLE_STANDIN, "needs a build that points at the stand-in");

const real = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const run = Date.now();
const email = `e2e-google-${run}@laao.test`;
const slug = `e2e-google-${run}`;
const db = () => createClient(real, process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", { auth: { persistSession: false } });
let server: Server;
let challenge = "";
let cancel = false;
const seen: URLSearchParams[] = [];

/** A real session for the test person, as if Google had vouched for them. */
async function session(): Promise<unknown> {
  const made = await db().auth.admin.createUser({ email, email_confirm: true, user_metadata: { name: "Meera Malviya", full_name: "Meera Malviya" } });
  if (made.error && !/already/i.test(made.error.message)) throw made.error;
  const link = await db().auth.admin.generateLink({ type: "magiclink", email });
  const { data, error } = await db().auth.verifyOtp({ token_hash: link.data.properties?.hashed_token ?? "", type: "magiclink" });
  if (error) throw error;
  return { ...data.session, user: data.user };
}

test.beforeAll(async () => {
  server = createServer((req, res) => {
    void (async () => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const body = Buffer.concat(chunks);
      const url = new URL(req.url ?? "/", "http://127.0.0.1:3199");
      if (url.pathname === "/auth/v1/authorize") {
        seen.push(url.searchParams);
        challenge = url.searchParams.get("code_challenge") ?? "";
        const back = new URL(url.searchParams.get("redirect_to") ?? "");
        if (cancel) back.searchParams.set("error", "access_denied");
        else back.searchParams.set("code", "stand-in");
        res.writeHead(302, { location: back.toString() }).end();
      } else if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "pkce") {
        const verifier = (JSON.parse(body.toString()) as { code_verifier: string }).code_verifier;
        const ok = createHash("sha256").update(verifier).digest("base64url") === challenge;
        res.writeHead(ok ? 200 : 400, { "content-type": "application/json" }).end(JSON.stringify(ok ? await session() : { error_code: "bad_code_verifier", msg: "code challenge does not match" }));
      } else {
        const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !["host", "connection", "content-length", "accept-encoding", "transfer-encoding"].includes(k))) as Record<string, string>;
        const up = await fetch(real + (req.url ?? ""), { method: req.method, headers, body: body.length ? new Uint8Array(body) : undefined });
        const out = Object.fromEntries([...up.headers].filter(([k]) => !["content-encoding", "content-length", "transfer-encoding", "connection"].includes(k)));
        res.writeHead(up.status, out).end(Buffer.from(await up.arrayBuffer()));
      }
    })().catch((e: unknown) => { console.error("[stand-in]", e); res.writeHead(502).end(); });
  });
  await new Promise<void>((r) => server.listen(3199, "127.0.0.1", r));
});
test.afterAll(async () => {
  server.close();
  await removeTestUsers([email]);
  await db().from("circles").delete().eq("slug", slug);
});

test("someone new signs in with Google from an invite and lands back on it", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const { data: circle } = await db().from("circles").insert({ name: `Google ${run}`, slug }).select("invite_code").single();
  const invite = `/join/${circle?.invite_code as string}`;
  const google = page.getByRole("link", { name: "Continue with Google" });

  // Cancelling at Google explains itself and keeps the invite.
  cancel = true;
  await page.goto(invite);
  await google.click();
  await expect(page.getByText("Google sign-in didn’t finish. Try again, or use your email.")).toBeVisible();
  await expect(page.getByRole("heading", { name: `Join Google ${run} on Laao` })).toBeVisible();

  cancel = false;
  await google.click();
  await expect(page.getByLabel("Your name", { exact: true })).toHaveValue("Meera Malviya", { timeout: 30_000 });
  await onboard(page, "Meera", { landsOn: invite });
  await expect(page.getByRole("button", { name: "Join circle" })).toBeVisible({ timeout: 30_000 });
  const asked = seen.at(-1);
  expect(asked?.get("provider")).toBe("google");
  expect(new URL(asked?.get("redirect_to") ?? "").pathname).toBe("/api/auth/callback");

  // Coming back later goes straight home. A return address elsewhere is ignored.
  const later = await (await browser.newContext()).newPage();
  await later.goto("/api/auth/google?next=https://evil.example");
  await expect(later.getByText("Namaste, Meera")).toBeVisible({ timeout: 30_000 });

  // A code from someone else's browser is useless: this one holds no matching secret.
  const thief = await (await browser.newContext()).newPage();
  await thief.goto("/api/auth/callback?code=stand-in");
  await expect(thief.getByText(/Google sign-in didn’t finish/)).toBeVisible();
});
