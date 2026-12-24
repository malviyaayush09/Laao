"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { REFERENCE_TAG } from "@/server/reference";
import { z } from "zod";
import { actionViewer } from "@/server/auth";
import { serviceClient, userClient } from "@/server/db/clients";
import { CONFIG_TABLES, type ConfigTable } from "@/server/adminConfig";
import { type ActionResult, fail, ok, toFailure } from "./result";

async function requireAdminAction() {
  const v = await actionViewer();
  if (!v.isAdmin) throw new Error("forbidden");
  return v;
}

export async function saveConfigRow(input: { table: string; id: string | null; values: Record<string, unknown> }): Promise<ActionResult> {
  try {
    const admin = await requireAdminAction();
    const table = z.enum(Object.keys(CONFIG_TABLES) as [ConfigTable, ...ConfigTable[]]).parse(input.table);
    const values = CONFIG_TABLES[table].schema.parse(input.values);
    const db = await userClient(); // RLS: is_admin() required for writes
    const svc = serviceClient();
    let before: unknown = null;
    let targetId = input.id;
    if (input.id) {
      const id = z.string().uuid().parse(input.id);
      before = (await svc.from(table).select("*").eq("id", id).maybeSingle()).data;
      const { error } = await db.from(table).update(values as never).eq("id", id);
      if (error) throw error;
    } else {
      const extra = table === "customs_rules" || table === "duty_rates" || table === "restricted_items" ? { effective_from: new Date().toISOString().slice(0, 10) } : table === "fees_config" ? { effective_from: new Date().toISOString().slice(0, 10) } : {};
      const extraKey = table === "customs_rules" ? { rule_key: "custom" } : {};
      const { data, error } = await db.from(table).insert({ ...values, ...extra, ...extraKey } as never).select("id").single();
      if (error) throw error;
      targetId = (data as { id: string }).id;
    }
    await svc.from("audit_admin").insert({ admin_id: admin.id, action: input.id ? "update_config" : "insert_config", target_kind: table, target_id: targetId, before: before as never, after: values as never });
    revalidateTag(REFERENCE_TAG, "max");
    revalidatePath("/[locale]/admin", "layout");
    return ok(null);
  } catch (e) {
    if (e instanceof Error && e.message === "forbidden") return fail("forbidden");
    return toFailure(e);
  }
}

export async function resolveReport(input: { id: string; status: "actioned" | "dismissed"; note?: string }): Promise<ActionResult> {
  try {
    const v = await actionViewer();
    if (!v.isModerator) return fail("forbidden");
    const p = z.object({ id: z.string().uuid(), status: z.enum(["actioned", "dismissed"]), note: z.string().trim().max(500).optional() }).parse(input);
    const db = await userClient();
    const { error } = await db.from("reports").update({ status: p.status, resolved_by: v.id, resolution_note: p.note ?? null }).eq("id", p.id);
    if (error) throw error;
    await serviceClient().from("audit_admin").insert({ admin_id: v.id, action: `report_${p.status}`, target_kind: "report", target_id: p.id, after: p as never });
    revalidatePath("/[locale]/admin", "layout");
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}
