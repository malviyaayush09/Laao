/**
 * Sample data: ~30 users, 40 trips and 80 requests across 8 corridors. Every row is is_sample = true and shows a SAMPLE pill.
 * Refuses to run unless the Supabase URL is localhost or the dedicated dev project (LAAO_DEV_PROJECT_REF).
 *   pnpm seed:sample           add sample data (idempotent: removes previous sample users first)
 *   pnpm seed:sample --clear   remove sample data only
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

const CORRIDORS = [
  { from: "US", city: "bengaluru", origin: ["San Francisco (SFO)", "Seattle (SEA)", "New York (JFK)"], cur: "USD" },
  { from: "US", city: "hyderabad", origin: ["Dallas (DFW)", "Chicago (ORD)", "New Jersey (EWR)"], cur: "USD" },
  { from: "GB", city: "delhi", origin: ["London (LHR)", "Manchester (MAN)"], cur: "GBP" },
  { from: "AE", city: "mumbai", origin: ["Dubai (DXB)", "Abu Dhabi (AUH)"], cur: "AED" },
  { from: "AE", city: "kochi", origin: ["Dubai (DXB)", "Sharjah (SHJ)"], cur: "AED" },
  { from: "SG", city: "chennai", origin: ["Singapore (SIN)"], cur: "SGD" },
  { from: "CA", city: "delhi", origin: ["Toronto (YYZ)", "Vancouver (YVR)"], cur: "CAD" },
  { from: "AU", city: "bengaluru", origin: ["Sydney (SYD)", "Melbourne (MEL)"], cur: "AUD" },
] as const;
const RATE: Record<string, number> = { USD: 85.5, GBP: 108.2, AED: 23.28, SGD: 64.1, CAD: 61.3, AUD: 55.6 };
const ITEMS = [
  { title: "AirPods Pro 3", cat: "electronics", usd: 249, w: 0.3 }, { title: "Kindle Paperwhite 16 GB", cat: "electronics", usd: 160, w: 0.3 },
  { title: "Garmin Forerunner 265", cat: "watch", usd: 449, w: 0.2 }, { title: "Nike Pegasus 41, UK 9", cat: "shoes", usd: 140, w: 1.0 },
  { title: "LEGO Technic 42151", cat: "toys", usd: 100, w: 1.2 }, { title: "Optimum Nutrition Whey 2 lb", cat: "supplements", usd: 45, w: 1.0 },
  { title: "The Ordinary skincare set", cat: "cosmetics", usd: 60, w: 0.6 }, { title: "Levi's 511 jeans", cat: "clothing", usd: 70, w: 0.7 },
  { title: "Sony WH-1000XM6", cat: "electronics", usd: 399, w: 0.5 }, { title: "Baby carrier (Ergobaby)", cat: "baby", usd: 180, w: 1.0 },
  { title: "Kirkland almonds 1.36 kg", cat: "food", usd: 15, w: 1.4 }, { title: "Atomic Habits (hardcover)", cat: "books", usd: 20, w: 0.6 },
  { title: "MacBook Air 13 M4", cat: "laptop", usd: 999, w: 1.3 }, { title: "iPhone 17 case + charger", cat: "phone", usd: 79, w: 0.3 },
];
const NAMES = ["Aarav", "Diya", "Rohan", "Meera", "Kabir", "Ananya", "Vikram", "Isha", "Arjun", "Sneha", "Nikhil", "Pooja", "Rahul", "Kavya", "Siddharth",
  "Tara", "Aditya", "Neha", "Karan", "Riya", "Varun", "Priya", "Manish", "Shruti", "Harsh", "Lakshmi", "Faisal", "Zoya", "Joseph", "Anjali"];

let seed = 42;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)] as T;
const day = (offset: number) => new Date(Date.now() + 5.5 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);

async function clear() {
  const { data } = await db.from("profiles").select("id").eq("is_sample", true);
  const ids = new Set((data ?? []).map((p) => p.id));
  // Also catch sample auth users from an interrupted run (profile not yet flagged).
  for (let page = 1; page < 20; page++) {
    const { data: list } = await db.auth.admin.listUsers({ page, perPage: 200 });
    for (const u of list?.users ?? []) if (/^sample\d+@laao\.test$/.test(u.email ?? "")) ids.add(u.id);
    if ((list?.users ?? []).length < 200) break;
  }
  for (const id of ids) await db.auth.admin.deleteUser(id);
  await db.from("trips").delete().eq("is_sample", true);
  await db.from("requests").delete().eq("is_sample", true);
  console.log(`cleared ${ids.size} sample users`);
}

async function main() {
  await clear();
  if (process.argv.includes("--clear")) return;
  const users: string[] = [];
  for (let i = 0; i < NAMES.length; i++) {
    const email = `sample${i + 1}@laao.test`;
    const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true, user_metadata: { display_name: NAMES[i] } });
    if (error || !data.user) throw error ?? new Error("createUser");
    const corridor = CORRIDORS[i % CORRIDORS.length];
    await db.from("profiles").update({
      display_name: `${NAMES[i]} ${String.fromCharCode(65 + (i % 26))}.`, home_city_id: corridor?.city ?? "bengaluru", onboarded_at: new Date().toISOString(),
      is_sample: true, trust_score: 15 + Math.floor(rand() * 60), deals_completed: Math.floor(rand() * 6),
    }).eq("id", data.user.id);
    users.push(data.user.id);
  }
  const travellers = users.slice(0, 15);
  const shoppers = users.slice(15);

  const trips = Array.from({ length: 40 }, (_, i) => {
    const c = CORRIDORS[i % CORRIDORS.length]!;
    const arrive = 5 + Math.floor(rand() * 50);
    return {
      traveller_id: travellers[i % travellers.length]!, from_country: c.from, from_city: pick(c.origin), to_city_id: c.city,
      arrival_date: day(arrive), departure_date: day(arrive - 1), spare_weight_kg: [2, 3, 4, 5, 8][Math.floor(rand() * 5)]!,
      max_item_value_paise: [30_000, 50_000, 75_000, 1_50_000][Math.floor(rand() * 4)]! * 100, categories: [] as string[],
      handover_options: rand() > 0.5 ? ["meetup", "airport"] : ["meetup"], passenger_class: "resident_or_indian_origin" as const,
      note: "Happy to carry small electronics and clothes.", is_sample: true,
    };
  });
  const requests = Array.from({ length: 80 }, (_, i) => {
    const c = CORRIDORS[i % CORRIDORS.length]!;
    const item = ITEMS[i % ITEMS.length]!;
    const priceMinor = Math.round((item.usd * 85.5) / RATE[c.cur]! * 100);
    const inr = Math.ceil((priceMinor / 100) * RATE[c.cur]!) * 100;
    return {
      requester_id: shoppers[i % shoppers.length]!, title: item.title, category_slug: item.cat, quantity: 1, price_minor: priceMinor,
      price_currency: c.cur, price_inr_paise: inr, fx_rate_date: day(0), india_price_paise: Math.round(inr * (1.15 + rand() * 0.3) / 100) * 100,
      reward_paise: Math.max(30_000, Math.round((inr * 0.08) / 5_000) * 5_000), from_country: i % 10 === 0 ? null : c.from,
      deliver_city_id: c.city, needed_by: rand() > 0.2 ? day(15 + Math.floor(rand() * 60)) : null, est_weight_kg: item.w,
      accepts_duty: rand() > 0.7, is_sample: true,
    };
  });
  const t = await db.from("trips").insert(trips);
  if (t.error) throw t.error;
  const r = await db.from("requests").insert(requests);
  if (r.error) throw r.error;
  console.log(`inserted ${trips.length} trips, ${requests.length} requests, ${users.length} users (all SAMPLE).`);
  console.log("Run the matcher: pnpm cron rematch   (with the app running)");
}

await main();
