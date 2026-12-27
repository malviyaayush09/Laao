import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { EmptyState, MatchReasons, SampleBadge, TripCard } from "@/components/laao/cards";
import { LandedCostCard } from "@/components/laao/landed-cost-card";
import { OfferForm } from "@/components/laao/offer-form";
import { Facts } from "@/components/laao/facts";
import { ItemList } from "@/components/laao/item-list";
import { Case } from "@/components/laao/case";
import { PhotoStrip } from "@/components/laao/photo-strip";
import { ReportLink } from "@/components/laao/report-link";
import { Suitcase, Thing } from "@/components/laao/thing";
import { Alert, Badge } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { formatForeign, formatInr } from "@/lib/money";
import { cityName } from "@/lib/route-map";
import { thingFor } from "@/lib/things";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { landedCost } from "@/server/pricing/landedCost";
import { loadDuty, loadFees, residentAllowancePaise } from "@/server/pricingData";
import { myMatches, profilesById, tripCard } from "@/server/queries";
import { getReference } from "@/server/reference";
import { requestPhotos } from "@/server/requests/photos";
import { CancelPostButton } from "../../trips/[id]/cancel-button";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const db = await userClient();
  const { data } = /^[0-9a-f-]{36}$/.test(id) ? await db.from("requests").select("title").eq("id", id).maybeSingle() : { data: null };
  return { title: data?.title ?? "Request" };
}

