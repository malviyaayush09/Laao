import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatInr } from "@/lib/money";
import { TERMINAL_STATUSES } from "@/server/deals/machine";
import type { DealSummary } from "@/server/queries";
import { ChevronRightIcon } from "./icons";
import { describeNextStep } from "./next-step";

/** A deal in a list, led by what has to happen next. Deals waiting on the viewer are raised; the rest stay flat. */
export async function DealRow({ deal, viewerId }: { deal: DealSummary; viewerId: string }) {
  const [t, tm] = await Promise.all([getTranslations("deal"), getTranslations("match")]);
  const side = deal.traveller_id === viewerId ? "traveller" : "requester";
  const next = await describeNextStep(deal, side, deal.otherName, deal.iRated, deal.pickup);
  const closed = TERMINAL_STATUSES.includes(deal.status);
  return (
    <Link href={`/deals/${deal.id}`} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 ${next.yours ? "rounded-xl bg-surface p-4 ring-1 ring-line" : "border-b border-line py-4"}`}>
      <span className="min-w-0">
        {closed ? null : <span className={`mb-1 block leading-snug ${next.yours ? "text-lg font-extrabold tracking-tight" : "font-semibold"}`}>{next.text}</span>}
        <span className={`block truncate ${closed ? "font-semibold" : "text-sm text-muted"}`}>{deal.title}</span>
        <span className="mt-1.5 flex items-center gap-3 text-sm">
          <Badge tone={deal.status === "COMPLETED" ? "ok" : "neutral"}>{deal.kind === "pickup" && deal.status === "PURCHASED" ? t("status_COLLECTED") : t(`status_${deal.status}`)}</Badge>
          {deal.status === "OFFERED" ? null : <span className="tabular-nums">{tm("reward", { amount: formatInr(deal.agreed_reward_paise) })}</span>}
        </span>
      </span>
      <ChevronRightIcon className="text-muted" />
    </Link>
  );
}
