"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/server/db/types";

let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

/** Browser client (anon key + the user's session cookie). Used for Realtime subscriptions only. */
export function browserClient() {
  client ??= createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  );
  return client;
}
