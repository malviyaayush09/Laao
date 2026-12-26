import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { bigPhoto, istDate, onboard, signIn, removeTestUsers } from "./helpers";

/**
 * Spec acceptance: A signs up and posts a trip → B posts a matching request → both see the match with
 * reasons → offer → counter → accept → chat → receipt → landed → handover code → both rate → COMPLETED.
 * Needs: local/dev Supabase with migrations + seed, EMAIL_PROVIDER=mock, `pnpm build` done (webServer runs `pnpm start`).
 */

const SHOTS = path.join("tests", "e2e", "screenshots");
const DEAL_URL = /\/deals\/([0-9a-f-]{36})$/;
const ACTION_TIMEOUT = 30_000;

async function newMobilePage(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "en-IN" });
  return ctx.newPage();
}

const shot = (page: Page, name: string) => page.screenshot({ path: path.join(SHOTS, name), fullPage: true });
const status = (page: Page) => page.getByTestId("deal-status");

const created: string[] = [];
test.afterAll(() => removeTestUsers(created));

test("two users complete a deal end to end", async ({ browser }) => {
  test.setTimeout(360_000);
  mkdirSync(SHOTS, { recursive: true });

  const run = Date.now();
  const emailA = `e2e-a-${run}@laao.test`;
  const emailB = `e2e-b-${run}@laao.test`;
  created.push(emailA, emailB);
  const nameA = `Traveller ${run}`;
  const nameB = `Shopper ${run}`;
  const itemTitle = `AirPods Pro 3 (e2e) ${run}`;

  const a = await newMobilePage(browser);
  const b = await newMobilePage(browser);

  // ---------- A: sign up, onboard, post a trip USA → Bengaluru ----------
  await signIn(a, emailA);
  await onboard(a, nameA);

  await a.goto("/post/trip");
  await a.locator("#fromCountry").selectOption("US");
  await a.locator("#fromCityId").selectOption("san-francisco");
  await a.locator("#toCityId").selectOption("bengaluru");
  await a.locator("#arrivalDate").fill(istDate(10));
  await a.locator("#spareWeightKg").fill("3");
  await a.locator("#maxItemValueRupees").fill("50000");
  await expect(a.getByTestId("earnings-preview")).toContainText(/open request|No open requests/, { timeout: ACTION_TIMEOUT });
  await a.getByRole("button", { name: "Post trip", exact: true }).click();
  await a.waitForURL(/\/trips\/[0-9a-f-]{36}/, { timeout: ACTION_TIMEOUT });
  const tripId = /\/trips\/([0-9a-f-]{36})/.exec(a.url())?.[1] ?? "";
  expect(tripId).toMatch(/^[0-9a-f-]{36}$/);
  await expect(a.getByText("Trip posted. We are matching it now.")).toBeVisible();

  await a.goto("/");
  await expect(a.getByText(`Namaste, ${nameA}`)).toBeVisible();
  await shot(a, "01-home.png");

  // ---------- B: sign up, onboard, post a matching request ----------
  await signIn(b, emailB);
  await onboard(b, nameB);

  await b.goto("/post/request");
  await b.locator("#title").fill(itemTitle);
  await b.locator("#category").selectOption("electronics");
  await b.locator("#price").fill("249");
  await b.locator("#currency").selectOption("USD");
  await b.locator("#indiaPrice").fill("32000");
  await b.locator("#reward").fill("2000");
  await b.locator("#fromCountry").selectOption("US");
  await b.locator("#deliverTo").selectOption("bengaluru");
  await b.locator("#neededBy").fill(istDate(20));
  await b.locator("#weight").fill("0.3");
  // Live quote: landed-cost card and reward suggestion appear after the debounced server call.
  await expect(b.getByRole("heading", { name: "What it costs you" })).toBeVisible({ timeout: ACTION_TIMEOUT });
  await expect(b.getByText(/^Suggested ₹/)).toBeVisible();
  await shot(b, "02-post-request.png");
  await b.getByRole("button", { name: "Post request", exact: true }).click();
  await b.waitForURL(/\/requests\/[0-9a-f-]{36}/, { timeout: ACTION_TIMEOUT });
  const requestId = /\/requests\/([0-9a-f-]{36})/.exec(b.url())?.[1] ?? "";
  expect(requestId).toMatch(/^[0-9a-f-]{36}$/);

  // B sees A's trip under "Trips that match", with reasons.
  await expect(b.getByRole("heading", { name: "Trips that match" })).toBeVisible();
  const tripCard = b.locator(`a[href$="/trips/${tripId}"]`).locator("..");
  await expect(tripCard).toBeVisible({ timeout: ACTION_TIMEOUT });
  await expect(tripCard).toContainText(nameA);
  await expect(tripCard).toContainText("Same route");
  await expect(tripCard).toContainText(/days? before your deadline/);
  await shot(b, "03-request-matches.png");

  // ---------- A: sees the request with reasons, offers ₹1,800 ----------
  await a.goto(`/trips/${tripId}`);
  await expect(a.getByRole("heading", { name: "Requests that match your trip" })).toBeVisible();
  const requestCard = a.locator(`a[href$="/requests/${requestId}"]`).locator("..");
  await expect(requestCard).toBeVisible({ timeout: ACTION_TIMEOUT });
  await expect(requestCard).toContainText(itemTitle);
  await expect(requestCard).toContainText("Same route");
  await expect(requestCard).toContainText(/days? before your deadline/);
  await requestCard.getByRole("button", { name: "Offer to carry", exact: true }).click();
  await requestCard.getByLabel("Reward (₹)", { exact: true }).fill("1800");
  await requestCard.getByRole("button", { name: "Send offer", exact: true }).click();
  await a.waitForURL(DEAL_URL, { timeout: ACTION_TIMEOUT });
  const dealId = DEAL_URL.exec(a.url())?.[1] ?? "";
  expect(dealId).toMatch(/^[0-9a-f-]{36}$/);
  await expect(status(a)).toHaveText("Offer pending");

  // ---------- B: contacts locked during OFFERED; counters ₹2,200 ----------
  await b.goto(`/deals/${dealId}`);
  await expect(status(b)).toHaveText("Offer pending");
  await expect(b.getByTestId("contacts-locked")).toBeVisible();
  await expect(b.getByTestId("contacts")).toHaveCount(0);
  await expect(b.getByText("Your turn to reply")).toBeVisible();
  await expect(b.getByText(`${nameA} offered ₹1,800`)).toBeVisible();
  await b.getByRole("button", { name: "Counter", exact: true }).click();
  await b.getByLabel("Your counter (₹)", { exact: true }).fill("2200");
  await b.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(b.getByText("You offered ₹2,200")).toBeVisible({ timeout: ACTION_TIMEOUT });
  await expect(b.getByText(/^Waiting for their reply/)).toBeVisible();
  await shot(b, "04-deal-offer.png");

  // ---------- A: accepts ₹2,200 → contacts unlock for both ----------
  await a.reload();
  await expect(a.getByText("Your turn to reply")).toBeVisible();
  await a.getByRole("button", { name: "Accept ₹2,200", exact: true }).click();
  await expect(status(a)).toHaveText("Accepted", { timeout: ACTION_TIMEOUT });
  await expect(a.getByTestId("contacts")).toBeVisible();
  await expect(a.getByTestId("contacts")).toContainText(emailB);
  await expect(a.getByTestId("contacts-locked")).toHaveCount(0);

  await b.reload();
  await expect(status(b)).toHaveText("Accepted");
  await expect(b.getByTestId("contacts")).toBeVisible();
  await expect(b.getByTestId("contacts")).toContainText(emailA);

  // ---------- Chat: A sends the "Bought it!" quick reply, B sees it ----------
  await a.getByRole("link", { name: "Open chat", exact: true }).click();
  await a.waitForURL(new RegExp(`/deals/${dealId}/chat$`), { timeout: ACTION_TIMEOUT });
  await a.getByRole("button", { name: "Bought it!", exact: true }).click();
  const chatA = a.getByRole("list", { name: "Chat" });
  await expect(chatA.getByText("Bought it!", { exact: true })).toBeVisible({ timeout: ACTION_TIMEOUT });

  await b.goto(`/deals/${dealId}/chat`);
  const chatB = b.getByRole("list", { name: "Chat" });
  await expect(chatB.getByText("Bought it!", { exact: true })).toBeVisible({ timeout: ACTION_TIMEOUT });
  await shot(b, "05-chat.png");

  // A phone-sized photo in chat is shrunk and arrives for the other side.
  await b.locator('input[type="file"]').setInputFiles({ name: "IMG_2040.png", mimeType: "image/png", buffer: bigPhoto() });
  await expect(chatA.locator("img")).toBeVisible({ timeout: ACTION_TIMEOUT });

  // ---------- A: receipt upload → Bought; departed → In transit; landed → Landed ----------
  await a.goto(`/deals/${dealId}`);
  const receipt = a.getByLabel("Receipt photo or PDF", { exact: true });
  await receipt.setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(12 * 1024 * 1024, 1) });
  await a.getByRole("button", { name: "Upload receipt and mark bought", exact: true }).click();
  await expect(a.getByText("This file is 12 MB and the limit is 4 MB.", { exact: false })).toBeVisible();
  await expect(status(a)).toHaveText("Accepted");
  await receipt.setInputFiles({ name: "IMG_2041.png", mimeType: "image/png", buffer: bigPhoto() });
  await a.getByRole("button", { name: "Upload receipt and mark bought", exact: true }).click();
  await expect(status(a)).toHaveText("Bought", { timeout: ACTION_TIMEOUT });
  await expect(a.getByRole("button", { name: "View receipt", exact: true })).toBeVisible();

  await a.getByRole("button", { name: "I've departed", exact: true }).click();
  await expect(status(a)).toHaveText("In transit", { timeout: ACTION_TIMEOUT });
  await a.getByRole("button", { name: "I've landed", exact: true }).click();
  await expect(status(a)).toHaveText("Landed", { timeout: ACTION_TIMEOUT });

  // ---------- B: reveals the handover code ----------
  await b.goto(`/deals/${dealId}`);
  await expect(status(b)).toHaveText("Landed");
  await b.getByRole("button", { name: "Show my handover code", exact: true }).click();
  const codeEl = b.getByTestId("handover-code");
  await expect(codeEl).toHaveText(/^\d{6}$/, { timeout: ACTION_TIMEOUT });
  const handoverCode = ((await codeEl.textContent()) ?? "").trim();

  // ---------- A: enters the code → Delivered ----------
  await a.reload();
  const codeInput = a.getByLabel("Enter the shopper's 6-digit code", { exact: true });
  await codeInput.fill(handoverCode);
  await expect(codeInput).toHaveValue(handoverCode);
  await a.getByRole("button", { name: "Confirm handover", exact: true }).click();
  await expect(status(a)).toHaveText("Delivered", { timeout: ACTION_TIMEOUT });

  // ---------- Both rate 5 stars ----------
  await expect(a.getByRole("heading", { name: `Rate ${nameB}` })).toBeVisible();
  await a.getByRole("radio", { name: "5", exact: true }).check({ force: true });
  await a.getByRole("button", { name: "Submit rating", exact: true }).click();
  await expect(a.getByText(/^Thanks! Ratings show once both of you rate/)).toBeVisible({ timeout: ACTION_TIMEOUT });

  await b.reload();
  await expect(status(b)).toHaveText("Delivered");
  await expect(b.getByRole("heading", { name: `Rate ${nameA}` })).toBeVisible();
  await b.getByRole("radio", { name: "5", exact: true }).check({ force: true });
  await b.getByRole("button", { name: "Submit rating", exact: true }).click();
  await expect(status(b)).toHaveText("Completed", { timeout: ACTION_TIMEOUT });

  // ---------- Final: COMPLETED for both, after a fresh load ----------
  await b.reload();
  await expect(status(b)).toHaveText("Completed");
  await expect(b.getByText("Their rating of you: 5★")).toBeVisible();
  await a.reload();
  await expect(status(a)).toHaveText("Completed");
  await expect(a.getByText("Their rating of you: 5★")).toBeVisible();
  await shot(a, "06-deal-completed.png");

  await a.context().close();
  await b.context().close();
});
