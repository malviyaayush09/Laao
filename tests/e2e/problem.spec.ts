import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { bigPhoto, istDate, onboard, removeTestUsers, signIn } from "./helpers";

/** A request with photos becomes a deal, something goes wrong, and an admin settles it. Then a circle: who joined, and reporting it. */
const T = 30_000;
const created: string[] = [];
const run = Date.now();
const item = `Headphones ${run}`;
const circle = `Flat 4B ${run}`;
/**
 * One admin account used by every run. The admin log can't be changed, so somebody who has made a decision can't be deleted.
 * It has the role only while this test runs.
 */
const ADMIN = "e2e-admin@laao.test";
const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", { auth: { persistSession: false } });
const idOf = async (email: string) => (await db().from("profile_contacts").select("user_id").eq("email", email).single()).data?.user_id as string;

test.afterAll(async () => {
  const admin = await idOf(ADMIN);
  if (admin) await db().from("user_roles").delete().eq("user_id", admin);
  const ids = await Promise.all(created.map((e) => idOf(e).catch(() => "")));
  // Real admins on this database were told about these made-up problems too: take those alerts back.
  await db().from("notifications").delete().eq("event", "admin_review").like("body_params->>title", `%${run}%`);
  for (const id of ids.filter(Boolean)) await db().from("notifications").delete().eq("event", "admin_review").like("dedupe_key", `%${id}%`);
  await db().from("circles").delete().eq("name", circle);
  await removeTestUsers(created);
});

