import { useTranslations } from "next-intl";
import { formatInr } from "@/lib/money";
import type { LandedCost } from "@/server/pricing/landedCost";

/** The till receipt: everything you pay, then what that saves against the price in India. Says so plainly when it saves nothing. */
export function LandedCostCard({ cost, forOther = false }: { cost: LandedCost; forOther?: boolean }) {
  const t = useTranslations("request");
  const tc = useTranslations("common");
  const line = (label: string, value: string, cls = "") => <div className={cls}><dt>{label}</dt><dd>{value}</dd></div>;
  const saving = formatInr(Math.abs(cost.savingPaise ?? 0));
  return (
    <section aria-live="polite" className="paper receipt">
      <h2 className="head mb-3">{forOther ? t("landedTitleOther") : t("landedTitle")}</h2>
      <dl className="sum">
        {line(t("itemPrice"), formatInr(cost.itemPaise))}
        {line(t("rewardLine"), formatInr(cost.rewardPaise))}
        {line(t("feeLine"), cost.feeWaived ? tc("free") : formatInr(cost.feePaise))}
        {cost.dutyPaise > 0 ? line(t("dutyLine"), formatInr(cost.dutyPaise)) : null}
        {line(t("total"), formatInr(cost.totalPaise), "sum-total")}
        {cost.indiaPricePaise ? line(t("indiaLine"), formatInr(cost.indiaPricePaise), "text-quiet") : null}
      </dl>
      {cost.dutyPaise > 0 ? <p className="text-sm text-quiet">{tc("notLegalAdvice")}</p> : null}
      <p className={cost.cheaper === true ? "head mt-4 text-done" : "mt-4 font-semibold"}>
        {cost.cheaper === true ? t(forOther ? "theySave" : "youSave", { amount: saving, pct: cost.savingPct ?? 0 }) : cost.cheaper === false ? t("notCheaper", { amount: saving }) : t("noIndiaPrice")}
      </p>
    </section>
  );
}
