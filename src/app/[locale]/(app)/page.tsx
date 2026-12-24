import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { EmptyState, MatchReasons } from "@/components/laao/cards";
import { CorridorMap } from "@/components/laao/corridor-map";
import { RouteLine } from "@/components/laao/route-line";
import { Link, redirect } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { getViewer } from "@/server/auth";
import { TERMINAL_STATUSES } from "@/server/deals/machine";
import { corridorStats, myDeals, myMatches } from "@/server/queries";
import { getReference } from "@/server/reference";
import { Landing } from "./landing";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const viewer = await getViewer();
  if (!viewer) return <Landing />;
  if (!viewer.profile.onboarded_at) return redirect({ href: "/onboarding", locale });

  const [t, td, ref] = await Promise.all([getTranslations("home"), getTranslations("deal"), getReference()]);
  const [deals, matches, corridors] = await Promise.all([myDeals(viewer.id), myMatches({ limit: 5 }), corridorStats(ref)]);
  const active = deals.filter((d) => !TERMINAL_STATUSES.includes(d.status)).slice(0, 4);

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl">{t("greeting", { name: viewer.profile.display_name })}</h1>

      <section aria-labelledby="deals-h" className="flex flex-col gap-3">
        <h2 id="deals-h" className="text-xl">{t("yourDeals")}</h2>
        {active.length === 0 ? (
          <EmptyState action={<div className="flex flex-wrap gap-2"><Link href="/post/trip" className={buttonVariants({ size: "sm" })}>{t("postTrip")}</Link><Link href="/post/request" className={buttonVariants({ size: "sm", variant: "secondary" })}>{t("postRequest")}</Link></div>}>
            {t("noDeals")}
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {active.map((d) => (
              <li key={d.id}>
                <Link href={`/deals/${d.id}`}>
                  <Card className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-extrabold">{d.title}</p>
                      <p className="text-sm text-muted">{formatInr(d.agreed_reward_paise)}{d.purchase_deadline ? ` · ${td("purchaseDeadline", { date: formatDay(d.purchase_deadline) })}` : ""}</p>
                    </div>
                    <Badge tone={d.status === "OFFERED" ? "warn" : "accent"}>{td(`status_${d.status}`)}</Badge>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="matches-h" className="flex flex-col gap-3">
        <h2 id="matches-h" className="text-xl">{t("bestMatches")}</h2>
        {matches.length === 0 ? (
          <EmptyState action={<Link href="/post" className={buttonVariants({ size: "sm" })}>{t("postTrip")}</Link>}>{t("noMatches")}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {matches.map((m) => {
              const mineTrip = m.trip.traveller_id === viewer.id;
              return (
                <li key={m.matchId}>
                  <Link href={mineTrip ? `/requests/${m.request.id}?trip=${m.trip.id}` : `/trips/${m.trip.id}?request=${m.request.id}`}>
                    <Card className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-extrabold">{m.request.title}</p>
                        <Badge tone="accent">{m.score}</Badge>
                      </div>
                      <RouteLine from={m.trip.from_city} to={ref.cityById.get(m.trip.to_city_id)?.name ?? ""} />
                      <MatchReasons reasons={m.reasons} />
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="map-h" className="flex flex-col gap-3">
        <h2 id="map-h" className="text-xl">{t("corridors")}</h2>
        <CorridorMap corridors={corridors} label={t("corridorsAlt")} />
        <ul className="grid grid-cols-2 gap-2 text-sm">
          {corridors.slice(0, 8).map((c) => (
            <li key={`${c.fromCountry}-${c.cityId}`}>
              <Link href={`/explore?from=${c.fromCountry}&to=${c.cityId}`} className="flex min-h-11 flex-col justify-center rounded-xl bg-surface-2 px-3 py-1.5">
                <span className="font-extrabold">{c.fromName} → {c.cityName}</span>
                <span className="text-muted">{t("trips", { count: c.trips })} · {t("requests", { count: c.requests })}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
