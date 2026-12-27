/**
 * Design review: screenshots of the main screens (phone, dark, desktop) and a horizontal-overflow audit at 360–1920 px.
 * Creates two throwaway users with a trip, a request and a deal, and deletes them afterwards.
 * Needs a running production build with EMAIL_PROVIDER=mock:  REVIEW_BASE=http://localhost:3100 pnpm tsx tests/perf/ui-review.ts [shots] [overflow]
 * `keep` saves the login and page list for look.ts and leaves the users in place; the next run removes them.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { bigPhoto, onboard, signIn } from "../e2e/helpers";
import type { Database } from "../../src/server/db/types";

const BASE = process.env.REVIEW_BASE ?? "http://localhost:3100";
const OUT = process.env.REVIEW_OUT ?? "tests/perf/reports/ui";
const only = process.argv.slice(2);
const run = (k: string) => only.length === 0 || only.includes(k);
mkdirSync(OUT, { recursive: true });

const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", { auth: { persistSession: false } });
const day = (n: number) => new Date(Date.now() + 5.5 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
function check<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error || r.data === null || r.data === undefined) throw new Error(r.error?.message ?? "no data");
  return r.data;
}

const browser = await chromium.launch();
const ids: string[] = [];
let circle = "";
const tag = Date.now();
const photoPaths: string[] = [];
// Users left behind by an interrupted run of this script.
const { data: old } = await db.from("profile_contacts").select("user_id").like("email", "ui-%@laao.test");
ids.push(...(old ?? []).map((o) => o.user_id));
const t0 = Date.now();
const lap = (m: string) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${m}`);
try {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const email = `ui-${tag}@laao.test`;
  await signIn(page, email);
  await onboard(page, "Rohan Mehta");
  const me = check(await db.from("profile_contacts").select("user_id").eq("email", email).single()).user_id;
  const made = await db.auth.admin.createUser({ email: `ui-b-${tag}@laao.test`, email_confirm: true });
  if (made.error) throw made.error;
  const priya = made.data.user.id;
  ids.push(me, priya);
  await db.from("profiles").update({ display_name: "Priya Nair", home_city_id: "bengaluru", onboarded_at: new Date().toISOString(), trust_score: 45 }).eq("id", priya);
  await db.from("profile_contacts").update({ phone_e164: "+919845012345" }).eq("user_id", priya);

  const mkReq = async (title: string) => check(await db.from("requests").insert({
    requester_id: priya, title, category_slug: "electronics", price_minor: 24_900, price_currency: "USD", price_inr_paise: 2_129_000, india_price_paise: 3_200_000,
    reward_paise: 200_000, from_country: "US", deliver_city_id: "bengaluru", needed_by: day(24), est_weight_kg: 0.3, notes: "White, sealed box please.",
  }).select("id").single()).id;
  const trip = check(await db.from("trips").insert({
    traveller_id: me, from_country: "US", from_city: "San Francisco (SFO)", to_city_id: "bengaluru", arrival_date: day(10), departure_date: day(9),
    spare_weight_kg: 3, max_item_value_paise: 5_000_000, handover_options: ["meetup", "airport"],
  }).select("id").single()).id;
  const mkDeal = async (title: string, events: [Database["public"]["Enums"]["deal_status"], string, string][]) => {
    const d = check(await db.rpc("create_deal", { p_trip_id: trip, p_request_id: await mkReq(title), p_by_side: "requester", p_by_user: priya, p_reward_paise: 220_000, p_message: "Can you bring this?", p_offer_expires_at: new Date(Date.now() + 40 * 3_600_000).toISOString(), p_fee_paise: 0 }));
    for (const [from, ev, kind] of events) {
      check(await db.rpc("apply_deal_transition", { p_deal_id: d.id, p_expected: from, p_event: ev, p_actor_id: kind === "traveller" ? me : priya, p_actor_kind: kind, p_patch: ev === "accept" ? { purchase_deadline: day(6) } : {} }));
    }
    return d.id;
  };
  const [offer, flying] = await Promise.all([
    mkDeal("Kindle Paperwhite 16 GB", []),
    mkDeal("AirPods Pro 3, white", [["OFFERED", "accept", "traveller"], ["ACCEPTED", "purchase", "traveller"], ["PURCHASED", "depart", "traveller"]]),
  ]);
  await db.from("messages").insert([
    { deal_id: flying, sender_id: priya, body: "Hi Rohan, thanks for doing this. White ones if they have them." },
    { deal_id: flying, sender_id: me, body: "Got them. Receipt is in the deal." }, { deal_id: flying, sender_id: me, quick_reply_key: "quick_meet" },
    { deal_id: flying, sender_id: priya, body: "Indiranagar metro works for me. Can I pay advance on UPI?", safety_flags: ["advance_payment"] },
  ], { defaultToNull: false });
  // Pick up and bring: ready to collect and collected (as the traveller), and address still to share (as the shopper).
  circle = check(await db.from("circles").insert({ name: `Review ${tag}`, slug: `review-${tag}` }).select("id").single()).id;
  await db.from("circle_members").insert([me, priya].map((user_id) => ({ circle_id: circle, user_id, role: user_id === me ? "owner" : "member" })));
  const invite = check(await db.from("circles").insert({ name: `Review ${tag} invite`, slug: `review-${tag}-2`, description: "Cousins in Bengaluru, Pune and San Jose." }).select("id, invite_code").single());
  await db.from("circle_members").insert({ circle_id: invite.id, user_id: priya, role: "owner" });
  await db.from("trips").update({ from_city_id: "san-francisco", accepts_pickups: true }).eq("id", trip);
  const priyaTrip = check(await db.from("trips").insert({
    traveller_id: priya, from_country: "US", from_city: "San Francisco", from_city_id: "san-francisco", accepts_pickups: true, to_city_id: "bengaluru", arrival_date: day(10), departure_date: day(9),
    spare_weight_kg: 3, max_item_value_paise: 5_000_000, handover_options: ["meetup"],
  }).select("id").single()).id;
  const mkPickup = async (shopper: string, tripId: string, address: boolean, photos: number) => {
    const r = check(await db.from("requests").insert({
      kind: "pickup", visibility: "circles", requester_id: shopper, pickup_city_id: "san-francisco", from_country: "US", title: "AirPods and a kurta from my cousin", category_slug: "electronics",
      price_minor: 2_129_000, price_currency: "INR", price_inr_paise: 2_129_000, reward_paise: 220_000, deliver_city_id: "bengaluru", needed_by: day(24), est_weight_kg: 0.8,
    }).select("id").single()).id;
    await db.from("request_items").insert([{ request_id: r, position: 0, name: "AirPods Pro 3, white", quantity: 1, value_paise: 1_829_000 }, { request_id: r, position: 1, name: "Cotton kurta, size M", quantity: 2, value_paise: 150_000 }]);
    const d = check(await db.rpc("create_deal", { p_trip_id: tripId, p_request_id: r, p_by_side: "requester", p_by_user: shopper, p_reward_paise: 220_000, p_message: "", p_offer_expires_at: new Date(Date.now() + 40 * 3_600_000).toISOString(), p_fee_paise: 0 }));
    const carrier = shopper === me ? priya : me;
    check(await db.rpc("apply_deal_transition", { p_deal_id: d.id, p_expected: "OFFERED", p_event: "accept", p_actor_id: carrier, p_actor_kind: "traveller", p_patch: { purchase_deadline: day(6) } }));
    const paths: string[] = [];
    for (let i = 0; i < photos; i++) {
      const path = `${d.id}/review-${i}.png`;
      check(await db.storage.from("pickup-photos").upload(path, bigPhoto(120), { contentType: "image/png" }));
      paths.push(path);
    }
    photoPaths.push(...paths);
    const row = { deal_id: d.id, code_nonce: "review", photo_paths: paths, ...(address ? { giver_name: "Meera", giver_phone_e164: "+14085550100", address: "1 Example Street, San Jose, CA 95112. Ring the bell twice." } : {}) };
    const { error } = await db.from("deal_pickups").upsert(row);
    if (error) throw error;
    if (photos) check(await db.rpc("apply_deal_transition", { p_deal_id: d.id, p_expected: "ACCEPTED", p_event: "collect", p_actor_id: carrier, p_actor_kind: "traveller", p_patch: {} }));
    return { r, d: d.id };
  };
  const [toCollect, collected, toShare] = [await mkPickup(priya, trip, true, 0), await mkPickup(priya, trip, true, 2), await mkPickup(me, priyaTrip, false, 0)];
  const pool = await Promise.all(["Kindle Paperwhite 16 GB", "Garmin Forerunner 265", "LEGO Technic 42151"].map(async (title) => ({ id: await mkReq(title) })));
  await db.from("matches").insert(pool.map((r, i) => ({ trip_id: trip, request_id: r.id, score: 80 - i * 6, reasons: [{ key: "same_route" }, { key: "lands_before", params: { days: 6 + i * 3 } }, { key: "good_reward" }] })));
  // A stopped deal with a report and photos, and a circle somebody else runs.
  const wrong = await mkDeal("Leica D-Lux 8", [["OFFERED", "accept", "traveller"]]);
  const report = check(await db.from("reports").insert({ reporter_id: priya, target_kind: "deal", target_id: wrong, reason: "other", details: "Rohan asked me to pay the full price before buying it. I said I would pay when we meet, and he stopped replying." }).select("id").single()).id;
  check(await db.rpc("apply_deal_transition", { p_deal_id: wrong, p_expected: "ACCEPTED", p_event: "dispute", p_actor_id: priya, p_actor_kind: "requester", p_patch: {}, p_payload: { reason: "payment", report_id: report } }));
  const shown = check(await db.from("deals").select("request_id").eq("id", wrong).single()).request_id ?? "";
  for (const request of [shown, pool[0]?.id ?? ""]) for (const [i, size] of [300, 340, 380].entries()) {
    const path = `${request}/review-${i}.png`;
    check(await db.storage.from("request-photos").upload(path, bigPhoto(size), { contentType: "image/png" }));
    await db.from("request_photos").insert({ request_id: request, storage_path: path, position: i });
  }
  const theirs = check(await db.from("circles").insert({ name: `Review ${tag} flat`, slug: `review-${tag}-3` }).select("id").single()).id;
  await db.from("circle_members").insert([{ circle_id: theirs, user_id: priya, role: "owner" }, { circle_id: theirs, user_id: me, role: "member" }]);
  const urls: [string, string][] = [
    ["home", "/"], ["deal-problem", `/deals/${wrong}`], ["circle-member", `/circles/${theirs}`], ["explore", "/explore"], ["explore-requests", "/explore?tab=requests"], ["post-trip", "/post/trip"], ["post-request", "/post/request"],
    ["trip", `/trips/${trip}`], ["request", `/requests/${pool[0]?.id}`], ["deal-offer", `/deals/${offer}`], ["deal-flying", `/deals/${flying}`], ["chat", `/deals/${flying}/chat`],
    ["post-pickup", "/post/request?kind=pickup"], ["pickup-request", `/requests/${toShare.r}`], ["pickup-collect", `/deals/${toCollect.d}`], ["pickup-collected", `/deals/${collected.d}`], ["pickup-share", `/deals/${toShare.d}`],
    ["circles", "/circles"], ["circle", `/circles/${circle}`], ["join", `/join/${invite.invite_code}`], ["deals", "/deals"], ["profile", "/profile"], ["settings", "/settings"], ["guide", "/guide"], ["guide-pickup", "/guide?for=pickup"],
  ];
  const state = await ctx.storageState();
  lap("data ready");
  if (only.includes("keep")) {
    await db.from("user_roles").insert({ user_id: me, role: "admin" });
    // Somebody who has just joined, for the empty states, and somebody part-way through joining.
    const freshCtx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 } });
    const freshPage = await freshCtx.newPage();
    await signIn(freshPage, `ui-n-${tag}@laao.test`);
    const joining = await freshCtx.storageState();
    const newCtx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 } });
    const newPage = await newCtx.newPage();
    await signIn(newPage, `ui-e-${tag}@laao.test`);
    await onboard(newPage, "Meera");
    const fresh = await newCtx.storageState();
    const extra: [string, string][] = [["post", "/post"], ["user", `/u/${priya}`], ["notifications", "/notifications"], ["settings-notifications", "/settings/notifications"], ["settings-privacy", "/settings/privacy"],
      ["admin", "/admin"], ["admin-metrics", "/admin/metrics"], ["admin-moderation", "/admin/moderation"], ["explore-empty", "/explore?from=JP&to=kochi"], ["trip-other", `/trips/${priyaTrip}`]];
    mkdirSync("tests/perf/reports/look", { recursive: true });
    writeFileSync("tests/perf/reports/look/state.json", JSON.stringify({ state, joining, fresh, urls: [...urls, ...extra] }));
    lap("kept");
  }
  const settle = async (p: Page) => { await p.waitForLoadState("load"); await p.waitForFunction(() => !document.querySelector("[aria-busy=true]")); await p.waitForTimeout(250); };
  const inPool = async <T>(xs: T[], n: number, f: (x: T) => Promise<void>) => { const q = [...xs]; await Promise.all(Array.from({ length: n }, async () => { for (let x = q.shift(); x !== undefined; x = q.shift()) await f(x); })); };

  if (run("shots")) {
    const anon = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const land = await anon.newPage();
    await land.goto("/"); await settle(land); await land.waitForTimeout(1600);
    await land.screenshot({ path: `${OUT}/landing.png`, fullPage: true });
    await land.setViewportSize({ width: 1440, height: 900 }); await land.screenshot({ path: `${OUT}/landing-desktop.png` });
    await inPool(urls, 4, async ([name, url]) => {
      const p = await ctx.newPage();
      await p.goto(url); await settle(p);
      await p.addStyleTag({ content: "nav.tabbar{position:static!important}" });
      // Lazy images load only once they are near the screen.
      for (const img of await p.locator("main img").all()) await img.scrollIntoViewIfNeeded();
      await p.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>("main img")].every((i) => i.complete), null, { timeout: 15_000 }).catch(() => undefined);
      const broken = await p.evaluate(() => { return [...document.querySelectorAll<HTMLImageElement>("main img")].filter((i) => !i.naturalWidth).length; });
      if (broken) console.log(`${name}: ${broken} images did not load`);
      await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: name !== "chat" });
      await p.close();
    });
    const dark = await browser.newContext({ baseURL: BASE, storageState: state, colorScheme: "dark", viewport: { width: 390, height: 844 } });
    const wide = await browser.newContext({ baseURL: BASE, storageState: state, viewport: { width: 1440, height: 900 } });
    await Promise.all([["home", "/"], ["deal-flying", `/deals/${flying}`]].flatMap(([n, u]) => [[dark, "dark"], [wide, "desktop"]].map(async ([c, k]) => {
      const p = await (c as typeof dark).newPage(); await p.goto(u as string); await settle(p); await p.screenshot({ path: `${OUT}/${n}-${k as string}.png` });
    })));
  }
  if (run("shots")) lap("shots done");
  // Every route at desktop and phone width, for a design audit. Runs only when asked for by name.
  if (only.includes("audit")) {
    await db.from("user_roles").insert({ user_id: me, role: "admin" });
    const more: [string, string][] = [
      ["post", "/post"], ["user", `/u/${priya}`], ["notifications", "/notifications"], ["settings-notifications", "/settings/notifications"], ["settings-privacy", "/settings/privacy"],
      ["legal", "/legal"], ["legal-safety", "/legal/safety"], ["admin", "/admin"], ["admin-metrics", "/admin/metrics"], ["admin-moderation", "/admin/moderation"], ["not-found", "/nothing-here"],
      ["explore-empty", "/explore?from=JP&to=kochi"],
    ];
    const out = await browser.newContext({ baseURL: BASE });
    const anon: [string, string][] = [["landing", "/"], ["sign-in", "/sign-in"], ["guide-signed-out", "/guide"]];
    await inPool([...urls, ...more, ...anon], 4, async ([name, url]) => {
      const p = await (anon.some(([n]) => n === name) ? out : ctx).newPage();
      for (const [w, h] of [[1440, 900], [375, 812]] as const) {
        await p.setViewportSize({ width: w, height: h });
        await p.goto(url); await settle(p);
        if (name === "landing") await p.waitForTimeout(1500);
        await p.screenshot({ path: `${OUT}/${name}-${w}.png`, fullPage: false });
      }
      await p.close();
    });
    lap("audit done");
  }
  if (run("overflow")) {
    const bad: string[] = [];
    await inPool([...urls, ["landing", "/"] as [string, string]], 5, async ([name, url]) => {
      const c = name === "landing" ? await browser.newContext({ baseURL: BASE }) : await browser.newContext({ baseURL: BASE, storageState: state });
      const p = await c.newPage();
      await p.goto(url); await settle(p);
      for (const w of [360, 414, 768, 1024, 1440, 1920]) {
        await p.setViewportSize({ width: w, height: 900 });
        const [sw, cw] = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        if (sw > cw) bad.push(`${name} @${w}: ${sw} > ${cw}`);
      }
      const small = await p.evaluate(() => [...document.querySelectorAll("main a, main button, nav a")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 24; }).length);
      if (small) bad.push(`${name}: ${small} targets under 24 px`);
      await c.close();
    });
    console.log(bad.length ? bad.join("\n") : `no horizontal overflow on ${urls.length + 1} screens × 6 widths`);
  }
} finally {
  await browser.close();
  if (only.includes("keep")) process.exit(0);
  const mine = [...new Set(ids.filter(Boolean))];
  // Files first, including those of a run that was kept.
  const { data: asked } = await db.from("requests").select("id").in("requester_id", mine);
  const { data: shownPhotos } = await db.from("request_photos").select("storage_path").in("request_id", (asked ?? []).map((q) => q.id));
  if (shownPhotos?.length) await db.storage.from("request-photos").remove(shownPhotos.map((x) => x.storage_path));
  await db.from("reports").delete().in("reporter_id", mine);
  // Deals outlive the people in them, so their messages would sit in Moderation for good.
  await db.from("messages").delete().in("sender_id", mine);
  const { data: stopped } = await db.from("deals").select("id").in("requester_id", mine).eq("status", "DISPUTED");
  for (const d of stopped ?? []) await db.rpc("apply_deal_transition", { p_deal_id: d.id, p_expected: "DISPUTED", p_event: "resolve_refund", p_actor_id: null, p_actor_kind: "admin" });
  await Promise.all([db.from("trips").delete().in("traveller_id", mine), db.from("requests").delete().in("requester_id", mine)]);
  if (photoPaths.length) await db.storage.from("pickup-photos").remove(photoPaths);
  await db.from("circles").delete().like("slug", "review-%");
  // One at a time: two people in the same deal, deleted together, can block each other.
  for (const id of mine) { const { error } = await db.auth.admin.deleteUser(id); if (error) console.log(`left behind ${id}: ${error.message}`); }
  lap(`removed ${mine.length} test users`);
}
