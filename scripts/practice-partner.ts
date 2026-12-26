/**
 * Practice partner: plays "Priya", who answers you so one person can walk a deal from start to finish. She is a shopper
 * (something to buy, and something already bought that needs picking up) and a traveller who picks things up for you.
 * Pickups need a shared circle: join hers with the link this prints.
 * It runs the app's own deal service (same rules, history, notifications) and only ever acts as the practice account.
 *   pnpm practice          keep running; stop with Ctrl-C
 *   pnpm practice --clear  remove Priya and her requests
 */
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { requireEnv } from "./env";

// Outside Next.js there is no "server-only" guard to satisfy.
registerHooks({ resolve: (s, c, next) => (s === "server-only" ? { url: "data:text/javascript,export{}", shortCircuit: true } : next(s, c)) });

const host = new URL(requireEnv("NEXT_PUBLIC_SUPABASE_URL")).hostname;
const ref = process.env.LAAO_DEV_PROJECT_REF;
if (!["localhost", "127.0.0.1"].includes(host) && !(ref && host.startsWith(`${ref}.`))) {
  console.error("Refusing: the practice partner only runs against localhost or the project named in LAAO_DEV_PROJECT_REF.");
  process.exit(1);
}

const { serviceClient } = await import("../src/server/db/clients");
const deals = await import("../src/server/deals/service");
const { rematch } = await import("../src/server/matching/service");
const { handoverCode } = await import("../src/server/deals/handover");
const { PICKUP_CHECKS } = await import("../src/server/pickup/rules");
const { notify } = await import("../src/server/notifications/dispatch");
const db = serviceClient();

