import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState, RequestCard, TripCard } from "@/components/laao/cards";
import { Case } from "@/components/laao/case";
import { DealRows, Packing } from "@/components/laao/deal-row";
import { Suitcase, Thing } from "@/components/laao/thing";
import { buttonVariants } from "@/components/ui/button";
import { Link, redirect } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { cityName } from "@/lib/route-map";
import { getViewer } from "@/server/auth";
import { TERMINAL_STATUSES } from "@/server/deals/machine";
import { corridorStats, myDeals, myMatches, profilesById, requestCard, tripCard } from "@/server/queries";
import { getReference } from "@/server/reference";
import { Landing } from "./landing";

/** The bag you're carrying, open in front of you. Beside it, still on the outside: what would fit, and your things in other people's bags. */
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const viewer = await getViewer();
  if (!viewer) return <Landing />;
  if (!viewer.profile.onboarded_at) return redirect({ href: "/onboarding", locale });

  const [t, tg, tr, tp, ref] = await Promise.all([getTranslations("home"), getTranslations("guide"), getTranslations("row"), getTranslations("post"), getReference()]);
  const [deals, matches, corridors] = await Promise.all([myDeals(viewer.id), myMatches({ limit: 5 }), corridorStats(ref)]);
  const people = await profilesById(matches.map((m) => (m.trip.traveller_id === viewer.id ? m.request.requester_id : m.trip.traveller_id)));
  const open = deals.filter((d) => !TERMINAL_STATUSES.includes(d.status));
  const carrying = open.filter((d) => d.traveller_id === viewer.id);
  const coming = open.filter((d) => d.traveller_id !== viewer.id);
  const forMyTrip = matches.filter((m) => m.trip.traveller_id === viewer.id);
  const forMyRequest = matches.filter((m) => m.trip.traveller_id !== viewer.id);
  const trip = forMyTrip[0]?.trip;
  const inside = carrying.length || trip ? carrying : coming;
  const outside = inside === coming ? [] : coming;

  return (
    <>
      <div className="duo">
        <Case strap inner="flex flex-col lg:min-h-[34rem]" aria-labelledby="bag-h">
          <h1 id="bag-h" className="title max-w-[16ch]">
            {trip ? tr("fromTo", { from: cityName(trip.from_city), to: ref.cityById.get(trip.to_city_id)?.name ?? trip.to_city_id }) : inside === coming && coming.length ? t("coming") : t("yourBag")}
          </h1>
          <p className="mb-6 mt-2 text-lg lg:mb-10">{t("greeting", { name: viewer.profile.display_name })}. {trip ? t("landOn", { date: formatDay(trip.arrival_date) }) : ""}</p>
          {inside.length ? <Packing deals={inside.slice(0, 4)} viewerId={viewer.id} /> : trip ? (
            <p className="name max-w-[26ch]">{t("bagEmpty")}</p>
          ) : (
            <div className="packing">
              <Link href="/post/request" className="packed is-asked"><Thing name="parcel" asked /><span className="tag label"><strong>{t("postRequest")}</strong><span>{tp("requestSub")}</span></span></Link>
              <Link href="/post/trip" className="packed is-asked"><Thing name="laptop" asked /><span className="tag label"><strong>{t("postTrip")}</strong><span>{tp("tripSub")}</span></span></Link>
            </div>
          )}
          {trip ? (
            <p className="mt-auto flex flex-wrap items-end gap-x-4 pt-9"><span className="huge">{tr("spareKg", { kg: Number(trip.spare_weight_kg) })}</span><span className="text-lg font-semibold lg:pb-2">{t("spare")}</span></p>
          ) : null}
        </Case>

        <aside className="flex flex-col gap-10">
          {deals.length === 0 ? (
            <Link href="/guide" className="word self-start text-lg">{tg("newHere")} {tg("open")}</Link>
          ) : null}
          {outside.length ? <section aria-labelledby="out-h"><h2 id="out-h" className="head mb-4">{t("elsewhere")}</h2><div className="list"><DealRows deals={outside.slice(0, 4)} viewerId={viewer.id} /></div></section> : null}
          {forMyTrip.length ? (
            <section aria-labelledby="fit-h"><h2 id="fit-h" className="head mb-4">{t("wouldFit")}</h2>
              <div className="list">{forMyTrip.map((m) => <RequestCard key={m.matchId} request={requestCard(m.request, ref, people)} href={`/requests/${m.request.id}?trip=${m.trip.id}`} />)}</div>
            </section>
          ) : null}
          {forMyRequest.length ? (
            <section aria-labelledby="fly-h"><h2 id="fly-h" className="head mb-4">{t("flying")}</h2>
              <div className="list">{forMyRequest.map((m) => <TripCard key={m.matchId} trip={tripCard(m.trip, ref, people)} />)}</div>
            </section>
          ) : null}
          {matches.length === 0 ? (
            <section aria-labelledby="best-h"><h2 id="best-h" className="head mb-2">{t("bestMatches")}</h2>
              <EmptyState art={<Suitcase id="empty" kg={8} />} action={<Link href="/explore" className={buttonVariants({ variant: "word" })}>{t("map")}</Link>}>{t("noMatches")}</EmptyState>
            </section>
          ) : null}
        </aside>
      </div>

      {corridors.length ? (
        <section aria-labelledby="map-h" className="pad mt-12 lg:mt-16">
          <h2 id="map-h" className="head mb-4">{t("map")}</h2>
          <ul className="lines lg:columns-2 lg:gap-13">
            {corridors.slice(0, 8).map((c) => (
              <li key={`${c.fromCountry}-${c.cityId}`} className="break-inside-avoid">
                <Link href={`/explore?from=${c.fromCountry}&to=${c.cityId}`} className="flex min-h-13 flex-wrap items-center justify-between gap-x-6 py-2 hover:text-tag">
                  <span className="text-lg font-semibold">{tr("fromTo", { from: c.fromName, to: c.cityName })}</span>
                  <span className="text-quiet">{t("trips", { count: c.trips })}, {t("requests", { count: c.requests })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
