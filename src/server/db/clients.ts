import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { serverEnv } from "@/server/env";
import type { Database } from "./types";

export type Db = SupabaseClient<Database>;

/** Client acting as the signed-in user (RLS applies). Use in Server Components and Server Actions. */
export async function userClient(): Promise<Db> {
  const env = serverEnv();
  const store = await cookies();
  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: cookies are refreshed by the proxy instead.
        }
      },
    },
  });
}

let service: Db | null = null;

/** Service-role client: bypasses RLS. Server code only, after the caller has been authorised. */
export function serviceClient(): Db {
  if (service) return service;
  const env = serverEnv();
  service = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return service;
}
