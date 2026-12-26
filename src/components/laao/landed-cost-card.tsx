import { useTranslations } from "next-intl";
import { formatInr } from "@/lib/money";
import type { LandedCost } from "@/server/pricing/landedCost";

/** The sum that sells the idea: everything you pay against the price in India. Says so plainly when it isn't cheaper. */
export function LandedCostCard({ cost, forOther = false }: { cost: LandedCost; forOther?: boolean }) {
  const t = useTranslations("request");
  const tc = useTranslations("common");
  const line = (label: string, value: string, cls = "") => (
    <div className={`flex items-baseline justify-between gap-4 py-1.5 ${cls}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
  return (
    <section aria-live="polite" className="overflow-hidden rounded-xl bg-surface ring-1 ring-line">
      <div className="px-4 pb-3 pt-4">
        <h2 className="mb-2 text-lg">{forOther ? t("landedTitleOther") : t("landedTitle")}</h2>
        <dl className="text-sm">
          {line(t("itemPrice"), formatInr(cost.itemPaise))}
          {line(t("rewardLine"), formatInr(cost.rewardPaise))}
          {line(t("feeLine"), cost.feeWaived ? tc("free") : formatInr(cost.feePaise))}
          {cost.dutyPaise > 0 ? line(t("dutyLine"), formatInr(cost.dutyPaise)) : null}
          {line(t("total"), formatInr(cost.totalPaise), "mt-1 border-t border-line pt-2.5 text-base font-extrabold")}
          {cost.indiaPricePaise ? line(t("indiaLine"), formatInr(cost.indiaPricePaise), "text-muted") : null}
        </dl>
        {cost.dutyPaise > 0 ? <p className="mt-1 text-xs text-muted">{tc("notLegalAdvice")}</p> : null}
      </div>
      {cost.cheaper === true ? (
        <p className="bg-ok-soft px-4 py-3 text-lg font-extrabold text-ok">{t(forOther ? "theySave" : "youSave", { amount: formatInr(cost.savingPaise ?? 0), pct: cost.savingPct ?? 0 })}</p>
      ) : cost.cheaper === false ? (
        <p className="bg-warn-soft px-4 py-3 font-semibold text-warn">{t("notCheaper", { amount: formatInr(Math.abs(cost.savingPaise ?? 0)) })}</p>
      ) : (
        <p className="bg-surface-2 px-4 py-3 text-sm">{t("noIndiaPrice")}</p>
      )}
    </section>
  );
}
