import { expect, test } from "@playwright/test";
import { onboard, removeTestUsers, signIn } from "./helpers";

/** The how-to guide: readable by anyone, in both languages, and offered to people who are new. */
const T = 30_000;
const email = `e2e-guide-${Date.now()}@laao.test`;
test.afterAll(() => removeTestUsers([email]));

test("anyone can read the guide without signing in", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page.getByRole("heading", { name: "How Laao works", level: 1 })).toBeVisible({ timeout: T });
  await expect(page.getByRole("heading", { name: "Post what you want" })).toBeVisible();
  await expect(page.locator("ol > li")).toHaveCount(5);

  await page.getByRole("link", { name: "I’m flying" }).click();
  await expect(page.getByRole("heading", { name: "Buy it and add the receipt" })).toBeVisible({ timeout: T });
  await expect(page.locator("ol > li")).toHaveCount(5);

  const answer = page.getByText("Nothing during the beta.");
  await expect(answer).toBeHidden();
  await page.getByText("What does Laao charge?").click();
  await expect(answer).toBeVisible();

  // Changing language keeps the chosen situation.
  await page.getByRole("link", { name: "हिन्दी" }).click();
  await expect(page.getByRole("heading", { name: "खरीदें और रसीद डालें" })).toBeVisible({ timeout: T });
  await page.getByRole("link", { name: "अपनी ट्रिप पोस्ट करें" }).click();
  await expect(page).toHaveURL(/\/hi\/sign-in/, { timeout: T });
});

test("someone new is shown the guide and goes from it to posting", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, email);
  await onboard(page, "Asha");
  await page.getByRole("link", { name: /New here\?/ }).click();
  await expect(page.getByRole("heading", { name: "How Laao works", level: 1 })).toBeVisible({ timeout: T });
  await page.getByRole("link", { name: "I’m flying" }).click();
  await page.getByRole("link", { name: "Post your trip" }).click();
  await expect(page).toHaveURL(/\/post\/trip$/, { timeout: T });
  await expect(page.locator("header").getByRole("link", { name: "How it works" })).toBeVisible();
});
