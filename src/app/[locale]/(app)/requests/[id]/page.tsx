import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { EmptyState, MatchReasons, SampleBadge, TripCard } from "@/components/laao/cards";
import { LandedCostCard } from "@/components/laao/landed-cost-card";
import { OfferForm } from "@/components/laao/offer-form";
import { RouteLine } from "@/components/laao/route-line";
import { Alert, Badge, Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { formatForeign, formatInr } from "@/lib/money";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { landedCost } from "@/server/pricing/landedCost";
import { loadDuty, loadFees, residentAllowancePaise } from "@/server/pricingData";
import { myMatches, profilesById, tripCard } from "@/server/queries";
import { getReference } from "@/server/reference";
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
  const [t, tc, tcat, tr, ttrip, ref] = await Promise.all([getTranslations("request"), getTranslations("common"), getTranslations("categories"), getTranslations("restricted"), getTranslations("trip"), getReference()]);
  const mine = req.requester_id === viewer.id;
  const [people, fees, duty, allowance] = await Promise.all([profilesById([req.requester_id]), loadFees(), loadDuty(req.category_slug), residentAllowancePaise()]);
  const owner = req.requester_id ? people.get(req.requester_id) : undefined;
  const city = ref.cityById.get(req.deliver_city_id)?.name ?? req.deliver_city_id;
  const from = req.from_country ? ref.countries.find((c) => c.code === req.from_country)?.name ?? req.from_country : tc("anyCountry");
  const cost = landedCost({
    itemPaise: req.price_inr_paise, rewardPaise: req.reward_paise, indiaPricePaise: req.india_price_paise, allowanceLeftPaise: allowance,
    acceptsDuty: req.accepts_duty, duty, fees,
  });
  const matches = await myMatches({ requestId: req.id });
  const tripPeople = await profilesById(matches.map((m) => m.trip.traveller_id));
  const myTripMatches = !mine ? matches.filter((m) => m.trip.traveller_id === viewer.id && (!sp.trip || m.trip.id === sp.trip)) : [];

  return (
    <div className="flex flex-col gap-6">
      {sp.posted ? <Alert tone="ok">{t("posted")}</Alert> : null}
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={req.status === "open" ? "ok" : "neutral"}>{t(`status_${req.status}`)}</Badge>
          <Badge>{tcat(req.category_slug as never)}</Badge>
          <SampleBadge show={req.is_sample} label={tc("sample")} />
        </div>
        <h1 className="text-2xl">{req.title}</h1>
        <RouteLine from={from} to={city} />
      </header>
      <Card className="grid grid-cols-2 gap-3 text-[15px]">
        <p><strong className="text-xl text-accent">{formatInr(req.reward_paise)}</strong><br /><span className="text-sm text-muted">{t("rewardLine")}</span></p>
        <p><strong>{formatForeign(req.price_minor, req.price_currency)}</strong><br /><span className="text-sm text-muted">≈ {formatInr(req.price_inr_paise)}</span></p>
        <p>{req.needed_by ? t("detailNeeded", { date: formatDay(req.needed_by) }) : t("noDeadline")}</p>
        <p>{tc("kg", { value: Number(req.est_weight_kg) * req.quantity })} · ×{req.quantity}</p>
        {req.notes ? <p className="col-span-2 text-muted">{req.notes}</p> : null}
        {req.product_url ? <p className="col-span-2 truncate"><a href={req.product_url} target="_blank" rel="noreferrer nofollow" className="underline">{new URL(req.product_url).hostname}</a></p> : null}
        <p className="col-span-2">
          <Link className="font-extrabold underline" href={`/u/${req.requester_id}`}>{owner?.display_name || "—"}</Link> · {owner?.trust_score ?? 10}/100
        </p>
      </Card>
      {req.restricted_level === "restricted" && req.restricted_reason ? (
        <Alert>{t("restricted", { reason: req.restricted_reason.split(",").map((k) => tr(k as never)).join("; ") })}</Alert>
      ) : null}
      <LandedCostCard cost={cost} />

      {mine ? (
        <section className="flex flex-col gap-3" aria-labelledby="m-h">
          <h2 id="m-h" className="text-xl">{t("matchesTitle")}</h2>
          {matches.length === 0 ? <EmptyState>{t("noMatches")}</EmptyState> : null}
          {matches.map((m) => (
            <TripCard key={m.matchId} trip={tripCard(m.trip, ref, tripPeople)} extra={
              <div className="flex flex-col gap-2">
                <MatchReasons reasons={m.reasons} />
                <OfferForm tripId={m.trip.id} requestId={req.id} defaultRupees={Math.round(req.reward_paise / 100)} cta={ttrip("invite")} />
              </div>
            } />
          ))}
          {req.status === "open" ? <CancelPostButton kind="request" id={req.id} label={t("cancelRequest")} /> : null}
        </section>
      ) : myTripMatches.length ? (
        <section className="flex flex-col gap-3">
          {myTripMatches.map((m) => (
            <Card key={m.matchId} className="flex flex-col gap-2" data-testid="match-card">
              <RouteLine from={m.trip.from_city} to={city} />
              <MatchReasons reasons={m.reasons} />
              <OfferForm tripId={m.trip.id} requestId={req.id} defaultRupees={Math.round(req.reward_paise / 100)} cta={ttrip("makeOffer")} />
            </Card>
          ))}
        </section>
      ) : null}
    </div>
  );
}
