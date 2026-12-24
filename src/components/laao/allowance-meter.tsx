import { useTranslations } from "next-intl";
import { formatInr } from "@/lib/money";
import type { AllowanceMeter as Meter } from "@/server/customs/allowance";

export function AllowanceMeter({ meter, sourceUrl }: { meter: Meter; sourceUrl: string | null }) {
  const t = useTranslations("allowance");
  const tc = useTranslations("common");
  const pct = Math.min(100, Math.max(0, meter.pctUsed));
  const over = meter.leftPaise < 0;
  return (
    <section className="rounded-[var(--radius-card)] border-2 border-line bg-surface p-4">
      <h2 className="text-lg">{t("title")}</h2>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-surface-2" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t("title")}>
        <div className={`h-full ${over ? "bg-warn" : "bg-accent"}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-[15px]">{t("used", { used: formatInr(meter.usedPaise), total: formatInr(meter.allowancePaise) })}</p>
      <p className={`font-extrabold ${over ? "text-warn" : ""}`}>{over ? t("over", { amount: formatInr(-meter.leftPaise) }) : t("left", { amount: formatInr(meter.leftPaise) })}</p>
      <p className="mt-1 text-sm text-muted">{meter.laptopSlotUsed ? t("laptop") : t("laptopFree")}</p>
      <p className="mt-2 text-xs text-muted">
        {t("warning")} {tc("notLegalAdvice")}{" "}
        {sourceUrl ? <a href={sourceUrl} className="underline" target="_blank" rel="noreferrer">{tc("source")}</a> : null} · {tc("needsVerification")}
      </p>
    </section>
  );
}
