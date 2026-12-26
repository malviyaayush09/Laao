import { useTranslations } from "next-intl";
import { formatInr } from "@/lib/money";
import type { AllowanceMeter as Meter } from "@/server/customs/allowance";

export function AllowanceMeter({ meter, sourceUrl }: { meter: Meter; sourceUrl: string | null }) {
  const t = useTranslations("allowance");
  const tc = useTranslations("common");
  const pct = Math.min(100, Math.max(0, meter.pctUsed));
  const over = meter.leftPaise < 0;
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg">{t("title")}</h2>
        <p className={`font-extrabold tabular-nums ${over ? "text-warn" : ""}`}>{over ? t("over", { amount: formatInr(-meter.leftPaise) }) : t("left", { amount: formatInr(meter.leftPaise) })}</p>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-surface-2" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t("title")}>
        <div className={`h-full rounded-full ${over ? "bg-warn" : "bg-fg"}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-sm text-muted">{t("used", { used: formatInr(meter.usedPaise), total: formatInr(meter.allowancePaise) })}. {meter.laptopSlotUsed ? t("laptop") : t("laptopFree")}.</p>
      <p className="text-xs text-muted">
        {t("warning")} {tc("notLegalAdvice")} {tc("needsVerification")}.{" "}
        {sourceUrl ? <a href={sourceUrl} className="inline-flex min-h-6 items-center underline" target="_blank" rel="noreferrer">{tc("source")}</a> : null}
      </p>
    </section>
  );
}
