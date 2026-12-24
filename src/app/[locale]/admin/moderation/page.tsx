import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { Card } from "@/components/ui/card";
import { formatInstant } from "@/lib/dates";
import { serviceClient, userClient } from "@/server/db/clients";
import { ReportActions } from "./report-actions";

export default async function ModerationPage() {
  const t = await getTranslations("admin");
  const db = await userClient();
  const { data: reports } = await db.from("reports").select("*").eq("status", "open").order("created_at").limit(100);
  const svc = serviceClient();
  const [{ data: flagged }, { data: restricted }] = await Promise.all([
    svc.from("messages").select("id, deal_id, body, safety_flags, created_at").not("safety_flags", "eq", "{}").order("created_at", { ascending: false }).limit(50),
    svc.from("requests").select("id, title, restricted_reason, created_at").eq("restricted_level", "restricted").eq("status", "open").limit(50),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl">{t("moderation")}</h1>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg">{t("openReports")}</h2>
        {(reports ?? []).length === 0 ? <EmptyState>{t("noReports")}</EmptyState> : null}
        {(reports ?? []).map((r) => (
          <Card key={r.id} className="flex flex-col gap-2 text-[15px]">
            <p><strong>{r.reason}</strong> · {r.target_kind} <code className="text-xs">{r.target_id}</code> · {formatInstant(r.created_at)}</p>
            {r.details ? <p className="text-muted">{r.details}</p> : null}
            <ReportActions id={r.id} actionLabel={t("action")} dismissLabel={t("dismiss")} />
          </Card>
        ))}
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg">{t("flagged")}</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {(flagged ?? []).map((m) => <li key={m.id} className="rounded-xl bg-warn-soft p-2">{m.safety_flags.join(", ")} · {m.body?.slice(0, 160)} · <a className="underline" href={`/deals/${m.deal_id}`}>deal</a></li>)}
          {(restricted ?? []).map((r) => <li key={r.id} className="rounded-xl bg-surface-2 p-2">restricted: {r.restricted_reason} · <a className="underline" href={`/requests/${r.id}`}>{r.title}</a></li>)}
        </ul>
      </section>
    </div>
  );
}
