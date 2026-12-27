import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState, RequestCard, TripCard } from "@/components/laao/cards";
import { Case } from "@/components/laao/case";
import { DealRows, Packing, steps } from "@/components/laao/deal-row";
import { Suitcase, Thing } from "@/components/laao/thing";
import { buttonVariants } from "@/components/ui/button";
import { Link, redirect } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { cityName } from "@/lib/route-map";
import { getViewer } from "@/server/auth";
import { TERMINAL_STATUSES } from "@/server/deals/machine";
import { myDeals, myMatches, myNextTrip, profilesById, requestCard, tripCard } from "@/server/queries";
import { getReference } from "@/server/reference";
import { Landing } from "./landing";

const SUGGESTIONS = 3;

/** One thing to do, large, in the open bag. Everything else is a short list beside it. */
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const viewer = await getViewer();
  if (!viewer) return <Landing />;
  if (!viewer.profile.onboarded_at) return redirect({ href: "/onboarding", locale });

  const [t, tg, tr, tp, ref, deals, matches, trip] = await Promise.all([
    getTranslations("home"), getTranslations("guide"), getTranslations("row"), getTranslations("post"), getReference(),
    myDeals(viewer.id), myMatches({ limit: 10 }), myNextTrip(viewer.id),
  ]);
  const open = deals.filter((d) => !TERMINAL_STATUSES.includes(d.status));
  const first = (await steps(open, viewer.id))[0];
  const now = first?.next.yours ? first.deal : null;
  const rest = open.filter((d) => d.id !== now?.id);
  const bringing = rest.filter((d) => d.traveller_id === viewer.id);
  const coming = rest.filter((d) => d.traveller_id !== viewer.id);
  // A few suggestions at most, with room for one of each kind. The rest are on the trip's or request's own page.
  const mine = matches.filter((m) => m.trip.traveller_id === viewer.id);
  const others = matches.filter((m) => m.trip.traveller_id !== viewer.id);
  const forMyTrip = mine.slice(0, others.length ? SUGGESTIONS - 1 : SUGGESTIONS);
  const forMyRequest = others.slice(0, SUGGESTIONS - forMyTrip.length);
  const people = await profilesById([...forMyTrip.map((m) => m.request.requester_id), ...forMyRequest.map((m) => m.trip.traveller_id)]);
  const hello = t("greeting", { name: viewer.profile.display_name });

  return (
    <div className="duo">
      <Case inner="flex flex-col lg:min-h-[30rem]" aria-labelledby="home-h">
        <h1 id="home-h" className="title max-w-[18ch]">
          {trip ? tr("fromTo", { from: cityName(trip.from_city), to: ref.cityById.get(trip.to_city_id)?.name ?? trip.to_city_id }) : open.length ? hello : t("newPost")}
        </h1>
        {trip ? <p className="mt-2 text-lg">{hello}. {t("landWith", { date: formatDay(trip.arrival_date), kg: Number(trip.spare_weight_kg) })}</p> : open.length ? null : <p className="mt-2 text-lg">{hello}</p>}
        {now ? (
          <section aria-labelledby="now-h" className="mt-8 flex flex-1 flex-col lg:mt-10">
            <h2 id="now-h" className="head mb-4">{t("doNext")}</h2>
            <div className="packing-loose"><Packing deals={[now]} viewerId={viewer.id} /></div>
          </section>
        ) : open.length ? <p className="name mt-8 max-w-[26ch]">{t("nothingNow")}</p> : trip ? <p className="name mt-8 max-w-[26ch]">{t("bagEmpty")}</p> : (
          <div className="packing mt-8">
            <Link href="/post/request" className="packed is-asked"><Thing name="parcel" asked /><span className="tag label"><strong>{t("postRequest")}</strong><span>{tp("requestSub")}</span></span></Link>
            <Link href="/post/trip" className="packed is-asked"><Thing name="laptop" asked /><span className="tag label"><strong>{t("postTrip")}</strong><span>{tp("tripSub")}</span></span></Link>
          </div>
        )}
      </Case>

      <aside className="flex flex-col gap-10">
        {deals.length === 0 ? <Link href="/guide" className="word self-start text-lg">{tg("newHere")} {tg("open")}</Link> : null}
        {bringing.length ? <section aria-labelledby="b-h"><h2 id="b-h" className="head mb-4">{t("bringing")}</h2><div className="list"><DealRows deals={bringing} viewerId={viewer.id} /></div></section> : null}
        {coming.length ? <section aria-labelledby="c-h"><h2 id="c-h" className="head mb-4">{t("coming")}</h2><div className="list"><DealRows deals={coming} viewerId={viewer.id} /></div></section> : null}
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
        {matches.length === 0 && open.length === 0 ? (
          <EmptyState art={<Suitcase id="empty" kg={8} />} action={<Link href="/explore" className={buttonVariants({ variant: "word" })}>{t("map")}</Link>}>{t("noMatches")}</EmptyState>
        ) : <Link href="/explore" className="word self-start">{t("map")}</Link>}
      </aside>
    </div>
  );
}
