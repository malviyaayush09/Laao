/**
 * Database helper (stands in for `supabase db push/reset/gen types`, which need Docker).
 *   pnpm db:push   apply pending migrations from supabase/migrations, then supabase/seed.sql
 *   pnpm db:reset  drop all Laao objects in public + migration history, then push (asks for the project ref)
 *   pnpm db:types  regenerate src/server/db/types.ts from the live schema
 * Migration history uses the Supabase CLI table supabase_migrations.schema_migrations, so the CLI can take over later.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import postgres from "postgres";
import { assertDevDatabase, requireEnv } from "./env";
import { generateTypes } from "./gen-types";

const dbUrl = requireEnv("SUPABASE_DB_URL");
if (process.env.LAAO_TARGET === "live") {
  // Only `pnpm live:db` sets this. The live database can be migrated, never reset.
  const ref = process.env.LAAO_LIVE_PROJECT_REF;
  if (process.argv[2] !== "push" || !ref || !dbUrl.includes(ref)) {
    console.error("Refusing: only migrations may run on the live database.");
    process.exit(1);
  }
} else {
  assertDevDatabase(dbUrl);
}
const sql = postgres(dbUrl, { max: 1, onnotice: () => {}, prepare: false, ssl: dbUrl.includes("localhost") ? false : "require" });

async function push(): Promise<void> {
  await sql`create schema if not exists supabase_migrations`;
  await sql`create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)`;
  const applied = new Set((await sql<{ version: string }[]>`select version from supabase_migrations.schema_migrations`).map((r) => r.version));
  const dir = path.join("supabase", "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    const [version, ...rest] = file.replace(/\.sql$/, "").split("_");
    if (!version || applied.has(version)) continue;
    const body = readFileSync(path.join(dir, file), "utf8");
    process.stdout.write(`→ ${file} … `);
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx.unsafe("insert into supabase_migrations.schema_migrations (version, statements, name) values ($1, $2, $3)", [
        version, [body], rest.join("_"),
      ]);
    });
    console.log("ok");
  }
  // Definer helpers read RLS-forced tables; they rely on the owner (postgres) bypassing RLS.
  const [role] = await sql<{ rolbypassrls: boolean; rolsuper: boolean }[]>`select rolbypassrls, rolsuper from pg_roles where rolname = 'postgres'`;
  if (!role?.rolbypassrls && !role?.rolsuper) console.warn("⚠ postgres role does not bypass RLS: helper functions on forced-RLS tables will see no rows.");
  process.stdout.write("→ seed.sql … ");
  await sql.unsafe(readFileSync(path.join("supabase", "seed.sql"), "utf8"));
  console.log("ok");
}

async function reset(): Promise<void> {
  const ref = process.env.LAAO_DEV_PROJECT_REF ?? "local";
  if (process.env.LAAO_CONFIRM_RESET !== ref) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question(`This deletes ALL data in project "${ref}". Type the project ref to continue: `);
    rl.close();
    if (answer.trim() !== ref) {
      console.log("Cancelled.");
      return;
    }
  }
  await sql.unsafe(`
    do $$ declare r record; begin
      for r in select tablename from pg_tables where schemaname = 'public' loop
        execute format('drop table if exists public.%I cascade', r.tablename);
      end loop;
      for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' loop
        execute format('drop function if exists %s cascade', r.f);
      end loop;
      for r in select t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typtype = 'e' loop
        execute format('drop type if exists public.%I cascade', r.typname);
      end loop;
    end $$;
    drop view if exists public.profile_badges cascade;
    drop trigger if exists on_auth_user_created on auth.users;
    drop trigger if exists on_auth_user_updated on auth.users;
    delete from storage.objects where bucket_id in ('avatars', 'request-photos', 'receipts', 'chat-images');
    delete from auth.users;
    truncate supabase_migrations.schema_migrations;
  `);
  console.log("Reset done.");
  await push();
}

async function types(): Promise<void> {
  const out = await generateTypes(sql);
  writeFileSync(path.join("src", "server", "db", "types.ts"), out);
  console.log("Wrote src/server/db/types.ts");
}

const cmd = process.argv[2];
try {
  if (cmd === "push") await push();
  else if (cmd === "reset") await reset();
  else if (cmd === "types") await types();
  else console.log("usage: tsx scripts/db.ts push|reset|types");
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await sql.end();
}
