import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) {
  if (!process.env[k]) throw new Error(`RLS tests need ${k} in .env.local`);
}
const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
const ref = process.env.LAAO_DEV_PROJECT_REF;
if (!["localhost", "127.0.0.1"].includes(host) && !(ref && host.startsWith(`${ref}.`))) {
  throw new Error("RLS tests only run against localhost or the dev project named in LAAO_DEV_PROJECT_REF.");
}
