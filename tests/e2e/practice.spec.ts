import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { bigPhoto, istDate, onboard, removeTestUsers, signIn } from "./helpers";

/** Walks both sides of a pickup with Priya. Needs `pnpm practice` running:  PRACTICE=1 pnpm e2e practice */
test.skip(process.env.PRACTICE !== "1", "needs the practice partner running");
const T = 90_000;
const created: string[] = [];
test.afterAll(() => removeTestUsers(created));

const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", { auth: { persistSession: false } });
const status = (p: Page, s: string) => expect(async () => { await p.reload(); await expect(p.getByTestId("deal-status")).toHaveText(s, { timeout: 3_000 }); }).toPass({ timeout: T });
/** Presses a button and waits until the server has answered, as nobody leaves within a millisecond. */
const press = (p: Page, name: string) => Promise.all([p.waitForResponse((r) => r.request().method() === "POST" && new URL(r.url()).pathname.startsWith("/deals/")), p.getByRole("button", { name, exact: true }).click()]);
const rate = async (p: Page) => {
  await p.getByRole("radio", { name: "5", exact: true }).check({ force: true });
  await press(p, "Submit rating");
  await status(p, "Completed");
};

test("one person can walk a pickup with Priya, from either side", async ({ browser }) => {
  test.setTimeout(420_000);
  const { data: circle } = await db().from("circles").select("invite_code").eq("slug", "practice").single();
  const run = Date.now();
  const start = async (tag: string) => {
    const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
    created.push(`e2e-${tag}-${run}@laao.test`);
    await signIn(p, `e2e-${tag}-${run}@laao.test`);
    await onboard(p, "Rohan");
    return p;
  };
  const join = async (p: Page) => {
    await p.goto(`/join/${circle?.invite_code as string}`);
    await p.getByRole("button", { name: "Join circle" }).click();
    await p.waitForURL(/\/circles/, { timeout: T });
  };

  const traveller = async () => {
    const p = await start("a");
    await p.goto("/post/trip");
    await p.locator("#fromCountry").selectOption("US");
    await p.locator("#fromCityId").selectOption("san-francisco");
    await p.locator("#toCityId").selectOption("bengaluru");
    await p.locator("#arrivalDate").fill(istDate(12));
    await p.getByLabel("I can also pick up things that are already bought").check();
    await p.getByRole("button", { name: "Post trip", exact: true }).click();
    await p.waitForURL(/\/trips\/[0-9a-f-]{36}/, { timeout: T });
    const trip = p.url();
    // Joining after posting still brings up the pickup.
    await expect(p.getByText(/cousin Meera/)).toHaveCount(0);
    await join(p);
    await p.goto(trip);
    const card = p.locator("a", { hasText: "cousin Meera" }).first().locator("..");
    await card.getByRole("button", { name: "Offer to carry" }).click();
    await card.getByRole("button", { name: "Send offer" }).click();
    await p.waitForURL(/\/deals\/[0-9a-f-]{36}$/, { timeout: T });
    await status(p, "Accepted");
    const deal = p.url();
    await expect(async () => { await p.goto(`${deal}/chat`); await expect(p.getByText(/pickup code is \d{6}/)).toBeVisible({ timeout: 3_000 }); }).toPass({ timeout: T });
    const said = async (re: RegExp) => re.exec((await p.getByText(re).first().textContent()) ?? "")?.[1] ?? "";
    const code = await said(/pickup code is (\d{6})/);
    await p.goto(deal);
    await expect(p.getByText("AirPods Pro 3, white")).toBeVisible();
    for (const l of [/I opened it/, /exactly what’s on the list/, /Nothing is sealed/, /carry it as my own/]) await p.getByLabel(l).check();
    for (const n of [1, 2]) {
      await p.getByTestId("pickup-photo").setInputFiles({ name: "p.png", mimeType: "image/png", buffer: bigPhoto(300) });
      await expect(p.getByTestId("photo-count")).toContainText(n === 1 ? "1 photo added" : "2 photos added", { timeout: T });
    }
    await p.locator("#pcode").fill(code);
    await p.getByRole("button", { name: "I’ve got it", exact: true }).click();
    await expect(p.getByTestId("deal-status")).toHaveText("Collected", { timeout: T });
    await p.getByRole("button", { name: "I've departed" }).click();
    await expect(p.getByTestId("deal-status")).toHaveText("In transit", { timeout: T });
    await p.getByRole("button", { name: "I've landed" }).click();
    await expect(p.getByTestId("deal-status")).toHaveText("Landed", { timeout: T });
    await expect(async () => { await p.goto(`${deal}/chat`); await expect(p.getByText(/handover code is \d{6}/)).toBeVisible({ timeout: 3_000 }); }).toPass({ timeout: T });
    const handover = await said(/handover code is (\d{6})/);
    await p.goto(deal);
    await p.locator("#hcode").fill(handover);
    await p.getByRole("button", { name: "Confirm handover" }).click();
    await expect(p.getByTestId("deal-status")).toHaveText("Delivered", { timeout: T });
    await rate(p);
  };

  const shopper = async () => {
    const p = await start("b");
    await join(p);
    await p.goto("/post/request?kind=pickup");
    await p.locator("#title").fill(`Shoes at my aunt's ${run}`);
    await p.getByLabel("Item 1", { exact: true }).fill("Running shoes, size 9");
    await p.getByLabel("Value of item 1 in ₹").fill("9000");
    await p.locator("#pickupCity").selectOption("san-francisco");
    await p.locator("#deliverTo").selectOption("bengaluru");
    await p.locator("#reward").fill("1500");
    await p.locator("#promise").check();
    await p.getByRole("button", { name: "Post request", exact: true }).click();
    await p.waitForURL(/\/requests\/[0-9a-f-]{36}/, { timeout: T });
    const card = p.locator("a", { hasText: "Priya (practice)" }).first().locator("..");
    await card.getByRole("button", { name: "Invite this traveller" }).click();
    await card.getByRole("button", { name: "Send offer" }).click();
    await p.waitForURL(/\/deals\/[0-9a-f-]{36}$/, { timeout: T });
    const deal = p.url();
    await status(p, "Accepted");
    await p.getByLabel("Who has it?").fill("Aunt Leela");
    await p.getByLabel("Their phone number").fill("+1 408 555 0101");
    await p.getByLabel("Address and how to get in").fill("2 Example Street, San Jose, CA");
    await p.getByLabel(/They’ve agreed to me sharing/).check();
    await p.getByRole("button", { name: "Share with the traveller" }).click();
    await status(p, "Collected");
    await expect(p.getByRole("img", { name: "Pickup photo 2" })).toBeVisible();
    await status(p, "Landed");
    await p.getByRole("button", { name: "Show my handover code" }).click();
    const code = ((await p.getByTestId("handover-code").textContent({ timeout: T })) ?? "").trim();
    await p.goto(`${deal}/chat`);
    await p.locator("#msg").fill(code);
    await press(p, "Send");
    await p.goto(deal);
    await status(p, "Delivered");
    await rate(p);
  };
  await Promise.all([traveller(), shopper()]);
});