export default async function RequestPage({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ posted?: string; photos?: string; trip?: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const viewer = await requireViewer();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await userClient();
  const { data: req } = await db.from("requests").select("*").eq("id", id).maybeSingle();
  if (!req) notFound();
  const [t, tp, trow, tc, tcat, tr, ttrip, tn, tm, ref] = await Promise.all([getTranslations("request"), getTranslations("pickup"), getTranslations("row"), getTranslations("common"), getTranslations("categories"), getTranslations("restricted"), getTranslations("trip"), getTranslations("nav"), getTranslations("match"), getReference()]);
  const mine = req.requester_id === viewer.id;
  const [trep, photos, people, fees, duty, allowance] = await Promise.all([getTranslations("report"), requestPhotos(req.id), profilesById([req.requester_id]), loadFees(), loadDuty(req.category_slug), residentAllowancePaise()]);
  const owner = req.requester_id ? people.get(req.requester_id) : undefined;
  const city = ref.cityById.get(req.deliver_city_id)?.name ?? req.deliver_city_id;
  const from = req.from_country ? ref.countries.find((c) => c.code === req.from_country)?.name ?? req.from_country : tc("anyCountry");
  const cost = landedCost({
    itemPaise: req.price_inr_paise, rewardPaise: req.reward_paise, indiaPricePaise: req.india_price_paise, allowanceLeftPaise: allowance,
    acceptsDuty: req.accepts_duty, duty, fees,
  });
  const pickupCity = req.pickup_city_id ? ref.cityById.get(req.pickup_city_id)?.name ?? null : null;
  const { data: items } = pickupCity ? await db.from("request_items").select("*").eq("request_id", req.id).order("position") : { data: [] };
  const matches = await myMatches({ requestId: req.id });
  const tripPeople = await profilesById(matches.map((m) => m.trip.traveller_id));
  const myTripMatches = !mine ? matches.filter((m) => m.trip.traveller_id === viewer.id && (!sp.trip || m.trip.id === sp.trip)) : [];

  return (
    <div className="duo">
      <Case inner="flex flex-col gap-7">
        {sp.posted ? <Alert tone="ok">{t("posted")}</Alert> : null}
        <header className="show">
          <Thing name={thingFor(req.title, req.category_slug)} />
          <div className="min-w-0">
            <h1 className="title">{req.title}</h1>
            <p className="mt-3 text-lg font-semibold">{trow("fromTo", { from: pickupCity ?? from, to: city })}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3">
              <Link className="word" href={`/u/${req.requester_id}`}>{owner?.display_name || "—"}</Link>
              <span className="text-quiet">{trow("trust", { score: owner?.trust_score ?? 10 })}</span>
              <Badge tone={req.status === "open" ? "ok" : "neutral"}>{t(`status_${req.status}`)}</Badge>
              <SampleBadge show={req.is_sample} label={tc("sample")} />
            </p>
          </div>
        </header>
        <p className="flex flex-wrap items-end gap-x-4"><span className="huge">{formatInr(req.reward_paise)}</span><span className="text-lg font-semibold lg:pb-2">{trow("reward")}</span></p>
        <Facts items={[
          [t("factNeeded"), req.needed_by ? formatDay(req.needed_by) : t("noDeadline")],
          pickupCity ? [tp("pickUpIn"), pickupCity] : [t("price"), formatForeign(req.price_minor, req.price_currency)],
          [t("category"), tcat(req.category_slug as never)],
          pickupCity ? [tp("weight"), tc("kg", { value: Number(req.est_weight_kg) })] : [t("quantity"), `${req.quantity} (${tc("kg", { value: Math.round(Number(req.est_weight_kg) * req.quantity * 100) / 100 })})`],
        ]} />
        <PhotoStrip requestId={req.id} photos={photos} canEdit={mine && req.status === "open"} failedBefore={mine && sp.photos === "failed"} />
        {req.notes ? <p className="max-w-(--measure)">{req.notes}</p> : null}
        {req.product_url ? <a href={req.product_url} target="_blank" rel="noreferrer nofollow" className="word self-start">{new URL(req.product_url).hostname}</a> : null}
        {req.restricted_level === "restricted" && req.restricted_reason ? (
          <Alert>{t("restricted", { reason: req.restricted_reason.split(",").map((k) => tr(k as never)).join("; ") })}</Alert>
        ) : null}
        {myTripMatches.map((m) => (
          <section key={m.matchId} className="ask-next mt-0 flex flex-col items-start gap-3" data-testid="match-card">
            <p className="name">{trow("fromTo", { from: cityName(m.trip.from_city), to: city })}, {tm("lands", { date: formatDay(m.trip.arrival_date) })}</p>
            <MatchReasons reasons={m.reasons} />
            <OfferForm tripId={m.trip.id} requestId={req.id} defaultRupees={Math.round(req.reward_paise / 100)} cta={ttrip("makeOffer")} />
          </section>
        ))}
        {mine && req.status === "open" ? <CancelPostButton kind="request" id={req.id} label={t("cancelRequest")} /> : null}
        {mine ? null : <ReportLink kind="request" id={req.id} label={trep("request")} />}
      </Case>

      <aside className="flex flex-col gap-10">
        {pickupCity ? (
          <section className="paper receipt" aria-labelledby="in-h">
            <h2 id="in-h" className="head mb-3">{tp("insideTitle")}</h2>
            <ItemList items={(items ?? []).map((i) => ({ id: i.id, name: i.name, quantity: i.quantity, valuePaise: i.value_paise }))} totalLabel={tp("declared")} />
            <p className="mt-2 text-sm text-quiet">{tp("insideHint")}</p>
          </section>
        ) : <LandedCostCard cost={cost} forOther={!mine} />}
        {mine ? (
          <section aria-labelledby="m-h">
            <h2 id="m-h" className="head mb-4">{t("matchesTitle")}</h2>
            {matches.length === 0 ? <EmptyState art={<Suitcase id="empty" kg={8} />} action={<Link href="/explore" className="word">{tn("explore")}</Link>}>{t("noMatches")}</EmptyState> : null}
            <div className="list">
              {matches.map((m) => (
                <TripCard key={m.matchId} trip={tripCard(m.trip, ref, tripPeople)} extra={
                  <>
                    <MatchReasons reasons={m.reasons} />
                    <OfferForm tripId={m.trip.id} requestId={req.id} defaultRupees={Math.round(req.reward_paise / 100)} cta={ttrip("invite")} />
                  </>
                } />
              ))}
            </div>
          </section>
        ) : null}
      </aside>
    </div>
  );
}
