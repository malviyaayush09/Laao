import { useTranslations } from "next-intl";
import { formatInstant } from "@/lib/dates";
import type { DealStatus } from "@/server/deals/machine";

const STEPS = ["OFFERED", "ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED", "DELIVERED", "COMPLETED"] as const;

/** Every step of the deal with the time it happened. Flown steps are joined by a solid line, the rest are dashed. */
export function DealTimeline({ status, stamps, pickup = false }: { status: DealStatus; pickup?: boolean; stamps: Partial<Record<(typeof STEPS)[number], string | null>> }) {
  const t = useTranslations("timeline");
  const reached = STEPS.indexOf(status as (typeof STEPS)[number]);
  return (
    <ol>
      {STEPS.map((step, i) => {
        const done = reached >= 0 ? i <= reached : Boolean(stamps[step]);
        const joined = done && (reached >= 0 ? i < reached : Boolean(stamps[STEPS[i + 1] ?? "COMPLETED"]));
        return (
          <li key={step} className="grid grid-cols-[1rem_1fr_auto] gap-x-4" aria-current={i === reached ? "step" : undefined}>
            <span className="flex flex-col items-center" aria-hidden>
              <span className={`mt-1.5 size-3 shrink-0 rounded-full ${done ? "bg-accent" : "ring-2 ring-inset ring-control"}`} />
              {i < STEPS.length - 1 ? <span className={`w-0 flex-1 border-l-2 ${joined ? "border-accent" : "border-dashed border-line"}`} /> : null}
            </span>
            <span className={`pb-4 ${i === reached ? "font-extrabold" : done ? "" : "text-muted"}`}>{pickup && step === "PURCHASED" ? t("COLLECTED") : t(step)}</span>
            {stamps[step] ? <time className="pt-0.5 text-sm tabular-nums text-muted">{formatInstant(stamps[step] as string)}</time> : <span />}
          </li>
        );
      })}
    </ol>
  );
}
