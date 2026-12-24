/**
 * Offline migration check: applies supabase/migrations + seed.sql to an in-memory PGlite with minimal
 * stand-ins for Supabase's auth/storage schemas. Catches SQL errors without touching any real database.
 * Optionally writes src/server/db/types.ts (--types).
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const STUBS = readFileSync(path.join("scripts", "pglite-stubs.sql"), "utf8");

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(STUBS);
const dir = path.join("supabase", "migrations");
for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
  try {
    await db.exec(readFileSync(path.join(dir, f), "utf8"));
    console.log(`ok   ${f}`);
  } catch (e) {
    console.error(`FAIL ${f}: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
const seed = readFileSync(path.join("supabase", "seed.sql"), "utf8");
await db.exec(seed);
await db.exec(seed); // must be idempotent
console.log("ok   seed.sql (twice)");

const counts = await db.query<{ t: string; n: number }>(
  `select 'restricted_items' as t, count(*)::int as n from public.restricted_items
   union all select 'cities', count(*)::int from public.cities
   union all select 'customs_rules', count(*)::int from public.customs_rules`,
);
console.log(counts.rows);

if (process.argv.includes("--types")) {
  const { generateTypes } = await import("./gen-types");
  // Adapter: postgres.js-style tagged template over PGlite.
  const sqlTag = (async (strings: TemplateStringsArray, ...vals: unknown[]) => {
    let text = "";
    strings.forEach((s, i) => {
      text += s + (i < vals.length ? `$${i + 1}` : "");
    });
    return (await db.query(text, vals)).rows;
  }) as unknown as Parameters<typeof generateTypes>[0];
  writeFileSync(path.join("src", "server", "db", "types.ts"), await generateTypes(sqlTag));
  console.log("wrote src/server/db/types.ts");
}
await db.close();
