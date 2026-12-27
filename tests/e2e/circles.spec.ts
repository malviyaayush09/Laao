import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { istDate, onboard, removeTestUsers, signIn } from "./helpers";

/** One person starts a circle, a second joins from the link with no account, is removed, comes back and takes it over. */
const T = 30_000;
const created: string[] = [];
const run = Date.now();
const name = `Malviya family ${run}`;
const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", { auth: { persistSession: false } });
test.afterAll(async () => {
  await removeTestUsers(created);
  await db().from("circles").delete().eq("name", name);
});

const CIRCLE = /\/circles\/([0-9a-f-]{36})$/;
const link = (p: Page) => p.getByLabel("Invite link", { exact: true });
const path = async (p: Page) => new URL(await link(p).inputValue()).pathname;

test("a circle anyone can start, share, look after and close", async ({ browser }) => {
  test.setTimeout(300_000);
  const open = async () => (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  const [a, b] = await Promise.all([open(), open()]);
  const [emailA, emailB] = [`e2e-a-${run}@laao.test`, `e2e-b-${run}@laao.test`];
  created.push(emailA, emailB);

  // Ayush starts one.
  await signIn(a, emailA);
  await onboard(a, "Ayush");
  await a.goto("/post/request?kind=pickup");
  await a.getByRole("link", { name: "Start or join a circle" }).click();
  await expect(a.getByText(/You’re not in a circle yet/)).toBeVisible({ timeout: T });
  const start = a.getByRole("button", { name: "Start circle", exact: true });
  await a.getByLabel("Circle name").fill("Laao Support");
  await start.click();
  await expect(a.getByText(/can’t include “Laao”/)).toBeVisible({ timeout: T });
  await a.getByLabel("Circle name").fill(name);
  await start.click();
  await a.waitForURL(CIRCLE, { timeout: T });
  const circleId = CIRCLE.exec(a.url())?.[1] ?? "";
  await expect(a.getByText("Only you so far.")).toBeVisible();
  const invite = await path(a);
  expect(invite).toMatch(/^\/join\/[a-f0-9]{16}$/);
  const shared = decodeURIComponent((await a.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href")) ?? "");
  expect(shared).toContain(name);
  expect(shared).toContain(await link(a).inputValue());

  // Meera has no account. The invite survives signing in.
  await b.goto(invite);
  await expect(b.getByRole("heading", { name: `Join ${name} on Laao` })).toBeVisible();
  await signIn(b, emailB, { fromHere: true });
  await onboard(b, "Meera", { landsOn: invite });
  await expect(b.getByText("Ayush runs this circle. 1 member.")).toBeVisible({ timeout: T });
  await b.getByRole("button", { name: "Join circle" }).click();
  await b.waitForURL(CIRCLE, { timeout: T });
  await expect(b.getByRole("heading", { name: "2 members" })).toBeVisible();
  await expect(b.getByRole("link", { name: /Ayush/ })).toBeVisible();
  for (const l of ["Remove Ayush", "Make a new link", "Close circle"]) await expect(b.getByRole("button", { name: l })).toHaveCount(0);

  // Being in each other's circle doesn't raise anyone's trust score.
  const { data: people } = await db().from("profile_contacts").select("user_id, email").in("email", [emailA, emailB]);
  const id = (email: string) => (people ?? []).find((p) => p.email === email)?.user_id as string;
  const { data: scores } = await db().from("profiles").select("trust_breakdown").in("id", [id(emailA), id(emailB)]);
  expect(JSON.stringify(scores)).not.toContain("circle_member");

  // A circle-only trip that suits Meera's request.
  await b.goto("/post/request");
  await b.locator("#title").fill(`Kindle ${run}`);
  await b.locator("#category").selectOption("electronics");
  await b.locator("#price").fill("100");
  await b.locator("#currency").selectOption("USD");
  await b.locator("#reward").fill("1500");
  await b.locator("#fromCountry").selectOption("US");
  await b.locator("#deliverTo").selectOption("bengaluru");
  await b.locator("#neededBy").fill(istDate(20));
  await b.locator("#weight").fill("0.3");
  await b.getByRole("button", { name: "Post request", exact: true }).click();
  await b.waitForURL(/\/requests\/[0-9a-f-]{36}/, { timeout: T });
  const request = b.url();
  await a.goto("/post/trip");
  await a.locator("#fromCountry").selectOption("US");
  await a.locator("#fromCityId").selectOption("san-francisco");
  await a.locator("#toCityId").selectOption("bengaluru");
  await a.locator("#arrivalDate").fill(istDate(10));
  await a.locator("main details summary").first().click();
  await a.locator("#visibility").selectOption("circles");
  await a.getByRole("button", { name: "Post trip", exact: true }).click();
  await a.waitForURL(/\/trips\/[0-9a-f-]{36}/, { timeout: T });
  const trip = new URL(a.url()).pathname;
  await b.goto(request);
  const card = b.locator(`a[href$="${trip}"]`).locator("..");
  await expect(card).toContainText("in your circle", { timeout: T });

  // Removed while the trip is still on her screen: the offer is refused, the trip and circle are gone, the old link is dead.
  await card.getByRole("button").click();
  await a.goto(`/circles/${circleId}`);
  await a.getByRole("button", { name: "Remove Meera" }).click();
  await expect(a.getByText(/Meera will stop seeing this circle’s posts/)).toBeVisible();
  await a.getByRole("button", { name: "Remove Meera" }).click();
  await expect(a.getByRole("heading", { name: "1 member" })).toBeVisible({ timeout: T });
  await expect.poll(() => path(a), { timeout: T }).not.toBe(invite);
  await card.getByRole("button", { name: "Send offer" }).click();
  await expect(card.getByRole("alert")).toBeVisible({ timeout: T });
  expect((await db().from("deals").select("id").eq("requester_id", id(emailB))).data).toEqual([]);
  for (const gone of [trip, `/circles/${circleId}`]) {
    await b.goto(gone);
    await expect(b.getByRole("heading", { name: "We couldn't find that." })).toBeVisible({ timeout: T });
  }
  await b.goto(invite);
  await expect(b.getByText(/doesn’t work any more/)).toBeVisible();

  // The new link works. Ayush leaves, so Meera runs it, then closes it.
  const second = await path(a);
  await b.goto(second);
  await b.getByRole("button", { name: "Join circle" }).click();
  await b.waitForURL(CIRCLE, { timeout: T });
  await a.reload();
  await a.getByRole("button", { name: "Leave circle" }).click();
  await expect(a.getByText(/Meera has been here longest/)).toBeVisible();
  await a.getByRole("button", { name: "Leave circle" }).click();
  await a.waitForURL(/\/circles$/, { timeout: T });
  await expect(a.getByText(/You’re not in a circle yet/)).toBeVisible({ timeout: T });
  await b.reload();
  await b.getByRole("button", { name: "Close circle" }).click();
  await b.getByRole("button", { name: "Close circle" }).click();
  await b.waitForURL(/\/circles$/, { timeout: T });
  await expect(b.getByText(/You’re not in a circle yet/)).toBeVisible({ timeout: T });
  await a.goto(second);
  await expect(a.getByText(/doesn’t work any more/)).toBeVisible();
});

test("deleting an account passes on the circles it ran and closes the empty ones", async ({ page }) => {
  test.setTimeout(150_000);
  const [mine, other] = [`e2e-c-${run}@laao.test`, `e2e-d-${run}@laao.test`];
  created.push(mine, other);
  const cousin = (await db().auth.admin.createUser({ email: other, email_confirm: true })).data.user?.id as string;
  await signIn(page, mine);
  await onboard(page, "Ayush");
  const me = (await db().from("profile_contacts").select("user_id").eq("email", mine).single()).data?.user_id as string;
  const { data: made } = await db().from("circles").insert([1, 2].map((n) => ({ name, slug: `e2e-delete-${run}-${n}` }))).select("id");
  const [shared, alone] = (made ?? []).map((c) => c.id as string);
  await db().from("circle_members").insert([
    { circle_id: shared, user_id: me, role: "owner" }, { circle_id: shared, user_id: cousin, role: "member" }, { circle_id: alone, user_id: me, role: "owner" },
  ]);
  await page.goto("/settings/privacy");
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Delete my account permanently" }).click();
  await page.waitForURL((u) => u.pathname === "/", { timeout: T });
  expect((await db().from("circle_members").select("user_id, role").eq("circle_id", shared)).data).toEqual([{ user_id: cousin, role: "owner" }]);
  const { data: open } = await db().from("circles").select("id").in("id", [shared, alone]).eq("is_active", true);
  expect(open).toEqual([{ id: shared }]);
});
