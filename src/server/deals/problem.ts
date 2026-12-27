import "server-only";
import { serviceClient } from "@/server/db/clients";
import { isProblemReason, type ProblemReason } from "./problemReasons";

export interface Problem {
  reason: ProblemReason;
  details: string | null;
  byUserId: string | null;
  at: string;
  /** Where the deal had got to when it was reported. */
  fromStatus: string | null;
  reportId: string | null;
  decision: string | null;
}

/**
 * The latest problem reported on each deal. The reason sits in the deal's permanent history; what the person wrote sits in `reports`,
 * so it can be erased with their account. Uses the service client: check that the viewer is in the deal, or an admin, first.
 */
export async function problemsOf(dealIds: string[]): Promise<Map<string, Problem>> {
  if (!dealIds.length) return new Map();
  const db = serviceClient();
  const { data: events } = await db.from("deal_events").select("deal_id, actor_id, from_status, payload, created_at").in("deal_id", dealIds).eq("event", "dispute").order("created_at").limit(500);
  const read = (payload: unknown) => (payload && typeof payload === "object" ? (payload as { reason?: unknown; report_id?: unknown }) : {});
  const ids = (events ?? []).map((e) => read(e.payload).report_id).filter((x): x is string => typeof x === "string");
  const { data: reports } = ids.length ? await db.from("reports").select("id, details, resolution_note").in("id", ids) : { data: [] };
  const byId = new Map((reports ?? []).map((r) => [r.id, r]));
  return new Map((events ?? []).map((e) => {
    const { reason, report_id } = read(e.payload);
    const r = typeof report_id === "string" ? byId.get(report_id) : undefined;
    return [e.deal_id, {
      reason: isProblemReason(reason) ? reason : "other", details: r?.details ?? null, byUserId: e.actor_id, at: e.created_at,
      fromStatus: e.from_status, reportId: r?.id ?? null, decision: r?.resolution_note ?? null,
    }];
  }));
}
