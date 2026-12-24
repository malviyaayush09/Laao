import { useTranslations } from "next-intl";
import { formatInr } from "@/lib/money";
import type { LandedCost } from "@/server/pricing/landedCost";

/** The shopper "wow": item + reward + fee + duty vs India price. Plain about it when it isn't cheaper. */
export function LandedCostCard({ cost }: { cost: LandedCost }) {
  const t = useTranslations("request");
  const tc = useTranslations("common");
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between gap-4 py-1 ${strong ? "border-t-2 border-line pt-2 font-extrabold" : ""}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
  return (
    <section aria-live="polite" className="rounded-[var(--radius-card)] border-2 border-fg/80 bg-surface p-4">
      <h2 className="mb-2 text-lg">{t("landedTitle")}</h2>
      <dl className="text-[15px]">
        {row(t("itemPrice"), formatInr(cost.itemPaise))}
        {row(t("rewardLine"), formatInr(cost.rewardPaise))}
        {row(t("feeLine"), cost.feeWaived ? tc("free") : formatInr(cost.feePaise))}
        {cost.dutyPaise > 0 ? row(t("dutyLine"), formatInr(cost.dutyPaise)) : null}
        {row(t("total"), formatInr(cost.totalPaise), true)}
        {cost.indiaPricePaise ? row(t("indiaLine"), formatInr(cost.indiaPricePaise)) : null}
      </dl>
      {cost.cheaper === true ? (
        <p className="mt-3 rounded-xl bg-ok-soft p-3 text-lg font-extrabold">{t("youSave", { amount: formatInr(cost.savingPaise ?? 0), pct: cost.savingPct ?? 0 })}</p>
      ) : cost.cheaper === false ? (
        <p className="mt-3 rounded-xl bg-warn-soft p-3 font-extrabold">{t("notCheaper", { amount: formatInr(Math.abs(cost.savingPaise ?? 0)) })}</p>
      ) : (
        <p className="mt-3 text-sm text-muted">{t("noIndiaPrice")}</p>
      )}
      {cost.dutyPaise > 0 ? <p className="mt-2 text-xs text-muted">{tc("notLegalAdvice")}</p> : null}
    </section>
  );
}
