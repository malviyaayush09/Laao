import { getLocale, getTranslations } from "next-intl/server";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { Badge } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { cityName } from "@/lib/route-map";
import type { MatchReason } from "@/server/matching/score";
import { BabyIcon, BeautyIcon, BookIcon, FoodIcon, HeadphonesIcon, LaptopIcon, PackageIcon, PillIcon, ShirtIcon, ShoesIcon, SmartphoneIcon, ToyIcon, WatchIcon } from "./icons";

const CATEGORY_ICON: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  electronics: HeadphonesIcon, phone: SmartphoneIcon, laptop: LaptopIcon, watch: WatchIcon, cosmetics: BeautyIcon, clothing: ShirtIcon, shoes: ShoesIcon,
  toys: ToyIcon, books: BookIcon, supplements: PillIcon, baby: BabyIcon, food: FoodIcon,
};

/** Why this pair matched, as one plain sentence: "Same route, lands 6 days before your deadline, ID verified". */
export async function MatchReasons({ reasons }: { reasons: MatchReason[] }) {
  const t = await getTranslations("reasons");
  const parts = reasons.map((r) => (t.has(r.key as never) ? t(r.key as never, (r.params ?? {}) as never) : null)).filter(Boolean);
  return <p className="text-sm text-muted">{parts.join(", ")}</p>;
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 py-2">
      <p className="text-base text-muted">{children}</p>
      {action}
    </div>
  );
}

export function SampleBadge({ show, label }: { show: boolean; label: string }) {
  return show ? <Badge tone="sample">{label}</Badge> : null;
}

export interface TripCardData {
  id: string; fromCountryName: string; fromCity: string; toCityName: string; arrivalDate: string; spareWeightKg: number;
  maxItemValuePaise: number; travellerName: string; trustScore: number; isSample: boolean;
}

const row = "grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-start gap-x-3.5";

/** A trip as a timetable row: when it lands, where it runs, what it can carry. */
export async function TripCard({ trip, extra, underMonth = false }: { trip: TripCardData; extra?: ReactNode; underMonth?: boolean }) {
  const [t, tc, locale] = await Promise.all([getTranslations("row"), getTranslations("common"), getLocale()]);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(`${trip.arrivalDate}T00:00:00Z`));
  const [day, ...month] = formatDay(trip.arrivalDate).split(" ");
  return (
    <div className="flex flex-col gap-2.5 border-b border-line py-4">
      <Link href={`/trips/${trip.id}`} className={row}>
        <span className="flex flex-col leading-none">
          <span className="text-xl font-extrabold tabular-nums tracking-tight">{day}</span>
          <span className="mt-0.5 text-xs text-muted">{underMonth ? weekday : month.join(" ")}</span>
        </span>
        <span className="min-w-0">
          <span className="block font-semibold leading-snug">{t("fromTo", { from: cityName(trip.fromCity), to: trip.toCityName })}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span>{trip.travellerName}</span>
            <span>{t("trust", { score: trip.trustScore })}</span>
            <SampleBadge show={trip.isSample} label={tc("sample")} />
          </span>
        </span>
        <span className="text-right">
          <span className="block font-extrabold tabular-nums">{t("spareKg", { kg: trip.spareWeightKg })}</span>
          <span className="block text-xs text-muted">{t("upTo", { amount: formatInr(trip.maxItemValuePaise) })}</span>
        </span>
      </Link>
      {extra ? <div className="flex flex-col gap-2.5 pl-[4.125rem]">{extra}</div> : null}
    </div>
  );
}

export interface RequestCardData {
  id: string; title: string; categorySlug: string; pickupCityName: string | null; fromCountryName: string | null; deliverCityName: string; neededBy: string | null;
  rewardPaise: number; priceInrPaise: number; requesterName: string; isSample: boolean; status?: string;
}

/** A request as a row: what it is, where it goes, what it pays. */
export async function RequestCard({ request, extra, href }: { request: RequestCardData; extra?: ReactNode; href?: string }) {
  const [t, tc] = await Promise.all([getTranslations("row"), getTranslations("common")]);
  const Icon = CATEGORY_ICON[request.categorySlug] ?? PackageIcon;
  return (
    <div className="flex flex-col gap-2.5 border-b border-line py-4">
      <Link href={href ?? `/requests/${request.id}`} className={row}>
        <span className="flex size-13 items-center justify-center rounded-lg bg-surface-2"><Icon width={24} height={24} /></span>
        <span className="min-w-0">
          <span className="block font-semibold leading-snug">{request.title}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span>{request.pickupCityName ? t("pickupFromTo", { from: request.pickupCityName, to: request.deliverCityName }) : t("fromTo", { from: request.fromCountryName ?? tc("anyCountry"), to: request.deliverCityName })}{request.neededBy ? `, ${t("by", { date: formatDay(request.neededBy) })}` : ""}</span>
            <SampleBadge show={request.isSample} label={tc("sample")} />
          </span>
        </span>
        <span className="text-right">
          <span className="block font-extrabold tabular-nums">{formatInr(request.rewardPaise)}</span>
          <span className="block text-xs text-muted">{t("reward")}</span>
        </span>
      </Link>
      {extra ? <div className="flex flex-col gap-2.5 pl-[4.125rem]">{extra}</div> : null}
    </div>
  );
}
