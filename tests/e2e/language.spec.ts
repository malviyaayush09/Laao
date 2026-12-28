import { expect, test, type Page } from "@playwright/test";
import { onboard, removeTestUsers, signIn } from "./helpers";

/** English to Hindi and back, everywhere the choice is offered. Coming back is what broke before. */
const created: string[] = [];
test.afterAll(() => removeTestUsers(created));
const T = 20_000;
const inLanguage = (p: Page, lang: "en" | "hi") => expect(p.locator("html")).toHaveAttribute("lang", lang, { timeout: T });

test("people who aren't signed in can switch both ways and stay on the page", async ({ page }) => {
  for (const path of ["/", "/guide?for=carry", "/sign-in?next=%2Fcircles", "/legal", "/legal/privacy"]) {
    const asked = new URL(path, "http://x");
    await page.goto(path);
    await inLanguage(page, "en");
    for (const [name, lang, prefix] of [["हिन्दी", "hi", "/hi"], ["English", "en", ""]] as const) {
      await page.getByRole("link", { name, exact: true }).click();
      await inLanguage(page, lang);
      await expect(page).toHaveURL((u) => u.pathname === (`${prefix}${asked.pathname}`.replace(/(?<=.)\/$/, "")) && u.search === asked.search);
    }
  }
  // It's remembered: a plain address opens in the language chosen last.
  await page.goto("/");
  await page.getByRole("link", { name: "हिन्दी", exact: true }).click();
  await inLanguage(page, "hi");
  await page.goto("/guide");
  await inLanguage(page, "hi");
});

test("the switch in settings works both ways, and the rest of the app follows", async ({ page }) => {
  test.setTimeout(120_000);
  const email = `e2e-lang-${Date.now()}@laao.test`;
  created.push(email);
  await signIn(page, email);
  await onboard(page, "Meera");
  await page.goto("/settings");
  for (const [lang, home, title] of [["hi", "होम", "सेटिंग"], ["en", "Home", "Settings"]] as const) {
    await page.locator("#lang").selectOption(lang);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: T });
    await inLanguage(page, lang);
    await page.getByRole("link", { name: home, exact: true }).click();
    await expect(page).toHaveURL(/\/(hi)?$/, { timeout: T });
    await inLanguage(page, lang);
    await page.goto("/settings");
    await inLanguage(page, lang);
    await expect(page.locator("#lang")).toHaveValue(lang);
  }
});
