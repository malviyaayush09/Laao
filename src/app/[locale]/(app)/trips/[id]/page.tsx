import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AllowanceMeter } from "@/components/laao/allowance-meter";
import { EmptyState, MatchReasons, RequestCard, SampleBadge } from "@/components/laao/cards";
import { OfferForm } from "@/components/laao/offer-form";
import { RouteLine } from "@/components/laao/route-line";
import { Alert, Badge, Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { tripAllowance } from "@/server/allowance";
import { requireViewer } from "@/server/auth";
import { allowanceWarning } from "@/server/customs/allowance";
import { userClient } from "@/server/db/clients";
import { myMatches, profilesById, requestCard } from "@/server/queries";
import { getReference } from "@/server/reference";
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
  const [t, tc, to, ref] = await Promise.all([getTranslations("trip"), getTranslations("common"), getTranslations("offer"), getReference()]);
  const mine = trip.traveller_id === viewer.id;
  const people = await profilesById([trip.traveller_id]);
  const owner = trip.traveller_id ? people.get(trip.traveller_id) : undefined;
  const city = ref.cityById.get(trip.to_city_id)?.name ?? trip.to_city_id;
  const country = ref.countries.find((c) => c.code === trip.from_country)?.name ?? trip.from_country;

  const matches = await myMatches({ tripId: trip.id });
  const allowance = mine ? await tripAllowance(trip) : null;
  const matchPeople = await profilesById(matches.map((m) => m.request.requester_id));
  // Requester viewing someone's trip: their own matching requests, to invite this traveller.
  const myRequestMatches = !mine ? matches.filter((m) => m.request.requester_id === viewer.id) : [];

  return (
    <div className="flex flex-col gap-6">
      {sp.posted ? <Alert tone="ok">{t("posted")}</Alert> : null}
      <header className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Badge tone={trip.status === "open" ? "ok" : "neutral"}>{t(`status_${trip.status}`)}</Badge>
          <SampleBadge show={trip.is_sample} label={tc("sample")} />
        </div>
        <h1 className="text-2xl">{t("detailTitle", { from: `${trip.from_city}, ${country}`, to: city })}</h1>
        <RouteLine from={trip.from_city} to={city} />
      </header>
      <Card className="grid grid-cols-2 gap-3 text-[15px]">
        <p><strong>{t("lands", { date: formatDay(trip.arrival_date) })}</strong></p>
        <p>{t("spare", { kg: Number(trip.spare_weight_kg) })}</p>
        <p>{t("maxItem", { amount: formatInr(trip.max_item_value_paise) })}</p>
        <p>{trip.handover_options.map((h) => t(`handover_${h}` as never)).join(", ")}</p>
        <p className="col-span-2">
          {t("by")}: <Link className="font-extrabold underline" href={`/u/${trip.traveller_id}`}>{owner?.display_name || "—"}</Link> · {owner?.trust_score ?? 10}/100
        </p>
        {trip.note ? <p className="col-span-2 text-muted">{trip.note}</p> : null}
      </Card>

      {mine && allowance ? <AllowanceMeter meter={allowance.meter} sourceUrl={allowance.sourceUrl} /> : null}
      {mine && sp.posted ? (
        <Card className="border-dashed">
          <h2 className="text-lg">{t("returnLegTitle")}</h2>
          <p className="text-muted">{t("returnLegBody")}</p>
        </Card>
      ) : null}

      {mine ? (
        <section className="flex flex-col gap-3" aria-labelledby="m-h">
          <h2 id="m-h" className="text-xl">{t("matchesTitle")}</h2>
          {matches.length === 0 ? <EmptyState>{t("noMatches")}</EmptyState> : null}
          {matches.map((m) => {
            const warn = allowance && !m.request.accepts_duty
              ? allowanceWarning(allowance.meter, { itemValuePaise: m.request.price_inr_paise, categorySlug: m.request.category_slug, quantity: m.request.quantity })
              : "none";
            const over = allowance ? m.request.price_inr_paise - allowance.meter.leftPaise : 0;
            return (
              <RequestCard key={m.matchId} request={requestCard(m.request, ref, matchPeople)} extra={
                <div className="flex flex-col gap-2">
                  <MatchReasons reasons={m.reasons} />
                  <OfferForm tripId={trip.id} requestId={m.request.id} defaultRupees={Math.round(m.request.reward_paise / 100)} cta={t("makeOffer")}
                    warning={warn === "over" ? to("allowanceOver", { amount: formatInr(over) }) : warn === "near" ? to("allowanceNear") : undefined} />
                </div>
              } />
            );
          })}
          {trip.status === "open" ? <CancelPostButton kind="trip" id={trip.id} label={t("cancelTrip")} /> : null}
        </section>
      ) : myRequestMatches.length ? (
        <section className="flex flex-col gap-3">
          {myRequestMatches.filter((m) => !sp.request || m.request.id === sp.request).map((m) => (
            <Card key={m.matchId} className="flex flex-col gap-2">
              <p className="font-extrabold">{m.request.title}</p>
              <MatchReasons reasons={m.reasons} />
              <OfferForm tripId={trip.id} requestId={m.request.id} defaultRupees={Math.round(m.request.reward_paise / 100)} cta={t("invite")} />
            </Card>
          ))}
        </section>
      ) : null}
    </div>
  );
}
