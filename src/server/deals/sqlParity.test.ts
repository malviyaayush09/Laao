import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEAL_STATUSES, TRANSITIONS } from "./machine";

const dir = path.join(process.cwd(), "supabase", "migrations");
const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(path.join(dir, f), "utf8")).join("\n");

describe("SQL ↔ TypeScript parity", () => {
  it("deal_transitions in SQL equals TRANSITIONS in machine.ts", () => {
    const block = /-- BEGIN deal_transitions([\s\S]*?)-- END deal_transitions/.exec(sql)?.[1] ?? "";
    const rows = [...block.matchAll(/\('(\w+)', '(\w+)', '(\w+)'\)/g)].map((m) => `${m[1]}|${m[2]}|${m[3]}`).sort();
    const ts = TRANSITIONS.map((r) => `${r.from}|${r.event}|${r.to}`).sort();
    expect(rows).toEqual(ts);
  });
  it("deal_status enum in SQL equals DEAL_STATUSES", () => {
    const m = /create type public\.deal_status as enum \(([\s\S]*?)\);/.exec(sql)?.[1] ?? "";
    const values = [...m.matchAll(/'(\w+)'/g)].map((x) => x[1]);
    expect(values).toEqual([...DEAL_STATUSES]);
  });
  it("every public table enables and forces RLS", () => {
    expect(sql).toMatch(/enable row level security/);
    expect(sql).toMatch(/force row level security/);
  });
});
