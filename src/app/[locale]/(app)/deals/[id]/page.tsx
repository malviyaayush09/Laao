import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { DealTimeline } from "@/components/laao/deal-timeline";
import { ItemList } from "@/components/laao/item-list";
import { Case } from "@/components/laao/case";
import { describeNextStep } from "@/components/laao/next-step";
import { Thing } from "@/components/laao/thing";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatInstant } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { cityName } from "@/lib/route-map";
import { thingFor } from "@/lib/things";
import { requireViewer } from "@/server/auth";
import { serviceClient, userClient } from "@/server/db/clients";
import { availableEvents, isTerminal, isUnlocked, MAX_COUNTERS } from "@/server/deals/machine";
import { problemsOf } from "@/server/deals/problem";
import { requestPhotos } from "@/server/requests/photos";
import { bothRated, settleDeal, sideOf, snapshotOf } from "@/server/deals/service";
import { pickupState, profilesById } from "@/server/queries";
import { getReference } from "@/server/reference";
import { PhotoStrip } from "@/components/laao/photo-strip";
import { PickupPanel } from "./pickup-panel";
import { ProblemForm } from "./problem-form";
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

  const [t, tp, tr, ref, offers, pickup, trip, req, contacts, receipts, myRating, theirRating, people, rated, tpr, problems, wanted] = await Promise.all([
    getTranslations("deal"), getTranslations("pickup"), getTranslations("row"), getReference(),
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
    bothRated(deal.id), getTranslations("problem"), problemsOf([deal.id]),
    deal.request_id ? requestPhotos(deal.request_id) : Promise.resolve([]),
  ]);
  const problem = problems.get(deal.id);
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
  const failed = ["DECLINED", "CANCELLED", "EXPIRED", "DISPUTED", "REFUNDED"].includes(deal.status);

  const panel = isPickup ? (
    <PickupPanel dealId={deal.id} side={side} status={deal.status} otherName={otherName}
      pickup={{ giverName: pickup.data?.giver_name ?? null, giverPhone: pickup.data?.giver_phone_e164 ?? null, address: pickup.data?.address ?? null, photos: pickup.data?.photo_paths.length ?? 0, returnRequested: Boolean(pickup.data?.return_requested_at), items }} />
  ) : null;
  // Once it is in the bag, flying comes first and giving it back second.
  const packedAlready = deal.status === "PURCHASED" && side === "traveller" && !pickup.data?.return_requested_at;
  return (
    <div className="duo">
      <Case inner="flex flex-col gap-7">
        <header className="show">
          <Thing name={thingFor(req.data?.title ?? "", req.data?.category_slug)} asked={deal.status === "OFFERED"} />
          <div className="min-w-0">
            <h1 className="title">{req.data?.title ?? "—"}</h1>
            {trip.data ? <p className="mt-3 text-lg font-semibold">{tr("fromTo", { from: cityName(trip.data.from_city), to: ref.cityById.get(trip.data.to_city_id)?.name ?? "" })}</p> : null}
            <p className="mt-1 flex flex-wrap items-center gap-x-3">
              <Badge tone={deal.status === "COMPLETED" ? "ok" : failed ? "warn" : "neutral"} data-testid="deal-status">{isPickup && deal.status === "PURCHASED" ? t("status_COLLECTED") : t(`status_${deal.status}`)}</Badge>
              <span>{side === "traveller" ? t("requester") : t("traveller")}: <Link href={`/u/${other}`} className="word">{otherName}</Link></span>
            </p>
          </div>
        </header>

        {closed || (deal.status === "DISPUTED" && problem) ? null : (
        <section className="ask-next mt-0 flex flex-col gap-4">
          {deal.status === "OFFERED" ? null : <h2 className="head">{next.text}</h2>}
          {packedAlready ? null : panel}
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
          {packedAlready ? panel : null}
        </section>
        )}

        {problem ? (
          <section aria-labelledby="pb-h" className="ask-next mt-0" data-testid="problem">
            <h2 id="pb-h" className="head">{tpr(`reason_${problem.reason}`)}</h2>
            <p className="mt-1 text-quiet">{problem.byUserId === viewer.id ? tpr("saidByYou") : tpr("saidBy", { name: otherName })}, <time>{formatInstant(problem.at)}</time></p>
            {problem.details ? <p className="mt-3 max-w-(--measure) whitespace-pre-line break-words">{problem.details}</p> : null}
            {problem.decision ? <p className="mt-4 max-w-(--measure) break-words"><b>{tpr("decision")}</b> {problem.decision}</p> : deal.status === "DISPUTED" ? <p className="mt-4 max-w-(--measure)">{tpr("nowWhat", { name: otherName })}</p> : null}
          </section>
        ) : null}
        {events_.includes("dispute") ? <ProblemForm dealId={deal.id} otherName={otherName} /> : null}

        <section aria-labelledby="tl-h" className="ask-next mt-0">
          <h2 id="tl-h" className="mb-5 font-bold">{t("timeline")}</h2>
          <DealTimeline status={deal.status} stamps={stamps} pickup={isPickup} />
          {failed ? <p className="mt-4 flex flex-wrap justify-between gap-x-4 font-bold text-alarm"><span>{t(`status_${deal.status}`)}</span>{deal.closed_at ? <time className="font-normal">{formatInstant(deal.closed_at)}</time> : null}</p> : null}
        </section>
      </Case>

      <aside className="flex flex-col gap-10">
        <section aria-labelledby="c-h">
          <h2 id="c-h" className="head mb-3">{t("contacts")}</h2>
          {unlocked && contacts.data ? (
            <div className="flex flex-col items-start" data-testid="contacts">
              <Link href={`/deals/${deal.id}/chat`} className={buttonVariants({ className: "mb-2" })}>{t("openChat")}</Link>
              {contacts.data.phone_e164 ? <a className="word" href={`tel:${contacts.data.phone_e164}`}>{contacts.data.phone_e164}</a> : null}
              {contacts.data.whatsapp_e164 ? <a className="word" href={`https://wa.me/${contacts.data.whatsapp_e164.slice(1)}`}>{t("whatsapp")} {contacts.data.whatsapp_e164}</a> : null}
              {contacts.data.email ? <a className="word break-all" href={`mailto:${contacts.data.email}`}>{contacts.data.email}</a> : null}
            </div>
          ) : <p className="text-quiet" data-testid="contacts-locked">{t("contactsLocked")}</p>}
        </section>

        <section className="paper receipt">
          <h2 className="head mb-3">{side === "requester" ? t("youPay", { amount: total }) : t("youGet", { amount: total })}</h2>
          <dl className="sum">
            <div><dt>{isPickup ? tp("declared") : t("itemValue")}</dt><dd>{formatInr(deal.item_value_paise)}</dd></div>
            <div><dt>{t("agreedReward")}</dt><dd>{formatInr(deal.agreed_reward_paise)}</dd></div>
          </dl>
          <p className="mt-2 text-sm text-quiet">{side === "requester" ? t("payOnHandoverHint") : t("payOnHandoverHintTraveller")}</p>
          {(receipts.data ?? []).length ? <ReceiptButton dealId={deal.id} /> : null}
        </section>

        <PhotoStrip requestId={deal.request_id ?? ""} photos={wanted} canEdit={false} />

        {theirRating.data ? <p className="name">{t("theirRating", { stars: theirRating.data.stars })}</p> : null}

        {items.length && !listInPanel ? (
          <section aria-labelledby="in-h" className="paper receipt">
            <h2 id="in-h" className="head mb-3">{tp("insideTitle")}</h2>
            <ItemList items={items} totalLabel={tp("declared")} />
          </section>
        ) : null}

        {photos.length ? (
          <section aria-labelledby="ph-h">
            <h2 id="ph-h" className="head mb-3">{tp("photosAt")}</h2>
            <ul className="grid grid-cols-3 gap-2">
              {photos.map((src, i) => (
                <li key={src}><a href={src} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                  <img src={src} alt={tp("photoAlt", { n: i + 1 })} className="aspect-square w-full rounded-photo object-cover" loading="lazy" />
                </a></li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="o-h">
          <h2 id="o-h" className="head mb-3">{t("offers")}</h2>
          <ol className="lines">
            {(offers.data ?? []).map((o) => (
              <li key={o.id} className="py-3">
                <p className="font-semibold">{t("offerBy", { who: o.by_user_id === viewer.id ? t("you") : otherName, amount: formatInr(o.reward_paise) })}</p>
                {o.message ? <p className="mt-1">{o.message}</p> : null}
                <time className="text-sm text-quiet">{formatInstant(o.created_at)}</time>
              </li>
            ))}
          </ol>
        </section>
      </aside>
    </div>
  );
}
