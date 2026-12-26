import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { bigPhoto, istDate, onboard, removeTestUsers, signIn } from "./helpers";

/** Pick up and bring, in one sitting: refused at the door, then collected and given back, then carried all the way. */
const T = 30_000;
const created: string[] = [];
let circle = "";
const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", { auth: { persistSession: false } });
test.afterAll(async () => {
  await removeTestUsers(created);
  if (circle) await db().from("circles").delete().eq("id", circle);
});

const status = (p: Page) => p.getByTestId("deal-status");

test("an item that is already bought is collected, checked and brought home", async ({ browser }) => {
  test.setTimeout(420_000);
  const run = Date.now();
  const open = async () => (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  const [a, b] = await Promise.all([open(), open()]);
  const [emailA, emailB] = [`e2e-a-${run}@laao.test`, `e2e-b-${run}@laao.test`];
  created.push(emailA, emailB);
  await Promise.all([signIn(a, emailA).then(() => onboard(a, "Rohan")), signIn(b, emailB).then(() => onboard(b, "Priya"))]);

  // Outside a circle, the shopper can't ask.
  await b.goto("/post/request?kind=pickup");
  await expect(b.getByText(/Pickups work only between people in the same circle/)).toBeVisible();
  const { data: people } = await db().from("profile_contacts").select("user_id, email").in("email", [emailA, emailB]);
  circle = (await db().from("circles").insert({ name: `Pickup ${run}`, slug: `pickup-${run}` }).select("id").single()).data?.id as string;
  await db().from("circle_members").insert((people ?? []).map((p) => ({ circle_id: circle, user_id: p.user_id as string })));

  await a.goto("/post/trip");
  await a.locator("#fromCountry").selectOption("US");
  await a.locator("#fromCityId").selectOption("san-francisco");
  await a.locator("#toCityId").selectOption("bengaluru");
  await a.locator("#arrivalDate").fill(istDate(12));
  await a.getByLabel("I can also pick up things that are already bought").check();
  await a.getByRole("button", { name: "Post trip", exact: true }).click();
  await a.waitForURL(/\/trips\/[0-9a-f-]{36}/, { timeout: T });
  const tripUrl = a.url();

  // The list is capped, and must be promised.
  await b.goto("/post/request?kind=pickup");
  await b.locator("#title").fill(`AirPods from Meera ${run}`);
  await b.getByLabel("Item 1", { exact: true }).fill("AirPods Pro 3, white");
  await b.getByLabel("Value of item 1 in ₹").fill("26000");
  await expect(b.getByText("The total can be at most ₹25,000 for now.")).toBeVisible();
  await b.getByLabel("Value of item 1 in ₹").fill("21290");
  await b.locator("#pickupCity").selectOption("san-francisco");
  await b.locator("#deliverTo").selectOption("bengaluru");
  await b.locator("#reward").fill("2200");
  const post = b.getByRole("button", { name: "Post request", exact: true });
  await expect(post).toBeDisabled();
  await b.locator("#promise").check();
  await post.click();
  await b.waitForURL(/\/requests\/[0-9a-f-]{36}/, { timeout: T });
  const requestId = /requests\/([0-9a-f-]{36})/.exec(b.url())?.[1] ?? "";
  await expect(b.getByRole("heading", { name: "What’s inside" })).toBeVisible();

  const agree = async () => {
    await a.goto(tripUrl);
    const card = a.locator(`a[href$="/requests/${requestId}"]`).locator("..");
    await expect(card).toContainText("Pick up in San Francisco, to Bengaluru", { timeout: T });
    await card.getByRole("button", { name: "Offer to carry" }).click();
    await card.getByRole("button", { name: "Send offer" }).click();
    await a.waitForURL(/\/deals\/[0-9a-f-]{36}$/, { timeout: T });
    await b.goto(new URL(a.url()).pathname);
    await b.getByRole("button", { name: "Accept ₹2,200" }).click();
    await expect(status(b)).toHaveText("Accepted", { timeout: T });
    await a.reload();
    await expect(a.getByText(/hasn’t shared the address yet/)).toBeVisible();
    await b.getByLabel("Who has it?").fill("Meera");
    await b.getByLabel("Their phone number").fill("+1 (408) 555-0100");
    await b.getByLabel("Address and how to get in").fill("1 Example Street, San Jose, CA. Ring twice.");
    await b.getByLabel(/They’ve agreed to me sharing/).check();
    await b.getByRole("button", { name: "Share with the traveller" }).click();
    await b.getByRole("button", { name: "Show the pickup code" }).click({ timeout: T });
    const code = ((await b.getByTestId("pickup-code").textContent({ timeout: T })) ?? "").trim();
    expect(code).toMatch(/^\d{6}$/);
    await a.reload();
    await expect(a.getByText("1 Example Street, San Jose")).toBeVisible();
    return code;
  };
  const photos = async () => {
    for (const n of [1, 2]) {
      await a.getByTestId("pickup-photo").setInputFiles({ name: `p${n}.png`, mimeType: "image/png", buffer: bigPhoto(300) });
      await expect(a.getByTestId("photo-count")).toContainText(n === 1 ? "1 photo added" : "2 photos added", { timeout: T });
    }
  };
  const tick = async () => { for (const l of [/I opened it/, /exactly what’s on the list/, /Nothing is sealed/, /carry it as my own/]) await a.getByLabel(l).check(); };
  const take = a.getByRole("button", { name: "I’ve got it", exact: true });

  // 1. Refused at the door: the right code alone isn't enough, and saying no is free.
  let code = await agree();
  await a.locator("#pcode").fill(code);
  await take.click();
  await expect(a.getByText(/Tick every check first/)).toBeVisible({ timeout: T });
  await tick();
  await take.click();
  await expect(a.getByText("Add at least 2 photos first.")).toBeVisible({ timeout: T });
  await expect(status(a)).toHaveText("Accepted");
  await a.getByRole("button", { name: "Refuse this item" }).click();
  await a.getByLabel("What happened?").selectOption("sealed");
  await a.getByRole("button", { name: "Refuse and end the deal" }).click();
  await expect(status(a)).toHaveText("Cancelled", { timeout: T });

  // 2. Collected, then the flight falls through and it goes back.
  code = await agree();
  await tick();
  await photos();
  await a.locator("#pcode").fill(code === "000000" ? "111111" : "000000");
  await take.click();
  await expect(a.getByText(/^Wrong code/)).toBeVisible({ timeout: T });
  await a.locator("#pcode").fill(code);
  await take.click();
  await expect(status(a)).toHaveText("Collected", { timeout: T });
  await b.reload();
  await expect(b.getByRole("img", { name: "Pickup photo 2" })).toBeVisible();
  await a.getByRole("button", { name: "I can’t fly, I need to give it back" }).click();
  await expect(a.getByText(/The deal ends when they confirm/)).toBeVisible({ timeout: T });
  await expect(a.getByRole("button", { name: "I've departed" })).toHaveCount(0);
  await b.reload();
  await b.getByRole("button", { name: "It’s been returned" }).click();
  await expect(status(b)).toHaveText("Cancelled", { timeout: T });

  // 3. All the way home. The shopper owes the reward only.
  code = await agree();
  await expect(b.getByText("You pay ₹2,200 at handover")).toBeVisible();
  await tick();
  await photos();
  await a.locator("#pcode").fill(code);
  await take.click();
  await expect(status(a)).toHaveText("Collected", { timeout: T });
  await a.screenshot({ path: "tests/e2e/screenshots/07-pickup-collected.png", fullPage: true });
  await a.getByRole("button", { name: "I've departed" }).click();
  await expect(status(a)).toHaveText("In transit", { timeout: T });
  await a.getByRole("button", { name: "I've landed" }).click();
  await expect(status(a)).toHaveText("Landed", { timeout: T });
  await b.reload();
  await b.getByRole("button", { name: "Show my handover code" }).click();
  const handover = ((await b.getByTestId("handover-code").textContent({ timeout: T })) ?? "").trim();
  await a.locator("#hcode").fill(handover);
  await a.getByRole("button", { name: "Confirm handover" }).click();
  await expect(status(a)).toHaveText("Delivered", { timeout: T });

  // Refusing and giving back left the traveller's trust alone.
  const me = (people ?? []).find((p) => p.email === emailA)?.user_id as string;
  const { data: held } = await db().from("deals").select("cancelled_by").eq("traveller_id", me).eq("status", "CANCELLED");
  expect(held).toEqual([{ cancelled_by: null }, { cancelled_by: null }]);
});
