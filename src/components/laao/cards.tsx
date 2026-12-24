import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Badge, Card } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import type { MatchReason } from "@/server/matching/score";
import { RouteLine } from "./route-line";

export async function MatchReasons({ reasons }: { reasons: MatchReason[] }) {
  const t = await getTranslations("reasons");
  const parts = reasons.map((r) => {
    try {
      return t(r.key as never, (r.params ?? {}) as never);
    } catch {
      return null;
    }
  }).filter(Boolean);
  return <p className="text-sm text-muted">{parts.join(" · ")}</p>;
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-[var(--radius-card)] border-2 border-dashed border-line p-5">
      <p className="text-[15px]">{children}</p>
      {action}
    </div>
  );
}

export function SampleBadge({ show, label }: { show: boolean; label: string }) {
  return show ? <Badge tone="sample">{label}</Badge> : null;
}

export interface TripCardData {
  id: string;
  fromCountryName: string;
  fromCity: string;
  toCityName: string;
  arrivalDate: string;
  spareWeightKg: number;
  maxItemValuePaise: number;
  travellerName: string;
  trustScore: number;
  isSample: boolean;
}

export async function TripCard({ trip, extra }: { trip: TripCardData; extra?: ReactNode }) {
  const t = await getTranslations("trip");
  const tc = await getTranslations("common");
  return (
    <Card className="flex flex-col gap-2">
      <Link href={`/trips/${trip.id}`} className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wide text-muted">{t("lands", { date: formatDay(trip.arrivalDate) })}</span>
          <SampleBadge show={trip.isSample} label={tc("sample")} />
        </div>
        <RouteLine from={trip.fromCity} to={trip.toCityName} label={`${trip.fromCity}, ${trip.fromCountryName} → ${trip.toCityName}`} />
        <p className="text-[15px]">
          <strong>{t("spare", { kg: trip.spareWeightKg })}</strong> · {t("maxItem", { amount: formatInr(trip.maxItemValuePaise) })}
        </p>
        <p className="text-sm text-muted">{trip.travellerName} · {trip.trustScore}/100</p>
      </Link>
      {extra}
    </Card>
  );
}

export interface RequestCardData {
  id: string;
  title: string;
  fromCountryName: string | null;
  deliverCityName: string;
  neededBy: string | null;
  rewardPaise: number;
  priceInrPaise: number;
  requesterName: string;
  isSample: boolean;
  status?: string;
}

export async function RequestCard({ request, extra }: { request: RequestCardData; extra?: ReactNode }) {
  const t = await getTranslations("request");
  const tc = await getTranslations("common");
  return (
    <Card className="flex flex-col gap-2">
      <Link href={`/requests/${request.id}`} className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg leading-tight">{request.title}</h3>
          <SampleBadge show={request.isSample} label={tc("sample")} />
        </div>
        <RouteLine from={request.fromCountryName ?? tc("anyCountry")} to={request.deliverCityName} />
        <p className="text-[15px]">
          <strong className="text-accent">{formatInr(request.rewardPaise)}</strong> · {formatInr(request.priceInrPaise)} ·{" "}
          {request.neededBy ? t("detailNeeded", { date: formatDay(request.neededBy) }) : t("noDeadline")}
        </p>
        <p className="text-sm text-muted">{request.requesterName}</p>
      </Link>
      {extra}
    </Card>
  );
}
