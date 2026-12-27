import { useTranslations } from "next-intl";
import { formatInstant } from "@/lib/dates";
import type { DealStatus } from "@/server/deals/machine";

const STEPS = ["OFFERED", "ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED", "DELIVERED", "COMPLETED"] as const;

/** The strap with seven holes. The buckle sits at the step you've reached. On a phone it hangs down the side. */
export function DealTimeline({ status, stamps, pickup = false }: { status: DealStatus; pickup?: boolean; stamps: Partial<Record<(typeof STEPS)[number], string | null>> }) {
  const t = useTranslations("timeline");
  const reached = STEPS.indexOf(status as (typeof STEPS)[number]);
  const last = reached >= 0 ? reached : STEPS.findLastIndex((s) => Boolean(stamps[s]));
  return (
    <ol className="holes">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={i === reached ? "step" : undefined} data-hole={i < last ? "done" : i === last ? "buckle" : "open"}>
          <span className={i === last ? "font-bold" : i < last ? "" : "text-quiet"}>{pickup && step === "PURCHASED" ? t("COLLECTED") : t(step)}</span>
          {stamps[step] ? <time dateTime={stamps[step]} className="block text-sm text-quiet">{formatInstant(stamps[step])}</time> : null}
        </li>
      ))}
    </ol>
  );
}
