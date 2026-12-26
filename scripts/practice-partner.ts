/**
 * Practice partner: plays "Priya", a shopper who answers your offers, so one person can walk a deal from start to finish.
 * It runs the app's own deal service (same rules, history, notifications) and only ever acts as the practice account.
 *   pnpm practice          keep running; stop with Ctrl-C
 *   pnpm practice --clear  remove Priya and her requests
 */
import { registerHooks } from "node:module";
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
const { notify } = await import("../src/server/notifications/dispatch");
const db = serviceClient();

const EMAIL = "priya@laao.test";
const TITLE = "AirPods Pro 3, white (for Priya)";
const REWARD = 220_000;
const OPEN_REQUESTS = 2;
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
  await db.from("requests").delete().eq("requester_id", id);
  await db.auth.admin.deleteUser(id);
  say("Removed Priya and her requests.");
}

async function setUp(): Promise<string> {
  let id = await findPriya();
  if (!id) {
    const made = await db.auth.admin.createUser({ email: EMAIL, email_confirm: true });
    if (made.error) throw made.error;
    id = made.data.user.id;
  }
  await db.from("profiles").update({ display_name: "Priya (practice)", home_city_id: "bengaluru", onboarded_at: new Date().toISOString(), is_sample: true, trust_score: 62 }).eq("id", id);
  await topUp(id);
  return id;
}

/** Keeps a couple of requests open so the walkthrough can be repeated. */
async function topUp(id: string): Promise<void> {
  const { count } = await db.from("requests").select("id", { count: "exact", head: true }).eq("requester_id", id).eq("status", "open");
  for (let i = count ?? 0; i < OPEN_REQUESTS; i++) {
    const { data, error } = await db.from("requests").insert({
      requester_id: id, title: TITLE, category_slug: "electronics", price_minor: 24_900, price_currency: "USD", price_inr_paise: 2_129_000, india_price_paise: 3_200_000,
      reward_paise: REWARD, from_country: "US", deliver_city_id: "bengaluru", needed_by: day(40), est_weight_kg: 0.3, notes: "White, sealed box please.", is_sample: true,
    }).select("id").single();
    if (error) throw error;
    const n = await rematch({ requestId: data.id });
    say(`Priya posted a request (${n} matching trips).`);
  }
}

/** Sends a chat message once per deal. */
async function message(deal: { id: string; traveller_id: string | null }, me: string, body: string): Promise<void> {
  const { count } = await db.from("messages").select("id", { count: "exact", head: true }).eq("deal_id", deal.id).eq("sender_id", me).eq("body", body);
  if (count) return;
  const { error } = await db.from("messages").insert({ deal_id: deal.id, sender_id: me, body });
  if (error) throw error;
  say(`Priya: "${body}"`);
  if (deal.traveller_id) await notify({ userId: deal.traveller_id, event: "message", params: { title: TITLE }, link: `/deals/${deal.id}/chat`, dedupeKey: `msg:${deal.id}:${body.length}` });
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
      case "ACCEPTED": await message(deal, me, "Hi! Thanks for bringing my AirPods. Please add the receipt to the deal once you've bought them."); break;
      case "PURCHASED": await message(deal, me, "I can see the receipt, thank you! Tap “I've departed” when you take off."); break;
      case "IN_TRANSIT": await message(deal, me, "Have a safe flight! Tell me when you land."); break;
      case "LANDED": await message(deal, me, `We've met and I've checked the AirPods. My handover code is ${await deals.revealHandoverCode(deal)}. (In real life I'd show you this on my phone, never in chat.)`); break;
      case "DELIVERED": {
        const { data: ratings } = await db.from("ratings").select("rater_id").eq("deal_id", deal.id);
        if (!ratings?.some((r) => r.rater_id === me)) {
          await db.from("ratings").insert({ deal_id: deal.id, rater_id: me, ratee_id: deal.traveller_id, stars: 5, tags: ["on_time", "friendly"], comment: "Smooth handover, thank you!" });
          say("Priya rated you 5 stars. You'll see it once you rate her too.");
          if ((ratings?.length ?? 0) >= 1) {
            await deals.revealRatings(deal.id);
            await deals.applyDealEvent({ dealId: deal.id, event: "complete", actor: "system", actorId: null });
          }
        }
        break;
      }
    }
  }
}

if (process.argv.includes("--clear")) {
  await clear();
} else {
  const me = await setUp();
  say("Priya is ready. Offer to carry her AirPods; she answers within a few seconds. Ctrl-C to stop.");
  for (;;) {
    try {
      await step(me);
      await topUp(me);
    } catch (e) {
      say(`Trying again: ${e instanceof Error ? e.message : String(e)}`);
    }
    await new Promise((r) => setTimeout(r, 4_000));
  }
}
