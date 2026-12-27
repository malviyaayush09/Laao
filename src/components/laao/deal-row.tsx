import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { formatInr } from "@/lib/money";
import { thingFor } from "@/lib/things";
import { cn } from "@/lib/utils";
import { byUrgency } from "@/server/deals/nextStep";
import type { DealSummary } from "@/server/queries";
import { describeNextStep } from "./next-step";
import { Thing } from "./thing";

const statusKey = (deal: DealSummary) => (deal.kind === "pickup" && deal.status === "PURCHASED" ? "status_COLLECTED" : `status_${deal.status}` as const);

/** Each deal with its next step, most urgent first and the ones waiting on somebody else last. */
export const steps = (deals: DealSummary[], viewerId: string) => Promise.all(deals.map(async (deal) => ({
  deal, next: await describeNextStep(deal, deal.traveller_id === viewerId ? "traveller" : "requester", deal.otherName, deal.iRated, deal.pickup),
}))).then((all) => all.sort((a, b) => byUrgency({ yours: a.next.yours, status: a.deal.status }, { yours: b.next.yours, status: b.deal.status })));

/** Open deals lying in the bag. A yellow tag is yours to do; a white one waits on somebody else; a dashed outline isn't agreed yet. */
export async function Packing({ deals, viewerId }: { deals: DealSummary[]; viewerId: string }) {
  return (
    <div className="packing">
      {(await steps(deals, viewerId)).map(({ deal, next }) => {
        const asked = deal.status === "OFFERED";
        return (
          <Link key={deal.id} href={`/deals/${deal.id}`} className={cn("packed", asked && "is-asked")}>
            <Thing name={thingFor(deal.title)} asked={asked} />
            <span className={cn("tag label", !next.yours && "tag-slip")}><strong>{next.text}</strong><span>{deal.title}</span><b>{formatInr(deal.agreed_reward_paise)}</b></span>
          </Link>
        );
      })}
    </div>
  );
}

/** Open deals as rows, for things travelling in somebody else's bag. */
export async function DealRows({ deals, viewerId }: { deals: DealSummary[]; viewerId: string }) {
  return (await steps(deals, viewerId)).map(({ deal, next }) => (
    <Link key={deal.id} href={`/deals/${deal.id}`} className="item">
      <Thing name={thingFor(deal.title)} asked={deal.status === "OFFERED"} />
      <span className="min-w-0"><span className="name block">{next.text}</span><span className="block text-quiet">{deal.title}</span></span>
      <span className="pay self-start pt-3 lg:self-center lg:pt-0">{formatInr(deal.agreed_reward_paise)}</span>
    </Link>
  ));
}

/** A finished deal: unpacked, so just a line. */
export async function DealRow({ deal }: { deal: DealSummary }) {
  const t = await getTranslations("deal");
  return (
    <Link href={`/deals/${deal.id}`} className="item">
      <Thing name={thingFor(deal.title)} />
      <span className="min-w-0"><span className="name block">{deal.title}</span><span className="block text-quiet">{deal.otherName}</span></span>
      <span className="text-right"><span className="pay block">{formatInr(deal.agreed_reward_paise)}</span><Badge tone={deal.status === "COMPLETED" ? "ok" : "sample"}>{t(statusKey(deal))}</Badge></span>
    </Link>
  );
}
