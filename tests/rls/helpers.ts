import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/server/db/types";

export type Db = SupabaseClient<Database>;
const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

export function service(): Db {
  return createClient<Database>(url(), process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", { auth: { persistSession: false } });
}

export interface TestUser { id: string; email: string; db: Db }

/** Creates a confirmed user with a random password and returns a client signed in as them (real JWT → RLS applies). */
export async function makeUser(label: string): Promise<TestUser> {
  const svc = service();
  const email = `rls-${label}-${randomUUID().slice(0, 8)}@laao.test`;
  const password = randomUUID();
  const { data, error } = await svc.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw error ?? new Error("createUser failed");
  await svc.from("profiles").update({ display_name: label, home_city_id: "bengaluru", onboarded_at: new Date().toISOString() }).eq("id", data.user.id);
  const db = createClient<Database>(url(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", { auth: { persistSession: false } });
  const signIn = await db.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  return { id: data.user.id, email, db };
}

export async function deleteUsers(users: TestUser[]): Promise<void> {
  const svc = service();
  const ids = users.map((u) => u.id);
  // Posts outlive their owner by design, so remove them first or they stay in everyone's Explore.
  await Promise.all([svc.from("trips").delete().in("traveller_id", ids), svc.from("requests").delete().in("requester_id", ids)]);
  for (const id of ids) await svc.auth.admin.deleteUser(id);
}

export function isoDays(offset: number): string {
  return new Date(Date.now() + 5.5 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);
}

export async function makeTrip(ownerId: string, visibility: "public" | "circles" = "public") {
  const { data, error } = await service().from("trips").insert({
    traveller_id: ownerId, from_country: "US", from_city: "San Francisco", to_city_id: "bengaluru", arrival_date: isoDays(10),
    spare_weight_kg: 3, max_item_value_paise: 5_000_000, visibility,
  }).select("*").single();
  if (error) throw error;
  return data;
}

export async function makeRequest(ownerId: string, visibility: "public" | "circles" = "public") {
  const { data, error } = await service().from("requests").insert({
    requester_id: ownerId, title: "RLS test AirPods", category_slug: "electronics", price_minor: 24_900, price_currency: "USD",
    price_inr_paise: 2_129_000, reward_paise: 200_000, from_country: "US", deliver_city_id: "bengaluru", needed_by: isoDays(20),
    est_weight_kg: 0.3, visibility,
  }).select("*").single();
  if (error) throw error;
  return data;
}
