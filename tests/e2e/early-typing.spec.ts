import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { onboard, removeTestUsers, signIn } from "./helpers";

// Runs without the app: the hook is exercised by sign-in here, and by chat photos in full-deal.spec.ts on a deployed site.
// People on slow connections type before the page's JavaScript arrives. What they typed must survive and count.
test("text typed before the page is interactive is kept", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((r) => { release = r; });
  await page.route(/\.js(\?|$)/, async (route) => { await held; await route.continue(); });
  await page.goto("/sign-in", { waitUntil: "commit" });
  await page.locator("#email").fill("early@laao.test");
  await expect(page.getByRole("button", { name: "Send code" })).toBeDisabled();
  release();
  await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled({ timeout: 15_000 });
  await expect(page.locator("#email")).toHaveValue("early@laao.test");
});

// A tap on a visible button counts too, once, even if the page wasn't ready for it.
test("a button tapped before the page is interactive still works", async ({ page }) => {
  test.setTimeout(90_000);
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", { auth: { persistSession: false } });
  const run = Date.now();
  const email = `e2e-tap-${run}@laao.test`;
  const { data: circle } = await db.from("circles").insert({ name: `Tap ${run}`, slug: `tap-${run}` }).select("id, invite_code").single();
  try {
    await signIn(page, email);
    await onboard(page, "Rohan");
    let release = () => {};
    const held = new Promise<void>((r) => { release = r; });
    await page.route(/\.js(\?|$)/, async (route) => { await held; await route.continue(); });
    let posts = 0;
    page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/join/")) posts++; });
    await page.goto(`/join/${circle?.invite_code as string}`, { waitUntil: "commit" });
    await page.getByRole("button", { name: "Join circle" }).click({ noWaitAfter: true });
    release();
    await page.waitForURL(/\/circles\/[0-9a-f-]{36}$/, { timeout: 30_000 });
    await expect(page.getByText(`Tap ${run}`)).toBeVisible();
    expect(posts).toBe(1);
  } finally {
    await removeTestUsers([email]);
    if (circle) await db.from("circles").delete().eq("id", circle.id as string);
  }
});

// An overloaded server or a lost signal shows a message on the form; it doesn't replace the page.
test("a failed request leaves the form usable", async ({ page }) => {
  await page.goto("/sign-in");
  await page.route("**/sign-in", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 503, contentType: "text/html", body: "busy" }) : route.continue()));
  await page.locator("#email").fill("busy@laao.test");
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByText("Something went wrong. Please try again.")).toBeVisible();
  await expect(page.locator("#email")).toHaveValue("busy@laao.test");
  await expect(page.getByRole("button", { name: "Send code" })).toBeEnabled();
});
