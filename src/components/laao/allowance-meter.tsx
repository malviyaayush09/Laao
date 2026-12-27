import { useTranslations } from "next-intl";
import { formatInr } from "@/lib/money";
import type { AllowanceMeter as Meter } from "@/server/customs/allowance";

/** A strap that tightens as the traveller agrees to carry more. */
export function AllowanceMeter({ meter, sourceUrl }: { meter: Meter; sourceUrl: string | null }) {
  const t = useTranslations("allowance");
  const tc = useTranslations("common");
  const pct = Math.min(100, Math.max(0, meter.pctUsed));
  const over = meter.leftPaise < 0;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 className="font-semibold">{t("title")}</h2>
        <p className={`pay ${over ? "text-alarm" : ""}`}>{over ? t("over", { amount: formatInr(-meter.leftPaise) }) : t("left", { amount: formatInr(meter.leftPaise) })}</p>
      </div>
      <div className="belt" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t("title")}>
        <span className={over ? "belt-over" : undefined} style={{ width: `clamp(1.5rem, ${pct}%, calc(100% - 0.75rem))` }} />
      </div>
      <p>{t("used", { used: formatInr(meter.usedPaise), total: formatInr(meter.allowancePaise) })}. {meter.laptopSlotUsed ? t("laptop") : t("laptopFree")}.</p>
      <p className="text-sm text-quiet">
        {t("warning")} {tc("notLegalAdvice")} {tc("needsVerification")}.
      </p>
      {sourceUrl ? <a href={sourceUrl} className="word self-start text-sm" target="_blank" rel="noreferrer">{tc("source")}</a> : null}
    </section>
  );
}
