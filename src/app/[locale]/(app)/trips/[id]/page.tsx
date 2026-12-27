import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AllowanceMeter } from "@/components/laao/allowance-meter";
import { EmptyState, MatchReasons, RequestCard, SampleBadge } from "@/components/laao/cards";
import { OfferForm } from "@/components/laao/offer-form";
import { Facts } from "@/components/laao/facts";
import { Case } from "@/components/laao/case";
import { Thing } from "@/components/laao/thing";
import { Alert, Badge } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { cityName } from "@/lib/route-map";
import { thingFor } from "@/lib/things";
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
  const [t, tc, to, tr, tn, ref] = await Promise.all([getTranslations("trip"), getTranslations("common"), getTranslations("offer"), getTranslations("row"), getTranslations("nav"), getReference()]);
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
    <div className="duo">
      <Case inner="flex flex-col gap-7">
        {sp.posted ? <Alert tone="ok">{t("posted")}</Alert> : null}
        <header>
          <h1 className="title max-w-[16ch]">{tr("fromTo", { from: cityName(trip.from_city), to: city })}</h1>
          <p className="mt-3 text-lg font-semibold">{t("lands", { date: formatDay(trip.arrival_date) })}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3">
            <Link className="word" href={`/u/${trip.traveller_id}`}>{owner?.display_name || "—"}</Link>
            <span className="text-quiet">{tr("trust", { score: owner?.trust_score ?? 10 })}</span>
            <Badge tone={trip.status === "open" ? "ok" : "neutral"}>{t(`status_${trip.status}`)}</Badge>
            <SampleBadge show={trip.is_sample} label={tc("sample")} />
          </p>
        </header>
        <p className="flex flex-wrap items-end gap-x-4"><span className="huge">{tr("spareKg", { kg: Number(trip.spare_weight_kg) })}</span><span className="text-lg font-semibold lg:pb-2">{t("factSpare").toLowerCase()}</span></p>
        <Facts items={[
          [t("factMax"), formatInr(trip.max_item_value_paise)],
          [t("meet"), trip.handover_options.map((h) => t(`handover_${h}` as never)).join(", ")],
        ]} />
        {trip.note ? <p className="max-w-(--measure)">{trip.note}</p> : null}
        {mine && allowance ? <AllowanceMeter meter={allowance.meter} sourceUrl={allowance.sourceUrl} /> : null}
        {mine && trip.status === "open" ? <CancelPostButton kind="trip" id={trip.id} label={t("cancelTrip")} /> : null}
      </Case>

      <aside className="flex flex-col gap-10">
        {mine ? (
          <section aria-labelledby="m-h">
            <h2 id="m-h" className="head mb-4">{t("matchesTitle")}</h2>
            {matches.length === 0 ? <EmptyState art={<Thing name="parcel" asked />} action={<Link href="/explore?tab=requests" className="word">{tn("explore")}</Link>}>{t("noMatches")}</EmptyState> : null}
            <div className="list">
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
            </div>
          </section>
        ) : (
          <div className="list">
            {myRequestMatches.filter((m) => !sp.request || m.request.id === sp.request).map((m) => (
              <section key={m.matchId}>
                <div className="item"><Thing name={thingFor(m.request.title, m.request.category_slug)} /><p className="name">{m.request.title}</p><span className="pay">{formatInr(m.request.reward_paise)}</span></div>
                <div className="item-more flex flex-col items-start gap-3 pt-2">
                  <MatchReasons reasons={m.reasons} />
                  <OfferForm tripId={trip.id} requestId={m.request.id} defaultRupees={Math.round(m.request.reward_paise / 100)} cta={t("invite")} />
                </div>
              </section>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
