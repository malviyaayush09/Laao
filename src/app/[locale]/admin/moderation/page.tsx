import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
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
    <div className="grid items-start gap-9 lg:grid-cols-2">
      <section className="paper sheet">
        <h1 className="title mb-6">{t("moderation")}</h1>
        <h2 className="head mb-3">{t("openReports")}</h2>
        {(reports ?? []).length === 0 ? <p className="name">{t("noReports")}</p> : (
          <ul className="lines">
            {(reports ?? []).map((r) => (
              <li key={r.id} className="flex flex-col gap-1 py-4">
                <p className="name">{r.reason}</p>
                <p className="break-all text-sm text-quiet">{r.target_kind} {r.target_id}, {formatInstant(r.created_at)}</p>
                {r.details ? <p>{r.details}</p> : null}
                <ReportActions id={r.id} actionLabel={t("action")} dismissLabel={t("dismiss")} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="paper sheet">
        <h2 className="head mb-3">{t("flagged")}</h2>
        <ul className="lines">
          {(flagged ?? []).map((m) => <li key={m.id} className="py-3"><p className="font-bold text-alarm">{m.safety_flags.join(", ")}</p><p className="break-words">{m.body?.slice(0, 160)}</p><Link className="word" href={`/deals/${m.deal_id}`}>{t("deal")}</Link></li>)}
          {(restricted ?? []).map((r) => <li key={r.id} className="py-3"><p className="font-bold">{t("restrictedItem")}: {r.restricted_reason}</p><Link className="word" href={`/requests/${r.id}`}>{r.title}</Link></li>)}
        </ul>
      </section>
    </div>
  );
}
