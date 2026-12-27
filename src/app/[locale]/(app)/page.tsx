import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState, MatchReasons, RequestCard, TripCard } from "@/components/laao/cards";
import { DealRow } from "@/components/laao/deal-row";
import { ChevronRightIcon, HelpIcon } from "@/components/laao/icons";
import { WorldMap } from "@/components/laao/world-map";
import { Link, redirect } from "@/i18n/navigation";
import { getViewer } from "@/server/auth";
import { TERMINAL_STATUSES } from "@/server/deals/machine";
import { corridorStats, myDeals, myMatches, profilesById, requestCard, tripCard } from "@/server/queries";
import { getReference } from "@/server/reference";
import { Landing } from "./landing";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const viewer = await getViewer();
  if (!viewer) return <Landing />;
  if (!viewer.profile.onboarded_at) return redirect({ href: "/onboarding", locale });

  const [t, tg, tr, ref] = await Promise.all([getTranslations("home"), getTranslations("guide"), getTranslations("row"), getReference()]);
  const [deals, matches, corridors] = await Promise.all([myDeals(viewer.id), myMatches({ limit: 5 }), corridorStats(ref)]);
  const active = deals.filter((d) => !TERMINAL_STATUSES.includes(d.status)).slice(0, 4);
  const [requesters, travellers] = await Promise.all([
    profilesById(matches.map((m) => m.request.requester_id)), profilesById(matches.map((m) => m.trip.traveller_id)),
  ]);
  const byCountry = new Map<string, { name: string; trips: number; requests: number }>();
  for (const c of corridors) {
    const p = byCountry.get(c.fromCountry) ?? { name: c.fromName, trips: 0, requests: 0 };
    byCountry.set(c.fromCountry, { name: c.fromName, trips: p.trips + c.trips, requests: p.requests + c.requests });
  }

  return (
    <div data-wide className="grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex min-w-0 max-w-2xl flex-col gap-10">
        <section aria-labelledby="deals-h" className="flex flex-col gap-3">
          <h1 className="text-xl">{t("greeting", { name: viewer.profile.display_name })}</h1>
          {deals.length === 0 ? (
            <Link href="/guide" className="grid min-h-16 grid-cols-[auto_1fr_auto] items-center gap-4 rounded-xl bg-surface px-4 py-3 ring-1 ring-line hover:ring-fg">
              <HelpIcon />
              <span><span className="block text-sm text-muted">{tg("newHere")}</span><span className="block font-semibold">{tg("open")}</span></span>
              <ChevronRightIcon className="text-muted" />
            </Link>
          ) : null}
          <h2 id="deals-h" className="sr-only">{t("yourDeals")}</h2>
          {active.length === 0 ? (
            <EmptyState action={
              <div className="flex flex-wrap gap-3">
                <Link href="/post/trip" className={buttonVariants()}>{t("postTrip")}</Link>
                <Link href="/post/request" className={buttonVariants({ variant: "ink" })}>{t("postRequest")}</Link>
              </div>
            }>{t("noDeals")}</EmptyState>
          ) : active.map((d) => <DealRow key={d.id} deal={d} viewerId={viewer.id} />)}
        </section>

        <section aria-labelledby="matches-h">
          <h2 id="matches-h" className="text-lg">{t("bestMatches")}</h2>
          {matches.length === 0 ? <EmptyState action={<Link href="/post" className={buttonVariants({ variant: "ink" })}>{t("postTrip")}</Link>}>{t("noMatches")}</EmptyState> : null}
          {matches.map((m) => m.trip.traveller_id === viewer.id ? (
            <RequestCard key={m.matchId} href={`/requests/${m.request.id}?trip=${m.trip.id}`} request={requestCard(m.request, ref, requesters)} extra={<MatchReasons reasons={m.reasons} />} />
          ) : (
            <TripCard key={m.matchId} trip={tripCard(m.trip, ref, travellers)} extra={<MatchReasons reasons={m.reasons} />} />
          ))}
        </section>
      </div>

      <section aria-labelledby="map-h" className="flex min-w-0 max-w-2xl flex-col gap-3">
        <h2 id="map-h" className="text-lg">{t("map")}</h2>
        <WorldMap
          routes={corridors.map((c) => ({ country: c.fromCountry, metroId: c.cityId }))}
          labels={[...byCountry.entries()].map(([country, c]) => ({ country, name: c.name, note: t("trips", { count: c.trips }) }))}
          alt={t("corridorsAlt")} view={[84, 40, 392, 454]} className="rounded-xl max-lg:-mx-4 max-lg:rounded-none"
        />
        <ul>
          {corridors.slice(0, 8).map((c) => (
            <li key={`${c.fromCountry}-${c.cityId}`}>
              <Link href={`/explore?from=${c.fromCountry}&to=${c.cityId}`} className="flex min-h-12 items-center justify-between gap-4 border-b border-line text-sm">
                <span className="font-semibold">{tr("fromTo", { from: c.fromName, to: c.cityName })}</span>
                <span className="text-right text-muted tabular-nums">{t("trips", { count: c.trips })}, {t("requests", { count: c.requests })}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
