import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { cityName } from "@/lib/route-map";
import { thingFor } from "@/lib/things";
import type { MatchReason } from "@/server/matching/score";
import { Suitcase, Thing } from "./thing";

export { EmptyState } from "./empty-state";

/** Why this pair matched, as one plain sentence: "Same route, lands 6 days before your deadline, ID verified". */
export async function MatchReasons({ reasons }: { reasons: MatchReason[] }) {
  const t = await getTranslations("reasons");
  const parts = reasons.map((r) => (t.has(r.key as never) ? t(r.key as never, (r.params ?? {}) as never) : null)).filter(Boolean);
  return <p className="text-sm text-quiet">{parts.join(", ")}</p>;
}

export function SampleBadge({ show, label }: { show: boolean; label: string }) {
  return show ? <Badge tone="sample">{label}</Badge> : null;
}

export interface TripCardData {
  id: string; fromCountryName: string; fromCity: string; toCityName: string; arrivalDate: string; spareWeightKg: number;
  maxItemValuePaise: number; travellerName: string; trustScore: number; isSample: boolean;
}

/** Somebody's trip: their suitcase (taller with more room), where it's going and when, and the kilos going spare. */
export async function TripCard({ trip, extra }: { trip: TripCardData; extra?: ReactNode }) {
  const [t, tm, tc] = await Promise.all([getTranslations("row"), getTranslations("match"), getTranslations("common")]);
  return (
    <div>
      <Link href={`/trips/${trip.id}`} className="item">
        <Suitcase id={trip.id} kg={trip.spareWeightKg} />
        <span className="min-w-0">
          <span className="name block">{t("fromTo", { from: cityName(trip.fromCity), to: trip.toCityName })}</span>
          <span className="block text-quiet">{trip.travellerName}, {tm("lands", { date: formatDay(trip.arrivalDate) })}</span>
          <span className="block text-sm text-quiet">{t("trust", { score: trip.trustScore })}, {t("upTo", { amount: formatInr(trip.maxItemValuePaise) })}</span>
          <SampleBadge show={trip.isSample} label={tc("sample")} />
        </span>
        <span className="pay self-start pt-3 lg:self-center lg:pt-0">{t("spareKg", { kg: trip.spareWeightKg })}</span>
      </Link>
      {extra ? <div className="item-more flex flex-col items-start gap-3 pt-2">{extra}</div> : null}
    </div>
  );
}

export interface RequestCardData {
  id: string; title: string; categorySlug: string; pickupCityName: string | null; fromCountryName: string | null; deliverCityName: string; neededBy: string | null;
  rewardPaise: number; priceInrPaise: number; requesterName: string; isSample: boolean; status?: string;
}

/** Something somebody wants: the thing itself, where it's going, and what it pays. */
export async function RequestCard({ request, extra, href }: { request: RequestCardData; extra?: ReactNode; href?: string }) {
  const [t, tc] = await Promise.all([getTranslations("row"), getTranslations("common")]);
  return (
    <div>
      <Link href={href ?? `/requests/${request.id}`} className="item">
        <Thing name={thingFor(request.title, request.categorySlug)} />
        <span className="min-w-0">
          <span className="name block">{request.title}</span>
          <span className="block text-quiet">{request.pickupCityName ? t("pickupFromTo", { from: request.pickupCityName, to: request.deliverCityName }) : t("fromTo", { from: request.fromCountryName ?? tc("anyCountry"), to: request.deliverCityName })}{request.neededBy ? `, ${t("by", { date: formatDay(request.neededBy) })}` : ""}</span>
          <SampleBadge show={request.isSample} label={tc("sample")} />
        </span>
        <span className="self-start pt-3 text-right lg:self-center lg:pt-0"><span className="pay block">{formatInr(request.rewardPaise)}</span><span className="text-sm text-quiet">{t("reward")}</span></span>
      </Link>
      {extra ? <div className="item-more flex flex-col items-start gap-3 pt-2">{extra}</div> : null}
    </div>
  );
}
