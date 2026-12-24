import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { DealTimeline } from "@/components/laao/deal-timeline";
import { RouteLine } from "@/components/laao/route-line";
import { buttonVariants } from "@/components/ui/button";
import { Alert, Badge, Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatDay, formatInstant } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { requireViewer } from "@/server/auth";
import { serviceClient, userClient } from "@/server/db/clients";
import { availableEvents, isUnlocked, MAX_COUNTERS } from "@/server/deals/machine";
import { bothRated, settleDeal, sideOf, snapshotOf } from "@/server/deals/service";
import { profilesById } from "@/server/queries";
import { getReference } from "@/server/reference";
import { DealActions } from "./deal-actions";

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

  const [t, tl, ref, offers, events, trip, req, contacts, receipts, myRating, theirRating, people, rated] = await Promise.all([
    getTranslations("deal"), getTranslations("timeline"), getReference(),
    db.from("offers").select("*").eq("deal_id", id).order("round"),
    db.from("deal_events").select("*").eq("deal_id", id).order("seq"),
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
  const { data: hc } = deal.status === "LANDED" ? await serviceClient().from("handover_codes").select("attempts, locked_until").eq("deal_id", id).maybeSingle() : { data: null };
  const stamps = {
    OFFERED: deal.created_at, ACCEPTED: deal.accepted_at, PURCHASED: deal.purchased_at, IN_TRANSIT: deal.in_transit_at,
    LANDED: deal.landed_at, DELIVERED: deal.delivered_at, COMPLETED: deal.completed_at,
  };
  const latest = (offers.data ?? []).at(-1);
  const unlocked = isUnlocked(deal.status);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Badge tone="accent" className="self-start" data-testid="deal-status">{t(`status_${deal.status}`)}</Badge>
        <h1 className="text-2xl">{req.data?.title ?? "—"}</h1>
        {trip.data ? <RouteLine from={trip.data.from_city} to={ref.cityById.get(trip.data.to_city_id)?.name ?? ""} /> : null}
        <p className="text-[15px]">
          {side === "traveller" ? t("requester") : t("traveller")}: <Link href={`/u/${other}`} className="font-extrabold underline">{otherName}</Link>
        </p>
      </header>

      <Card className="grid grid-cols-2 gap-2 text-[15px]">
        <p>{t("agreedReward")}<br /><strong className="text-lg text-accent">{formatInr(deal.agreed_reward_paise)}</strong></p>
        <p>{t("itemValue")}<br /><strong>{formatInr(deal.item_value_paise)}</strong></p>
        {deal.purchase_deadline && ["ACCEPTED"].includes(deal.status) ? <p className="col-span-2 font-extrabold text-warn">{t("purchaseDeadline", { date: formatDay(deal.purchase_deadline) })}</p> : null}
      </Card>
      <Alert tone="info"><strong>{t("payOnHandover")}.</strong> {t("payOnHandoverHint")}</Alert>

      <DealActions
        dealId={deal.id}
        side={side}
        status={deal.status}
        events={events_}
        latestReward={Math.round((latest?.reward_paise ?? deal.agreed_reward_paise) / 100)}
        countersLeft={MAX_COUNTERS - deal.counter_rounds}
        offerExpires={deal.offer_expires_at ? formatInstant(deal.offer_expires_at) : null}
        hasReceipt={(receipts.data ?? []).length > 0}
        rated={Boolean(myRating.data)}
        otherName={otherName}
        attemptsLeft={hc ? Math.max(0, 5 - hc.attempts) : 5}
        currency={req.data?.price_currency ?? "USD"}
      />

      <section aria-labelledby="c-h" className="flex flex-col gap-2">
        <h2 id="c-h" className="text-lg">{t("contacts")}</h2>
        {unlocked && contacts.data ? (
          <Card className="flex flex-col gap-1 text-[15px]" data-testid="contacts">
            {contacts.data.phone_e164 ? <p>{t("phone")}: <a className="underline" href={`tel:${contacts.data.phone_e164}`}>{contacts.data.phone_e164}</a></p> : null}
            {contacts.data.whatsapp_e164 ? <p>{t("whatsapp")}: <a className="underline" href={`https://wa.me/${contacts.data.whatsapp_e164.slice(1)}`}>{contacts.data.whatsapp_e164}</a></p> : null}
            {contacts.data.email ? <p>{t("email")}: <a className="underline" href={`mailto:${contacts.data.email}`}>{contacts.data.email}</a></p> : null}
            <Link href={`/deals/${deal.id}/chat`} className={buttonVariants({ size: "sm", className: "mt-2 self-start" })}>{t("openChat")}</Link>
          </Card>
        ) : (
          <p className="text-muted" data-testid="contacts-locked">{t("contactsLocked")}</p>
        )}
      </section>

      {theirRating.data ? <p className="text-[15px]">{t("theirRating", { stars: theirRating.data.stars })}</p> : null}

      <section aria-labelledby="tl-h" className="flex flex-col gap-3">
        <h2 id="tl-h" className="text-lg">{t("timeline")}</h2>
        <DealTimeline status={deal.status} stamps={stamps} />
        {["DECLINED", "CANCELLED", "EXPIRED", "DISPUTED", "REFUNDED"].includes(deal.status) ? (
          <p className="font-extrabold text-warn">{t(`status_${deal.status}`)}{deal.closed_at ? ` · ${formatInstant(deal.closed_at)}` : ""}</p>
        ) : null}
      </section>

      <section aria-labelledby="o-h" className="flex flex-col gap-2">
        <h2 id="o-h" className="text-lg">{t("offers")}</h2>
        <ol className="flex flex-col gap-2">
          {(offers.data ?? []).map((o) => (
            <li key={o.id} className="rounded-xl bg-surface-2 p-3 text-[15px]">
              <p><strong>{t("offerBy", { who: o.by_user_id === viewer.id ? t("you") : otherName, amount: formatInr(o.reward_paise) })}</strong> · <span className="text-muted">{formatInstant(o.created_at)}</span></p>
              {o.message ? <p className="text-muted">{o.message}</p> : null}
            </li>
          ))}
        </ol>
        <details className="text-sm text-muted">
          <summary className="min-h-11 cursor-pointer content-center">deal_events ({(events.data ?? []).length})</summary>
          <ol className="mt-1 list-decimal pl-5">
            {(events.data ?? []).map((e) => <li key={e.id}>{e.event} → {tl.has(e.to_status) ? tl(e.to_status as never) : e.to_status} · {formatInstant(e.created_at)}</li>)}
          </ol>
        </details>
      </section>
    </div>
  );
}
