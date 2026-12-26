import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { DealTimeline } from "@/components/laao/deal-timeline";
import { Facts } from "@/components/laao/facts";
import { LockIcon, MailIcon, MessageIcon, PhoneCallIcon } from "@/components/laao/icons";
import { describeNextStep } from "@/components/laao/next-step";
import { RouteStrip } from "@/components/laao/route-strip";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatInstant } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { availableEvents, isTerminal, isUnlocked, MAX_COUNTERS } from "@/server/deals/machine";
import { bothRated, settleDeal, sideOf, snapshotOf } from "@/server/deals/service";
import { profilesById } from "@/server/queries";
import { getReference, metroOf } from "@/server/reference";
import { DealActions, ReceiptButton } from "./deal-actions";

export default async function DealPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const viewer = await requireViewer();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await userClient();
  const { data: raw } = await db.from("deals").select("*").eq("id", id).maybeSingle(); // RLS: parties only
  if (!raw) notFound();
  const deal = await settleDeal(raw);
  const side = sideOf(deal, viewer.id);
  if (!side) notFound();
  const other = side === "traveller" ? deal.requester_id : deal.traveller_id;

  const [t, ref, offers, trip, req, contacts, receipts, myRating, theirRating, people, rated] = await Promise.all([
    getTranslations("deal"), getReference(),
    db.from("offers").select("*").eq("deal_id", id).order("round"),
    deal.trip_id ? db.from("trips").select("*").eq("id", deal.trip_id).maybeSingle() : Promise.resolve({ data: null }),
    deal.request_id ? db.from("requests").select("*").eq("id", deal.request_id).maybeSingle() : Promise.resolve({ data: null }),
    other ? db.from("profile_contacts").select("phone_e164, whatsapp_e164, email").eq("user_id", other).maybeSingle() : Promise.resolve({ data: null }),
    db.from("receipts").select("id, created_at").eq("deal_id", id),
    db.from("ratings").select("stars").eq("deal_id", id).eq("rater_id", viewer.id).maybeSingle(),
    db.from("ratings").select("stars, tags, comment").eq("deal_id", id).eq("ratee_id", viewer.id).maybeSingle(),
    profilesById([deal.traveller_id, deal.requester_id]),
    bothRated(deal.id),
  ]);
  const now = new Date();
  const events_ = availableEvents(snapshotOf(deal, rated), side, now);
  const otherName = (other && people.get(other)?.display_name) || "—";
  const stamps = {
    OFFERED: deal.created_at, ACCEPTED: deal.accepted_at, PURCHASED: deal.purchased_at, IN_TRANSIT: deal.in_transit_at,
    LANDED: deal.landed_at, DELIVERED: deal.delivered_at, COMPLETED: deal.completed_at,
  };
  const latest = (offers.data ?? []).at(-1);
  const unlocked = isUnlocked(deal.status);

  const next = await describeNextStep(deal, side, otherName, Boolean(myRating.data));
  const closed = isTerminal(deal.status);
  const total = formatInr(deal.item_value_paise + deal.agreed_reward_paise + (side === "requester" ? deal.fee_paise : 0));
  // Where the plane sits on the strip: at the origin until take-off, halfway in the air, in India once landed.
  const progress = deal.status === "IN_TRANSIT" ? 0.5 : deal.landed_at ? 1 : 0;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-5">
        {trip.data ? (
          <RouteStrip fromCountry={trip.data.from_country} fromCity={trip.data.from_city} metroId={metroOf(trip.data.to_city_id, ref.cityById)}
            toName={ref.cityById.get(trip.data.to_city_id)?.name ?? ""} progress={progress} />
        ) : null}
        <header>
          <h1 className="text-xl">{req.data?.title ?? "—"}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
            <Badge tone={deal.status === "COMPLETED" ? "ok" : ["DECLINED", "CANCELLED", "EXPIRED", "DISPUTED", "REFUNDED"].includes(deal.status) ? "warn" : "accent"} data-testid="deal-status">{t(`status_${deal.status}`)}</Badge>
            <span>{side === "traveller" ? t("requester") : t("traveller")}: <Link href={`/u/${other}`} className="-my-2.5 inline-flex min-h-11 items-center font-semibold underline decoration-control underline-offset-4">{otherName}</Link></span>
          </p>
        </header>
      </div>

      {closed ? null : (
        <section className="flex flex-col gap-4 rounded-xl bg-surface p-4 ring-1 ring-line sm:p-5">
          {deal.status === "OFFERED" ? null : <h2 className="text-lg">{next.text}</h2>}
          <DealActions
            dealId={deal.id}
            side={side}
            status={deal.status}
            events={events_}
            latestReward={Math.round((latest?.reward_paise ?? deal.agreed_reward_paise) / 100)}
            countersLeft={MAX_COUNTERS - deal.counter_rounds}
            offerExpires={deal.offer_expires_at ? formatInstant(deal.offer_expires_at) : null}
            rated={Boolean(myRating.data)}
            currency={req.data?.price_currency ?? "USD"}
          />
        </section>
      )}

      <section className="flex flex-col gap-4">
        <Facts items={[
          [t("agreedReward"), formatInr(deal.agreed_reward_paise)],
          [t("itemValue"), formatInr(deal.item_value_paise)],
          theirRating.data ? [t("stars"), t("theirRating", { stars: theirRating.data.stars })] : null,
        ]} />
        <p className="text-sm"><strong className="font-semibold">{side === "requester" ? t("youPay", { amount: total }) : t("youGet", { amount: total })}</strong> ({t("and")}). <span className="text-muted">{side === "requester" ? t("payOnHandoverHint") : t("payOnHandoverHintTraveller")}</span></p>
        {(receipts.data ?? []).length ? <ReceiptButton dealId={deal.id} /> : null}
      </section>

      <section aria-labelledby="c-h" className="flex flex-col gap-3">
        <h2 id="c-h" className="text-lg">{t("contacts")}</h2>
        {unlocked && contacts.data ? (
          <div className="flex flex-col items-start gap-1 text-sm" data-testid="contacts">
            <Link href={`/deals/${deal.id}/chat`} className={buttonVariants({ variant: "ink", className: "mb-2" })}><MessageIcon width={20} height={20} />{t("openChat")}</Link>
            {contacts.data.phone_e164 ? <a className="flex min-h-11 items-center gap-2.5 underline decoration-control underline-offset-4" href={`tel:${contacts.data.phone_e164}`}><PhoneCallIcon width={18} height={18} />{contacts.data.phone_e164}</a> : null}
            {contacts.data.whatsapp_e164 ? <a className="flex min-h-11 items-center gap-2.5 underline decoration-control underline-offset-4" href={`https://wa.me/${contacts.data.whatsapp_e164.slice(1)}`}><MessageIcon width={18} height={18} />{t("whatsapp")} {contacts.data.whatsapp_e164}</a> : null}
            {contacts.data.email ? <a className="flex min-h-11 items-center gap-2.5 break-all underline decoration-control underline-offset-4" href={`mailto:${contacts.data.email}`}><MailIcon width={18} height={18} className="shrink-0" />{contacts.data.email}</a> : null}
          </div>
        ) : (
          <p className="flex items-start gap-2.5 text-sm text-muted" data-testid="contacts-locked"><LockIcon width={18} height={18} className="mt-0.5 shrink-0" />{t("contactsLocked")}</p>
        )}
      </section>

      <section aria-labelledby="tl-h" className="flex flex-col gap-4">
        <h2 id="tl-h" className="text-lg">{t("timeline")}</h2>
        <DealTimeline status={deal.status} stamps={stamps} />
        {["DECLINED", "CANCELLED", "EXPIRED", "DISPUTED", "REFUNDED"].includes(deal.status) ? (
          <p className="flex justify-between gap-4 font-semibold text-warn"><span>{t(`status_${deal.status}`)}</span>{deal.closed_at ? <time className="text-sm font-normal">{formatInstant(deal.closed_at)}</time> : null}</p>
        ) : null}
      </section>

      <section aria-labelledby="o-h">
        <h2 id="o-h" className="text-lg">{t("offers")}</h2>
        <ol>
          {(offers.data ?? []).map((o) => (
            <li key={o.id} className="border-b border-line py-3 text-sm">
              <p className="flex justify-between gap-4">
                <span className="font-semibold">{t("offerBy", { who: o.by_user_id === viewer.id ? t("you") : otherName, amount: formatInr(o.reward_paise) })}</span>
                <time className="shrink-0 tabular-nums text-muted">{formatInstant(o.created_at)}</time>
              </p>
              {o.message ? <p className="mt-1 text-muted">{o.message}</p> : null}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