const EMAIL = "priya@laao.test";
const TITLE = "AirPods Pro 3, white (for Priya)";
const REWARD = 220_000;
const OPEN_REQUESTS = 2;
const PICKUP_TITLE = "AirPods at my cousin Meera's (for Priya)";
const CIRCLE = "practice";
const site = process.argv.find((a) => a.startsWith("--site="))?.slice(7) ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const say = (m: string) => console.log(`${new Date().toLocaleTimeString("en-IN")}  ${m}`);
const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;
const day = (n: number) => new Date(Date.now() + 5.5 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

async function findPriya(): Promise<string | null> {
  const { data } = await db.from("profile_contacts").select("user_id").eq("email", EMAIL).maybeSingle();
  return data?.user_id ?? null;
}

async function clear(): Promise<void> {
  const id = await findPriya();
  if (!id) return say("Priya isn't set up.");
  await Promise.all([db.from("requests").delete().eq("requester_id", id), db.from("trips").delete().eq("traveller_id", id), db.from("circles").delete().eq("slug", CIRCLE)]);
  await db.auth.admin.deleteUser(id);
  say("Removed Priya, her posts and her circle.");
}

async function setUp(): Promise<string> {
  let id = await findPriya();
  if (!id) {
    const made = await db.auth.admin.createUser({ email: EMAIL, email_confirm: true });
    if (made.error) throw made.error;
    id = made.data.user.id;
  }
  await db.from("profiles").update({ display_name: "Priya (practice)", home_city_id: "bengaluru", onboarded_at: new Date().toISOString(), is_sample: true, trust_score: 62 }).eq("id", id);
  const circle = await db.from("circles").upsert({ slug: CIRCLE, name: "Practice circle", description: "For trying out pick up and bring with Priya." }, { onConflict: "slug" }).select("id, invite_code").single();
  if (circle.error) throw circle.error;
  await db.from("circle_members").upsert({ circle_id: circle.data.id, user_id: id }, { onConflict: "circle_id,user_id", ignoreDuplicates: true });
  say(`Join Priya's circle to try pickups: ${site}/join/${circle.data.invite_code}`);
  await topUp(id);
  return id;
}

/** Keeps a couple of requests open so the walkthrough can be repeated. */
async function topUp(id: string): Promise<void> {
  const { count } = await db.from("requests").select("id", { count: "exact", head: true }).eq("requester_id", id).eq("status", "open").eq("kind", "buy");
  for (let i = count ?? 0; i < OPEN_REQUESTS; i++) {
    const { data, error } = await db.from("requests").insert({
      requester_id: id, title: TITLE, category_slug: "electronics", price_minor: 24_900, price_currency: "USD", price_inr_paise: 2_129_000, india_price_paise: 3_200_000,
      reward_paise: REWARD, from_country: "US", deliver_city_id: "bengaluru", needed_by: day(40), est_weight_kg: 0.3, notes: "White, sealed box please.", is_sample: true,
    }).select("id").single();
    if (error) throw error;
    const n = await rematch({ requestId: data.id });
    say(`Priya posted a request (${n} matching trips).`);
  }

  const { count: pickups } = await db.from("requests").select("id", { count: "exact", head: true }).eq("requester_id", id).eq("status", "open").eq("kind", "pickup");
  if (!pickups) {
    const { data, error } = await db.from("requests").insert({
      kind: "pickup", visibility: "circles", pickup_city_id: "san-francisco", from_country: "US", requester_id: id, title: PICKUP_TITLE, category_slug: "electronics", price_minor: 2_129_000, price_currency: "INR",
      price_inr_paise: 2_129_000, reward_paise: REWARD, deliver_city_id: "bengaluru", needed_by: day(40), est_weight_kg: 0.3, notes: "Already bought. They're at my cousin's in San Jose.", is_sample: true,
    }).select("id").single();
    if (error) throw error;
    await db.from("request_items").insert({ request_id: data.id, position: 0, name: "AirPods Pro 3, white", quantity: 1, value_paise: 2_129_000 });
    say(`Priya posted a pickup (${await rematch({ requestId: data.id })} matching trips).`);
  }

  // Her own trip, for when you are the one who needs something brought.
  const { count: trips } = await db.from("trips").select("id", { count: "exact", head: true }).eq("traveller_id", id).eq("status", "open").gte("arrival_date", day(6));
  if (!trips) {
    const { data, error } = await db.from("trips").insert({
      traveller_id: id, from_country: "US", from_city: "San Francisco", from_city_id: "san-francisco", accepts_pickups: true, to_city_id: "bengaluru", departure_date: day(13), arrival_date: day(14),
      spare_weight_kg: 5, max_item_value_paise: 5_000_000, handover_options: ["meetup"], note: "Practice trip: ask me to pick something up.", is_sample: true,
    }).select("id").single();
    if (error) throw error;
    say(`Priya posted a trip that takes pickups (${await rematch({ tripId: data.id })} matching requests).`);
  }
}

/** Sends a chat message once per deal. */
async function message(deal: { id: string; traveller_id: string | null; requester_id: string | null }, me: string, body: string): Promise<void> {
  const { count } = await db.from("messages").select("id", { count: "exact", head: true }).eq("deal_id", deal.id).eq("sender_id", me).eq("body", body);
  if (count) return;
  const { error } = await db.from("messages").insert({ deal_id: deal.id, sender_id: me, body });
  if (error) throw error;
  say(`Priya: "${body}"`);
  const you = deal.traveller_id === me ? deal.requester_id : deal.traveller_id;
  if (you) await notify({ userId: you, event: "message", params: { title: await deals.dealTitle(await deals.loadDeal(deal.id)) }, link: `/deals/${deal.id}/chat`, dedupeKey: `msg:${deal.id}:${body.length}` });
}

/** The code Priya passes on to Meera; the same calculation as the app's. */
async function pickupCode(dealId: string): Promise<string> {
  const { data } = await db.from("deal_pickups").select("code_nonce").eq("deal_id", dealId).single();
  if (!data) throw new Error("no pickup for this deal");
  return handoverCode(requireEnv("HANDOVER_CODE_SECRET"), `pickup:${dealId}`, data.code_nonce);
}

/** True once a deal has sat in a stage long enough for you to read the screen before Priya moves it on. */
const seen = new Map<string, number>();
function ready(key: string, seconds = 12): boolean {
  const first = seen.get(key) ?? Date.now();
  seen.set(key, first);
  return Date.now() - first >= seconds * 1000;
}

async function rate(deal: { id: string }, me: string, you: string | null, tags: string[], comment: string): Promise<void> {
  const { data: ratings } = await db.from("ratings").select("rater_id").eq("deal_id", deal.id);
  if (ratings?.some((r) => r.rater_id === me)) return;
  await db.from("ratings").insert({ deal_id: deal.id, rater_id: me, ratee_id: you, stars: 5, tags, comment });
  say("Priya rated you 5 stars. You'll see it once you rate her too.");
  if ((ratings?.length ?? 0) >= 1) {
    await deals.revealRatings(deal.id);
    await deals.applyDealEvent({ dealId: deal.id, event: "complete", actor: "system", actorId: null });
  }
}

/** You are the shopper; Priya collects your item and brings it. */
async function carry(me: string): Promise<void> {
  const { data } = await db.from("deals").select("*").eq("traveller_id", me).in("status", ["OFFERED", "ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED", "DELIVERED"]);
  for (const deal of data ?? []) {
    const act = (event: Parameters<typeof deals.applyDealEvent>[0]["event"]) => deals.applyDealEvent({ dealId: deal.id, event, actor: "traveller", actorId: me });
    await db.from("messages").update({ read_at: new Date().toISOString() }).eq("deal_id", deal.id).neq("sender_id", me).is("read_at", null);
    if (deal.status === "OFFERED") {
      if (deal.latest_offer_by !== "requester") continue;
      await act(deal.kind === "pickup" ? "accept" : "decline");
      say(deal.kind === "pickup" ? "Priya agreed to pick it up." : "Priya declined: on her practice trip she only picks up things that are already bought.");
    } else if (deal.status === "ACCEPTED") {
      const { data: p } = await db.from("deal_pickups").select("giver_name, address, photo_paths").eq("deal_id", deal.id).single();
      if (!p?.address) {
        await message(deal, me, "Happy to bring it! Please add who has it and their address on the deal page.");
      } else if (ready(`${deal.id}:collect`)) {
        const photo = readFileSync("public/icons/icon-512.png");
        const paths = [1, 2].map((n) => `${deal.id}/practice-${n}.png`);
        for (const path of paths) {
          const up = await db.storage.from("pickup-photos").upload(path, photo, { contentType: "image/png", upsert: true });
          if (up.error) throw up.error;
        }
        await db.from("deal_pickups").update({ photo_paths: paths, checklist: Object.fromEntries(PICKUP_CHECKS.map((c) => [c, true])), collected_at: new Date().toISOString() }).eq("deal_id", deal.id);
        await act("collect");
        await message(deal, me, `I've collected it from ${p.giver_name}. I opened it, checked it against your list and added photos. (Practice photos: in real life you'd see your item.)`);
      }
    } else if (deal.status === "PURCHASED") {
      if (ready(`${deal.id}:depart`)) { await act("depart"); say("Priya has taken off."); }
    } else if (deal.status === "IN_TRANSIT") {
      if (ready(`${deal.id}:land`)) {
        await act("land");
        await message(deal, me, "I've landed, and here's your item! Check it, pay me the reward, then tap “Show my handover code” and send me the 6 digits here. (In real life you'd show me your phone, never send it in chat.)");
      }
    } else if (deal.status === "LANDED") {
      const { data: said } = await db.from("messages").select("body").eq("deal_id", deal.id).neq("sender_id", me).order("created_at", { ascending: false }).limit(1).maybeSingle();
      const code = /\b(\d{3}) ?(\d{3})\b/.exec(said?.body ?? "");
      if (code && !seen.has(`${deal.id}:${code[0]}`)) {
        seen.set(`${deal.id}:${code[0]}`, Date.now());
        const r = await deals.submitHandoverCode(deal, me, `${code[1]}${code[2]}`);
        if (r.ok) say("Priya entered your code. Handed over.");
        else await message(deal, me, `${code[0]} didn't work. Can you check the code again?`);
      }
    } else if (deal.status === "DELIVERED") {
      await rate(deal, me, deal.requester_id, ["friendly"], "Everything was as described, thank you!");
    }
  }
}

async function step(me: string): Promise<void> {
  const { data } = await db.from("deals").select("*").eq("requester_id", me).in("status", ["OFFERED", "ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED", "DELIVERED"]);
  // Her messages are answers to the traveller's, so mark those read.
  for (const deal of data ?? []) {
    await db.from("messages").update({ read_at: new Date().toISOString() }).eq("deal_id", deal.id).neq("sender_id", me).is("read_at", null);
    switch (deal.status) {
      case "OFFERED": {
        if (deal.latest_offer_by !== "traveller") break;
        if (deal.agreed_reward_paise > REWARD && deal.counter_rounds === 0) {
          await deals.counterOffer(deal, "requester", me, REWARD, "That's a bit high for me. Could you do this?");
          say(`You asked for ${rupees(deal.agreed_reward_paise)}. Priya countered with ${rupees(REWARD)}.`);
        } else {
          await deals.applyDealEvent({ dealId: deal.id, event: "accept", actor: "requester", actorId: me });
          say(`Priya accepted ${rupees(deal.agreed_reward_paise)}.`);
        }
        break;
      }
      case "ACCEPTED": {
        if (deal.kind === "pickup") {
          const { data: p } = await db.from("deal_pickups").select("address").eq("deal_id", deal.id).single();
          if (!p?.address) {
            await db.from("deal_pickups").update({ giver_name: "Meera", giver_phone_e164: "+14085550100", address: "1 Example Street, San Jose, CA 95112. Ring the bell twice." }).eq("deal_id", deal.id);
            if (deal.traveller_id) await notify({ userId: deal.traveller_id, event: "pickup_ready", params: { title: PICKUP_TITLE }, link: `/deals/${deal.id}`, dedupeKey: `deal:${deal.id}:pickup_ready` });
            say("Priya shared Meera's address.");
          }
          await message(deal, me, `Thank you! Meera's address is on the deal page. Open the box, tick the checks and add 2 photos (any pictures will do for practice). Meera's pickup code is ${await pickupCode(deal.id)}. (In real life Meera tells you this at her door, once you've checked everything.)`);
          break;
        }
        await message(deal, me, "Hi! Thanks for bringing my AirPods. Please add the receipt to the deal once you've bought them.");
        break;
      }
      case "PURCHASED": {
        if (deal.kind === "pickup") {
          if (await deals.returnRequested(deal)) {
            if (!ready(`${deal.id}:return`)) break;
            await deals.applyDealEvent({ dealId: deal.id, event: "confirm_return", actor: "requester", actorId: me, patch: { cancel_reason: "returned" } });
            say("Meera has it back. Priya closed the deal; your trust score is untouched.");
          } else await message(deal, me, "I can see your photos, thank you! Tap “I've departed” when you take off.");
          break;
        }
        await message(deal, me, "I can see the receipt, thank you! Tap “I've departed” when you take off.");
        break;
      }
      case "IN_TRANSIT": await message(deal, me, "Have a safe flight! Tell me when you land."); break;
      case "LANDED": await message(deal, me, `We've met and I've checked the AirPods. My handover code is ${await deals.revealHandoverCode(deal)}. (In real life I'd show you this on my phone, never in chat.)`); break;
      case "DELIVERED": await rate(deal, me, deal.traveller_id, ["on_time", "friendly"], "Smooth handover, thank you!"); break;
    }
  }
}

if (process.argv.includes("--clear")) {
  await clear();
} else {
  const me = await setUp();
  say("Priya is ready. Offer to carry her AirPods, or ask her to pick something up; she answers within a few seconds. Ctrl-C to stop.");
  for (;;) {
    try {
      await step(me);
      await carry(me);
      await topUp(me);
    } catch (e) {
      say(`Trying again: ${e instanceof Error ? e.message : String(e)}`);
    }
    await new Promise((r) => setTimeout(r, 4_000));
  }
}
