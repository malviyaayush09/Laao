import { getTranslations } from "next-intl/server";
import { formatDay } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import type { Tables } from "@/server/db/types";
import type { DealKind, Side } from "@/server/deals/machine";
import { nextStep } from "@/server/deals/nextStep";

/** One sentence: what the viewer should do now, or what they are waiting for. */
export async function describeNextStep(deal: Tables<"deals">, side: Side, name: string, iRated: boolean, pickup: { hasAddress: boolean; returnRequested: boolean }): Promise<{ text: string; yours: boolean }> {
  const t = await getTranslations("next");
  const step = nextStep({ status: deal.status, side, latestOfferBy: deal.latest_offer_by, iRated, kind: deal.kind as DealKind, ...pickup });
  return {
    text: t(step.key, { name, amount: formatInr(deal.agreed_reward_paise), date: deal.purchase_deadline ? formatDay(deal.purchase_deadline) : "" }),
    yours: step.yours,
  };
}
