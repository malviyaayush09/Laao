import { useTranslations } from "next-intl";
import { formatInstant } from "@/lib/dates";
import type { DealStatus } from "@/server/deals/machine";

const STEPS = ["OFFERED", "ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED", "DELIVERED", "COMPLETED"] as const;

/** Food-delivery-style tracker with a timestamp on each reached step. */
export function DealTimeline({ status, stamps }: { status: DealStatus; stamps: Partial<Record<(typeof STEPS)[number], string | null>> }) {
  const t = useTranslations("timeline");
  const reached = STEPS.indexOf(status as (typeof STEPS)[number]);
  return (
    <ol className="relative ml-3 border-l-2 border-dashed border-accent/60">
      {STEPS.map((step, i) => {
        const done = reached >= 0 ? i <= reached : Boolean(stamps[step]);
        const current = i === reached;
        return (
          <li key={step} className="mb-4 ml-5 last:mb-0" aria-current={current ? "step" : undefined}>
            <span className={`absolute -left-[9px] mt-1 size-4 rounded-full border-2 ${done ? "border-accent bg-accent" : "border-line bg-bg"}`} aria-hidden />
            <p className={`font-extrabold ${done ? "" : "text-muted"}`}>{t(step)}</p>
            {stamps[step] ? <p className="text-sm text-muted">{formatInstant(stamps[step] as string)}</p> : null}
          </li>
        );
      })}
    </ol>
  );
}
