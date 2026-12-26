import { expect, test } from "@playwright/test";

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
