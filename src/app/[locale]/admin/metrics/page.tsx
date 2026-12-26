import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/card";
import { formatInr } from "@/lib/money";
import { serviceClient } from "@/server/db/clients";
import { getReference } from "@/server/reference";

function isoHoursAgo(h: number): string {
  return new Date(new Date().getTime() - h * 3_600_000).toISOString();
}

/** Admin metrics. Computed on read from source tables (fine at Phase 1 volumes). */
export default async function MetricsPage() {
  const t = await getTranslations("admin");
  const db = serviceClient();
  const ref = await getReference();
  const dayAgo = isoHoursAgo(24);
  const [trips, reqs, matches, deals, dau] = await Promise.all([
    db.from("trips").select("id, from_country, to_city_id, traveller_id, created_at, status").limit(5000),
    db.from("requests").select("id, from_country, deliver_city_id, requester_id, created_at, status").limit(10000),
    db.from("matches").select("request_id, computed_at").eq("is_stale", false).limit(20000),
    db.from("deals").select("id, status, item_value_paise, fee_paise, accepted_at, request_id").limit(10000),
    db.from("notifications").select("user_id").gte("created_at", dayAgo).limit(20000),
  ]);
  const T = trips.data ?? [];
  const R = reqs.data ?? [];
  const M = matches.data ?? [];
  const D = deals.data ?? [];
  const travellers = new Set(T.filter((x) => x.status === "open").map((x) => x.traveller_id)).size;
  const shoppers = new Set(R.filter((x) => x.status === "open").map((x) => x.requester_id)).size;
  const matchedReqs = new Set(M.map((m) => m.request_id));
  const dealReqs = new Set(D.filter((d) => d.accepted_at).map((d) => d.request_id));
  const completed = D.filter((d) => d.status === "COMPLETED");
  const firstMatch = R.map((r) => {
    const times = M.filter((m) => m.request_id === r.id).map((m) => Date.parse(m.computed_at) - Date.parse(r.created_at)).filter((x) => x >= 0);
    return times.length ? Math.min(...times) : null;
  }).filter((x): x is number => x !== null).sort((a, b) => a - b);
  const medianHrs = firstMatch.length ? Math.round((firstMatch[Math.floor(firstMatch.length / 2)] ?? 0) / 360_000) / 10 : null;
  const metrics = [
    [t("metric_dau"), String(new Set((dau.data ?? []).map((n) => n.user_id)).size)],
    [t("metric_trips"), String(T.filter((x) => x.status === "open").length)],
    [t("metric_requests"), String(R.filter((x) => x.status === "open").length)],
    [t("metric_matches"), String(M.length)],
    [t("metric_deals"), String(D.length)],
    [t("metric_ratio"), shoppers ? `${travellers} : ${shoppers}` : "—"],
    [t("metric_conversion"), matchedReqs.size ? `${Math.round((dealReqs.size / matchedReqs.size) * 100)}%` : "—"],
    [t("metric_ttfm"), medianHrs === null ? "—" : `${medianHrs} h`],
    [t("metric_gmv"), formatInr(completed.reduce((s, d) => s + d.item_value_paise, 0))],
    [t("metric_take"), formatInr(completed.reduce((s, d) => s + d.fee_paise, 0))],
    [t("metric_disputes"), D.length ? `${Math.round((D.filter((d) => d.status === "DISPUTED").length / D.length) * 1000) / 10}%` : "—"],
  ];
  const corridors = new Map<string, { trips: number; requests: number }>();
  for (const x of T) { const k = `${x.from_country} – ${ref.cityById.get(x.to_city_id)?.name ?? x.to_city_id}`; corridors.set(k, { trips: (corridors.get(k)?.trips ?? 0) + 1, requests: corridors.get(k)?.requests ?? 0 }); }
  for (const x of R) { const k = `${x.from_country ?? "Any"} – ${ref.cityById.get(x.deliver_city_id)?.name ?? x.deliver_city_id}`; corridors.set(k, { trips: corridors.get(k)?.trips ?? 0, requests: (corridors.get(k)?.requests ?? 0) + 1 }); }
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl">{t("metrics")}</h1>
      <div className="grid grid-cols-2 gap-3">
        {metrics.map(([label, value]) => (
          <Card key={label}><p className="text-sm text-muted">{label}</p><p className="text-xl font-extrabold">{value}</p></Card>
        ))}
      </div>
      <h2 className="text-lg">{t("perCorridor")}</h2>
      <table className="w-full text-left text-[15px]">
        <thead><tr><th className="py-2">{t("corridor")}</th><th>{t("metric_trips")}</th><th>{t("metric_requests")}</th></tr></thead>
        <tbody>
          {[...corridors.entries()].sort((a, b) => b[1].trips + b[1].requests - (a[1].trips + a[1].requests)).map(([k, v]) => (
            <tr key={k} className="border-t border-line"><td className="py-2">{k}</td><td>{v.trips}</td><td>{v.requests}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
