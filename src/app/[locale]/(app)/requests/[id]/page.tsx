import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { EmptyState, MatchReasons, SampleBadge, TripCard } from "@/components/laao/cards";
import { LandedCostCard } from "@/components/laao/landed-cost-card";
import { OfferForm } from "@/components/laao/offer-form";
import { Facts } from "@/components/laao/facts";
import { ItemList } from "@/components/laao/item-list";
import { LinkIcon } from "@/components/laao/icons";
import { RouteStrip } from "@/components/laao/route-strip";
import { Alert, Badge, Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { formatForeign, formatInr } from "@/lib/money";
import { cityName } from "@/lib/route-map";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { landedCost } from "@/server/pricing/landedCost";
import { loadDuty, loadFees, residentAllowancePaise } from "@/server/pricingData";
import { myMatches, profilesById, tripCard } from "@/server/queries";
import { getReference, metroOf } from "@/server/reference";
import { CancelPostButton } from "../../trips/[id]/cancel-button";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const db = await userClient();
  const { data } = /^[0-9a-f-]{36}$/.test(id) ? await db.from("requests").select("title").eq("id", id).maybeSingle() : { data: null };
  return { title: data?.title ?? "Request" };
}

export default async function RequestPage({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ posted?: string; trip?: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const viewer = await requireViewer();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await userClient();
  const { data: req } = await db.from("requests").select("*").eq("id", id).maybeSingle();
  if (!req) notFound();
  const [t, tp, trow, tc, tcat, tr, ttrip, ref] = await Promise.all([getTranslations("request"), getTranslations("pickup"), getTranslations("row"), getTranslations("common"), getTranslations("categories"), getTranslations("restricted"), getTranslations("trip"), getReference()]);
  const mine = req.requester_id === viewer.id;
  const [people, fees, duty, allowance] = await Promise.all([profilesById([req.requester_id]), loadFees(), loadDuty(req.category_slug), residentAllowancePaise()]);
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
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-5">
        {req.from_country ? <RouteStrip fromCountry={req.from_country} fromCity={pickupCity ?? from} metroId={metroOf(req.deliver_city_id, ref.cityById)} toName={city} /> : null}
        {sp.posted ? <Alert tone="ok">{t("posted")}</Alert> : null}
        <header>
          <h1 className="text-xl">{req.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
            <Link className="-my-2.5 inline-flex min-h-11 items-center font-semibold underline decoration-control underline-offset-4" href={`/u/${req.requester_id}`}>{owner?.display_name || "—"}</Link>
            <span className="text-muted">{trow("trust", { score: owner?.trust_score ?? 10 })}</span>
            <Badge tone={req.status === "open" ? "ok" : "neutral"}>{t(`status_${req.status}`)}</Badge>
            <SampleBadge show={req.is_sample} label={tc("sample")} />
          </p>
        </header>
        <Facts items={[
          [t("rewardLine"), <span key="r" className="text-lg font-extrabold">{formatInr(req.reward_paise)}</span>],
          pickupCity ? [tp("pickUpIn"), pickupCity] : [t("price"), formatForeign(req.price_minor, req.price_currency)],
          req.from_country ? null : [t("fromCountry"), from],
          [t("factNeeded"), req.needed_by ? formatDay(req.needed_by) : t("noDeadline")],
          [t("deliverTo"), city],
          [t("category"), tcat(req.category_slug as never)],
          pickupCity ? [tp("weight"), tc("kg", { value: Number(req.est_weight_kg) })] : [t("quantity"), `${req.quantity} (${tc("kg", { value: Math.round(Number(req.est_weight_kg) * req.quantity * 100) / 100 })})`],
        ]} />
        {req.notes ? <p className="text-sm">{req.notes}</p> : null}
        {req.product_url ? (
          <a href={req.product_url} target="_blank" rel="noreferrer nofollow" className="flex min-h-11 items-center gap-2 self-start text-sm font-semibold underline decoration-control underline-offset-4">
            <LinkIcon width={18} height={18} />{new URL(req.product_url).hostname}
          </a>
        ) : null}
        {req.restricted_level === "restricted" && req.restricted_reason ? (
          <Alert>{t("restricted", { reason: req.restricted_reason.split(",").map((k) => tr(k as never)).join("; ") })}</Alert>
        ) : null}
      </div>
      {pickupCity ? (
        <section className="flex flex-col gap-2" aria-labelledby="in-h">
          <h2 id="in-h" className="text-lg">{tp("insideTitle")}</h2>
          <ItemList items={(items ?? []).map((i) => ({ id: i.id, name: i.name, quantity: i.quantity, valuePaise: i.value_paise }))} totalLabel={tp("declared")} />
          <p className="text-sm text-muted">{tp("insideHint")}</p>
        </section>
      ) : <LandedCostCard cost={cost} forOther={!mine} />}

      {mine ? (
        <section className="flex flex-col" aria-labelledby="m-h">
          <h2 id="m-h" className="text-lg">{t("matchesTitle")}</h2>
          {matches.length === 0 ? <EmptyState>{t("noMatches")}</EmptyState> : null}
          {matches.map((m) => (
            <TripCard key={m.matchId} trip={tripCard(m.trip, ref, tripPeople)} extra={
              <>
                <MatchReasons reasons={m.reasons} />
                <OfferForm tripId={m.trip.id} requestId={req.id} defaultRupees={Math.round(req.reward_paise / 100)} cta={ttrip("invite")} />
              </>
            } />
          ))}
          {req.status === "open" ? <div className="mt-6"><CancelPostButton kind="request" id={req.id} label={t("cancelRequest")} /></div> : null}
        </section>
      ) : myTripMatches.length ? (
        <section className="flex flex-col gap-3">
          {myTripMatches.map((m) => (
            <Card key={m.matchId} className="flex flex-col gap-3" data-testid="match-card">
              <p className="text-lg font-extrabold leading-tight">{trow("fromTo", { from: cityName(m.trip.from_city), to: city })}, {ttrip("lands", { date: formatDay(m.trip.arrival_date) }).toLowerCase()}</p>
              <MatchReasons reasons={m.reasons} />
              <OfferForm tripId={m.trip.id} requestId={req.id} defaultRupees={Math.round(req.reward_paise / 100)} cta={ttrip("makeOffer")} />
            </Card>
          ))}
        </section>
      ) : null}
    </div>
  );
}
