import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { DealTimeline } from "@/components/laao/deal-timeline";
import { ItemList } from "@/components/laao/item-list";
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
import { serviceClient, userClient } from "@/server/db/clients";
import { availableEvents, isTerminal, isUnlocked, MAX_COUNTERS } from "@/server/deals/machine";
import { bothRated, settleDeal, sideOf, snapshotOf } from "@/server/deals/service";
import { pickupState, profilesById } from "@/server/queries";
import { getReference, metroOf } from "@/server/reference";
import { PickupPanel } from "./pickup-panel";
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

  const [t, tp, ref, offers, pickup, trip, req, contacts, receipts, myRating, theirRating, people, rated] = await Promise.all([
    getTranslations("deal"), getTranslations("pickup"), getReference(),
    db.from("offers").select("*").eq("deal_id", id).order("round"),
    // RLS: only the two parties, only once accepted; the code's nonce isn't readable at all.
    deal.kind === "pickup" ? db.from("deal_pickups").select("giver_name, giver_phone_e164, address, photo_paths, return_requested_at").eq("deal_id", id).maybeSingle() : Promise.resolve({ data: null }),
    deal.trip_id ? db.from("trips").select("*").eq("id", deal.trip_id).maybeSingle() : Promise.resolve({ data: null }),
    deal.request_id ? db.from("requests").select("*").eq("id", deal.request_id).maybeSingle() : Promise.resolve({ data: null }),
    other ? db.from("profile_contacts").select("phone_e164, whatsapp_e164, email").eq("user_id", other).maybeSingle() : Promise.resolve({ data: null }),
    db.from("receipts").select("id, created_at").eq("deal_id", id),
    db.from("ratings").select("stars").eq("deal_id", id).eq("rater_id", viewer.id).maybeSingle(),
    db.from("ratings").select("stars, tags, comment").eq("deal_id", id).eq("ratee_id", viewer.id).maybeSingle(),
    profilesById([deal.traveller_id, deal.requester_id]),
    bothRated(deal.id),
  ]);
  // Read with the server's own access: a party keeps seeing the list even after leaving the circle.
  const items = deal.kind === "pickup" && deal.request_id
    ? ((await serviceClient().from("request_items").select("id, name, quantity, value_paise").eq("request_id", deal.request_id).order("position")).data ?? []).map((i) => ({ id: i.id, name: i.name, quantity: i.quantity, valuePaise: i.value_paise }))
    : [];
  // While collecting, the list sits next to the checks instead.
  const listInPanel = side === "traveller" && deal.status === "ACCEPTED" && Boolean(pickup.data?.address);
  const now = new Date();
  const isPickup = deal.kind === "pickup";
  const events_ = availableEvents(snapshotOf(deal, rated, Boolean(pickup.data?.return_requested_at)), side, now);
  const photos = pickup.data?.photo_paths.length
    ? ((await serviceClient().storage.from("pickup-photos").createSignedUrls(pickup.data.photo_paths, 600)).data ?? []).flatMap((x) => (x.signedUrl ? [x.signedUrl] : []))
    : [];
  const otherName = (other && people.get(other)?.display_name) || "—";
  const stamps = {
    OFFERED: deal.created_at, ACCEPTED: deal.accepted_at, PURCHASED: deal.purchased_at, IN_TRANSIT: deal.in_transit_at,
    LANDED: deal.landed_at, DELIVERED: deal.delivered_at, COMPLETED: deal.completed_at,
  };
  const latest = (offers.data ?? []).at(-1);
  const unlocked = isUnlocked(deal.status);

  const next = await describeNextStep(deal, side, otherName, Boolean(myRating.data), pickupState(pickup.data));
  const closed = isTerminal(deal.status);
  const total = formatInr((isPickup ? 0 : deal.item_value_paise) + deal.agreed_reward_paise + (side === "requester" ? deal.fee_paise : 0));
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
            <Badge tone={deal.status === "COMPLETED" ? "ok" : ["DECLINED", "CANCELLED", "EXPIRED", "DISPUTED", "REFUNDED"].includes(deal.status) ? "warn" : "accent"} data-testid="deal-status">{isPickup && deal.status === "PURCHASED" ? t("status_COLLECTED") : t(`status_${deal.status}`)}</Badge>
            <span>{side === "traveller" ? t("requester") : t("traveller")}: <Link href={`/u/${other}`} className="-my-2.5 inline-flex min-h-11 items-center font-semibold underline decoration-control underline-offset-4">{otherName}</Link></span>
          </p>
        </header>
      </div>

      {closed ? null : (
        <section className="flex flex-col gap-4 rounded-xl bg-surface p-4 ring-1 ring-line sm:p-5">
          {deal.status === "OFFERED" ? null : <h2 className="text-lg">{next.text}</h2>}
          {isPickup ? (
            <PickupPanel dealId={deal.id} side={side} status={deal.status} otherName={otherName}
              pickup={{ giverName: pickup.data?.giver_name ?? null, giverPhone: pickup.data?.giver_phone_e164 ?? null, address: pickup.data?.address ?? null, photos: pickup.data?.photo_paths.length ?? 0, returnRequested: Boolean(pickup.data?.return_requested_at), items }} />
          ) : null}
          <DealActions
            dealId={deal.id}
            side={side}
            status={deal.status}
            events={pickup.data?.return_requested_at ? events_.filter((e) => e !== "depart" && e !== "confirm_return") : events_}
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
          [isPickup ? tp("declared") : t("itemValue"), formatInr(deal.item_value_paise)],
          theirRating.data ? [t("stars"), t("theirRating", { stars: theirRating.data.stars })] : null,
        ]} />
        <p className="text-sm"><strong className="font-semibold">{side === "requester" ? t("youPay", { amount: total }) : t("youGet", { amount: total })}</strong> ({isPickup ? tp("rewardOnly") : t("and")}). <span className="text-muted">{side === "requester" ? t("payOnHandoverHint") : t("payOnHandoverHintTraveller")}</span></p>
        {(receipts.data ?? []).length ? <ReceiptButton dealId={deal.id} /> : null}
      </section>

      {items.length && !listInPanel ? (
        <section aria-labelledby="in-h">
          <h2 id="in-h" className="text-lg">{tp("insideTitle")}</h2>
          <ItemList items={items} totalLabel={tp("declared")} />
        </section>
      ) : null}

      {photos.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="ph-h">
          <h2 id="ph-h" className="text-lg">{tp("photosAt")}</h2>
          <ul className="grid grid-cols-3 gap-2">
            {photos.map((src, i) => (
              <li key={src}><a href={src} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                <img src={src} alt={tp("photoAlt", { n: i + 1 })} className="aspect-square w-full rounded-lg object-cover" loading="lazy" />
              </a></li>
            ))}
          </ul>
        </section>
      ) : null}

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
        <DealTimeline status={deal.status} stamps={stamps} pickup={isPickup} />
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