test("photos on a request, a problem on its deal, and Laao's decision", async ({ browser }) => {
  test.setTimeout(300_000);
  const open = async () => (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  const [a, b, c] = await Promise.all([open(), open(), open()]);
  const [emailA, emailB] = [`e2e-a-${run}@laao.test`, `e2e-b-${run}@laao.test`];
  created.push(emailA, emailB);
  await db().from("profiles").update({ onboarded_at: null }).eq("id", (await idOf(ADMIN)) ?? "00000000-0000-0000-0000-000000000000"); // joins afresh each time
  const join = async (p: Page, email: string, name: string) => { await signIn(p, email); await onboard(p, name); };
  await Promise.all([join(a, emailA, "Ayush"), join(b, emailB, "Meera"), join(c, ADMIN, "Laao team")]);
  const [idA, idC] = await Promise.all([idOf(emailA), idOf(ADMIN)]);
  await db().from("user_roles").insert({ user_id: idC, role: "admin" });
  const { data: trip } = await db().from("trips").insert({
    traveller_id: idA, from_country: "US", from_city: "San Francisco", to_city_id: "bengaluru", arrival_date: istDate(10), spare_weight_kg: 3, max_item_value_paise: 5_000_000,
  }).select("id").single();

  // Meera asks for something and shows it. A photo can be dropped again before posting.
  await b.goto("/post/request");
  await b.locator("#title").fill(item);
  await b.locator("#category").selectOption("electronics");
  await b.locator("#price").fill("100");
  await b.locator("#currency").selectOption("USD");
  await b.locator("#reward").fill("1500");
  await b.locator("#fromCountry").selectOption("US");
  await b.locator("#deliverTo").selectOption("bengaluru");
  await b.locator("#neededBy").fill(istDate(20));
  await b.locator("#weight").fill("0.3");
  const pick = b.locator('input[type="file"]');
  await pick.setInputFiles([{ name: "front.png", mimeType: "image/png", buffer: bigPhoto(900) }, { name: "box.png", mimeType: "image/png", buffer: bigPhoto(300) }]);
  await expect(b.getByRole("img", { name: /^Photo \d of the item$/ })).toHaveCount(2);
  await b.getByRole("button", { name: "Remove photo 2" }).click();
  await b.getByRole("button", { name: "Post request", exact: true }).click();
  await b.waitForURL(/\/requests\/[0-9a-f-]{36}/, { timeout: T });
  const request = new URL(b.url()).pathname;
  const requestId = request.split("/").pop() ?? "";
  const photos = (p: Page) => p.getByRole("img", { name: /^Photo \d of the item$/ });
  const loaded = (p: Page) => expect.poll(() => photos(p).first().evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: T }).toBeGreaterThan(0);
  await expect(photos(b)).toHaveCount(1);
  await loaded(b);
  // Three at most: the button goes once there is no room.
  await b.locator('input[type="file"]').setInputFiles([1, 2, 3].map((n) => ({ name: `more-${n}.png`, mimeType: "image/png", buffer: bigPhoto(200 + n) })));
  await expect(photos(b)).toHaveCount(3, { timeout: T });
  await expect(b.locator('input[type="file"]')).toHaveCount(0);
  await b.getByRole("button", { name: "Remove photo 3" }).click();
  await expect(photos(b)).toHaveCount(2, { timeout: T });
  // Redrawn on the phone, so nothing the camera hid inside is left: always a plain JPEG.
  expect((await db().from("request_photos").select("storage_path").eq("request_id", requestId)).data?.every((p) => String(p.storage_path).endsWith(".jpg"))).toBe(true);

  // Ayush sees the photos but can't change them, reports the request, then offers to bring it.
  await a.goto(`${request}?trip=${trip?.id}`);
  await expect(photos(a)).toHaveCount(2);
  await expect(a.getByRole("button", { name: /Remove photo/ })).toHaveCount(0);
  await a.getByRole("button", { name: "Report this request" }).click();
  await a.getByRole("button", { name: "Send report" }).click();
  await expect(a.getByText("Thanks", { exact: false }).first()).toBeVisible({ timeout: T });
  await a.getByRole("button", { name: "Offer to carry", exact: true }).click();
  await a.getByRole("button", { name: "Send offer", exact: true }).click();
  await a.waitForURL(/\/deals\/[0-9a-f-]{36}$/, { timeout: T });
  const deal = new URL(a.url()).pathname;
  await expect(photos(a)).toHaveCount(2);
  await expect(a.getByRole("button", { name: "Something went wrong" })).toHaveCount(0); // nothing agreed yet

  // Home shows Meera the one thing to do.
  await b.goto("/");
  await expect(b.getByRole("heading", { name: "Do this next" })).toBeVisible();
  await expect(b.locator(`a[href$="${deal}"]`)).toHaveCount(1);
  await b.goto(deal);
  await b.getByRole("button", { name: /^Accept ₹/ }).click();
  await expect(b.getByTestId("deal-status")).toHaveText("Accepted", { timeout: T });
  await b.goto("/");
  await expect(b.getByText(/^Nothing to do right now/)).toBeVisible();
  await expect(b.getByRole("heading", { name: "Coming to you" })).toBeVisible();

  // Something goes wrong. It needs a sentence, and it stops the deal.
  await b.goto(deal);
  await b.getByRole("button", { name: "Something went wrong" }).click();
  await b.getByLabel("What happened?").selectOption("payment");
  await b.getByLabel("Tell us more").fill("Help");
  await b.getByRole("button", { name: "Stop the deal and tell Laao" }).click();
  await expect(b.getByText("Add a sentence or two so we can help.")).toBeVisible();
  await b.getByLabel("Tell us more").fill("He wants the money before buying it.");
  await b.getByRole("button", { name: "Stop the deal and tell Laao" }).click();
  await expect(b.getByTestId("deal-status")).toHaveText("Problem reported", { timeout: T });
  await expect(b.getByTestId("problem")).toContainText("Reported by you");

  await a.goto(deal);
  await expect(a.getByTestId("problem")).toContainText("Reported by Meera");
  await expect(a.getByTestId("problem")).toContainText("He wants the money before buying it.");
  for (const n of ["Upload receipt and mark bought", "Something went wrong"]) await expect(a.getByRole("button", { name: n })).toHaveCount(0);
  await a.goto("/notifications");
  await expect(a.getByText(`Problem reported: ${item}`)).toBeVisible();

  // Ayush can't open Moderation. The admin gets an alert, reads it all in one place and has to say why.
  await a.goto("/admin/moderation");
  await expect(a.getByTestId("problem-deal")).toHaveCount(0);
  await c.goto("/notifications");
  await c.getByRole("link", { name: new RegExp(item) }).or(c.getByText(`Waiting for you in Moderation: ${item}`)).first().click();
  await c.waitForURL(/\/admin\/moderation/, { timeout: T });
  const row = c.getByTestId("problem-deal").filter({ hasText: item });
  await expect(row).toContainText("Reported by Meera: A problem with the money");
  await expect(row).toContainText(emailA);
  await row.getByRole("button", { name: "Call the deal off" }).click();
  await expect(row.getByText("Write a sentence first. Both people will read it.")).toBeVisible();
  await row.getByLabel("What did you decide, and why?").fill("Nothing was bought or paid, so this is called off.");
  await row.getByRole("button", { name: "Call the deal off" }).click();
  await expect(row).toHaveCount(0, { timeout: T });

  for (const p of [a, b]) {
    await p.goto(deal);
    await expect(p.getByTestId("deal-status")).toHaveText("Called off");
    await expect(p.getByTestId("problem")).toContainText("Nothing was bought or paid, so this is called off.");
  }
  expect((await db().from("requests").select("status").eq("id", requestId).single()).data?.status).toBe("open");

  // A circle: whoever runs it hears who joined, and a member can report it.
  const { data: made } = await db().from("circles").insert({ name: circle, slug: `e2e-problem-${run}`, created_by: idA }).select("id, invite_code").single();
  await db().from("circle_members").insert({ circle_id: made?.id, user_id: idA, role: "owner" });
  await b.goto(`/join/${made?.invite_code}`);
  await b.getByRole("button", { name: "Join circle" }).click();
  await b.waitForURL(/\/circles\/[0-9a-f-]{36}$/, { timeout: T });
  await a.goto("/notifications");
  await expect(a.getByText(`Meera joined ${circle}`)).toBeVisible({ timeout: T });
  await a.goto(`/circles/${made?.id}`);
  await expect(a.getByRole("button", { name: "Report this circle" })).toHaveCount(0);
  await b.getByRole("button", { name: "Report this circle" }).click();
  await b.getByLabel("What’s wrong?").fill(`Strangers here ${run}`);
  await b.getByRole("button", { name: "Send report" }).click();
  await expect(b.getByText("Thanks", { exact: false }).first()).toBeVisible({ timeout: T });
  await c.goto("/admin/moderation");
  const about = c.getByRole("listitem").filter({ hasText: `Strangers here ${run}` });
  await expect(about).toContainText("About a circle");
  await about.getByRole("link", { name: "Open it" }).click();
  await expect(c.getByRole("heading", { name: circle })).toBeVisible({ timeout: T });

});
