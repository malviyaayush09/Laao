import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AllowanceMeter } from "@/components/laao/allowance-meter";
import { EmptyState, MatchReasons, RequestCard, SampleBadge } from "@/components/laao/cards";
import { OfferForm } from "@/components/laao/offer-form";
import { Facts } from "@/components/laao/facts";
import { RouteStrip } from "@/components/laao/route-strip";
import { Alert, Badge, Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { tripAllowance } from "@/server/allowance";
import { requireViewer } from "@/server/auth";
import { allowanceWarning } from "@/server/customs/allowance";
import { userClient } from "@/server/db/clients";
import { myMatches, profilesById, requestCard } from "@/server/queries";
import { getReference, metroOf } from "@/server/reference";
import { CancelPostButton } from "./cancel-button";

export default async function TripPage({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: Promise<{ posted?: string; request?: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const viewer = await requireViewer();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await userClient();
  const { data: trip } = await db.from("trips").select("*").eq("id", id).maybeSingle();
  if (!trip) notFound();
  const [t, tc, to, tr, ref] = await Promise.all([getTranslations("trip"), getTranslations("common"), getTranslations("offer"), getTranslations("row"), getReference()]);
  const mine = trip.traveller_id === viewer.id;
  const people = await profilesById([trip.traveller_id]);
  const owner = trip.traveller_id ? people.get(trip.traveller_id) : undefined;
  const city = ref.cityById.get(trip.to_city_id)?.name ?? trip.to_city_id;

  const matches = await myMatches({ tripId: trip.id });
  const allowance = mine ? await tripAllowance(trip) : null;
  const matchPeople = await profilesById(matches.map((m) => m.request.requester_id));
  // Requester viewing someone's trip: their own matching requests, to invite this traveller.
  const myRequestMatches = !mine ? matches.filter((m) => m.request.requester_id === viewer.id) : [];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-5">
        <RouteStrip fromCountry={trip.from_country} fromCity={trip.from_city} metroId={metroOf(trip.to_city_id, ref.cityById)} toName={city} />
        {sp.posted ? <Alert tone="ok">{t("posted")}</Alert> : null}
        <header>
          <h1 className="text-xl">{t("lands", { date: formatDay(trip.arrival_date) })}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
            <Link className="-my-2.5 inline-flex min-h-11 items-center font-semibold underline decoration-control underline-offset-4" href={`/u/${trip.traveller_id}`}>{owner?.display_name || "—"}</Link>
            <span className="text-muted">{tr("trust", { score: owner?.trust_score ?? 10 })}</span>
            <Badge tone={trip.status === "open" ? "ok" : "neutral"}>{t(`status_${trip.status}`)}</Badge>
            <SampleBadge show={trip.is_sample} label={tc("sample")} />
          </p>
        </header>
        <Facts items={[
          [t("factSpare"), tr("spareKg", { kg: Number(trip.spare_weight_kg) })],
          [t("factMax"), formatInr(trip.max_item_value_paise)],
          [t("meet"), trip.handover_options.map((h) => t(`handover_${h}` as never)).join(", ")],
        ]} />
        {trip.note ? <p className="text-sm">{trip.note}</p> : null}
      </div>

      {mine && allowance ? <AllowanceMeter meter={allowance.meter} sourceUrl={allowance.sourceUrl} /> : null}

      {mine ? (
        <section className="flex flex-col" aria-labelledby="m-h">
          <h2 id="m-h" className="text-lg">{t("matchesTitle")}</h2>
          {matches.length === 0 ? <EmptyState>{t("noMatches")}</EmptyState> : null}
          {matches.map((m) => {
            const warn = allowance && !m.request.accepts_duty
              ? allowanceWarning(allowance.meter, { itemValuePaise: m.request.price_inr_paise, categorySlug: m.request.category_slug, quantity: m.request.quantity })
              : "none";
            const over = allowance ? m.request.price_inr_paise - allowance.meter.leftPaise : 0;
            return (
              <RequestCard key={m.matchId} request={requestCard(m.request, ref, matchPeople)} extra={
                <>
                  <MatchReasons reasons={m.reasons} />
                  <OfferForm tripId={trip.id} requestId={m.request.id} defaultRupees={Math.round(m.request.reward_paise / 100)} cta={t("makeOffer")}
                    warning={warn === "over" ? to("allowanceOver", { amount: formatInr(over) }) : warn === "near" ? to("allowanceNear") : undefined} />
                </>
              } />
            );
          })}
          {trip.status === "open" ? <div className="mt-6"><CancelPostButton kind="trip" id={trip.id} label={t("cancelTrip")} /></div> : null}
        </section>
      ) : myRequestMatches.length ? (
        <section className="flex flex-col gap-3">
          {myRequestMatches.filter((m) => !sp.request || m.request.id === sp.request).map((m) => (
            <Card key={m.matchId} className="flex flex-col gap-3">
              <p className="text-lg font-extrabold leading-tight">{m.request.title}</p>
              <MatchReasons reasons={m.reasons} />
              <OfferForm tripId={trip.id} requestId={m.request.id} defaultRupees={Math.round(m.request.reward_paise / 100)} cta={t("invite")} />
            </Card>
          ))}
        </section>
      ) : null}
    </div>
  );
}
