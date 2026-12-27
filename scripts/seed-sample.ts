/**
 * Example data: one trip and one request that fit each other, so a new screen shows how a post looks without a wall of
 * made-up people. Every row is is_sample = true and shows a SAMPLE pill.
 * Refuses to run unless the Supabase URL is localhost or the dedicated dev project (LAAO_DEV_PROJECT_REF).
 *   pnpm seed:sample           add the examples (idempotent: removes the previous ones first)
 *   pnpm seed:sample --clear   remove the examples only
 * Leaves alone the practice partner (see practice-partner.ts) and any example person a real person has a deal with.
 */
import { createClient } from "@supabase/supabase-js";
import { requireEnv } from "./env";
import type { Database } from "../src/server/db/types";

const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
const ref = process.env.LAAO_DEV_PROJECT_REF;
const host = new URL(url).hostname;
if (!["localhost", "127.0.0.1"].includes(host) && !(ref && host.startsWith(`${ref}.`))) {
  console.error("Refusing: seed-sample only runs against localhost or the project named in LAAO_DEV_PROJECT_REF.");
  process.exit(1);
}
const db = createClient<Database>(url, requireEnv("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const day = (offset: number) => new Date(Date.now() + 5.5 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);

/** Example accounts only: sample1@laao.test and so on. */
async function sampleIds(): Promise<string[]> {
  const ids: string[] = [];
  for (let page = 1; page < 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    ids.push(...data.users.filter((u) => /^sample\d+@laao\.test$/.test(u.email ?? "")).map((u) => u.id));
    if (data.users.length < 200) break;
  }
  return ids;
}

async function clear(): Promise<void> {
  const ids = await sampleIds();
  const [people, deals] = await Promise.all([
    db.from("profiles").select("id").eq("is_sample", false),
    db.from("deals").select("traveller_id, requester_id"),
  ]);
  if (people.error) throw people.error;
  if (deals.error) throw deals.error;
  const real = new Set(people.data.map((p) => p.id));
  const busy = new Set(deals.data.flatMap((d) => (real.has(d.traveller_id ?? "") ? [d.requester_id] : real.has(d.requester_id ?? "") ? [d.traveller_id] : [])));
  const gone = ids.filter((id) => !busy.has(id));
  const kept = ids.filter((id) => busy.has(id));
  if (gone.length) {
    const [t, r] = await Promise.all([db.from("trips").delete().in("traveller_id", gone), db.from("requests").delete().in("requester_id", gone)]);
    if (t.error ?? r.error) throw t.error ?? r.error;
  }
  for (const id of gone) {
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) throw error;
  }
  // Someone kept for one deal keeps only the posts that deal is about.
  for (const id of kept) {
    const { data: theirs } = await db.from("deals").select("trip_id, request_id").or(`traveller_id.eq.${id},requester_id.eq.${id}`);
    const [trips, requests] = await Promise.all([db.from("trips").select("id").eq("traveller_id", id), db.from("requests").select("id").eq("requester_id", id)]);
    const spare = (rows: { id: string }[] | null, used: (string | null)[]) => (rows ?? []).map((x) => x.id).filter((x) => !used.includes(x));
    await db.from("trips").delete().in("id", spare(trips.data, (theirs ?? []).map((d) => d.trip_id)));
    await db.from("requests").delete().in("id", spare(requests.data, (theirs ?? []).map((d) => d.request_id)));
  }
  console.log(`removed ${gone.length} example people${kept.length ? `, kept ${kept.length} who a real person has a deal with` : ""}`);
}

async function person(n: number, name: string, trust: number): Promise<string> {
  const { data, error } = await db.auth.admin.createUser({ email: `sample${n}@laao.test`, email_confirm: true });
  if (error) throw error;
  const { error: e } = await db.from("profiles").update({
    display_name: name, home_city_id: "bengaluru", onboarded_at: new Date().toISOString(), is_sample: true, trust_score: trust,
  }).eq("id", data.user.id);
  if (e) throw e;
  return data.user.id;
}

await clear();
if (!process.argv.includes("--clear")) {
  // Numbers no older example account uses, so one that was kept is never in the way.
  const [traveller, shopper] = await Promise.all([person(101, "Rohan M.", 55), person(102, "Meera K.", 40)]);
  const [t, r] = await Promise.all([
    db.from("trips").insert({
      traveller_id: traveller, from_country: "US", from_city: "San Francisco", from_city_id: "san-francisco", to_city_id: "bengaluru", departure_date: day(20), arrival_date: day(21),
      spare_weight_kg: 4, max_item_value_paise: 5_000_000, handover_options: ["meetup", "airport"], note: "Happy to carry small electronics and clothes.", is_sample: true,
    }),
    db.from("requests").insert({
      requester_id: shopper, title: "Kindle Paperwhite 16 GB", category_slug: "electronics", price_minor: 16_000, price_currency: "USD", price_inr_paise: 1_368_000, india_price_paise: 1_699_900,
      reward_paise: 120_000, from_country: "US", deliver_city_id: "bengaluru", needed_by: day(45), est_weight_kg: 0.3, is_sample: true,
    }),
  ]);
  if (t.error ?? r.error) throw t.error ?? r.error;
  console.log("added one example trip and one example request.");
  console.log("Run the matcher: pnpm cron rematch   (with the app running)");
}
