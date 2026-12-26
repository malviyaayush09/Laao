import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/card";
import { formatInstant } from "@/lib/dates";
import type { Tables } from "@/server/db/types";
import type { TrustLine } from "@/server/trust/score";
import { CheckIcon, ChevronRightIcon } from "./icons";

/** Public profile: badges, trust score with breakdown, deals, ratings, member since. */
export async function ProfileCard({ profile, badges, improve }: { profile: Tables<"profiles">; badges: string[]; improve?: TrustLine[] }) {
  const t = await getTranslations("profile");
  const tt = await getTranslations("trust");
  const tc = await getTranslations("common");
  const breakdown = (profile.trust_breakdown as unknown as TrustLine[]) ?? [];
  const score = profile.trust_score;
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="flex flex-wrap items-center gap-3 text-xl">{profile.display_name || "—"}{profile.is_sample ? <Badge tone="sample">{tc("sample")}</Badge> : null}</h1>
        <p className="mt-1 text-sm text-muted">{t("memberSince", { date: formatInstant(profile.created_at).split(",")[0] ?? "" })}</p>
        {profile.bio ? <p className="mt-3">{profile.bio}</p> : null}
      </header>
      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-lg">{t("trustScore")}</h2>
          <p className="text-2xl font-extrabold tabular-nums leading-none" data-testid="trust-score">{score}<span className="text-sm font-normal text-muted"> / 100</span></p>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-surface-2" aria-hidden><div className="h-full rounded-full bg-fg" style={{ width: `${score}%` }} /></div>
        <p className="text-sm">{t("dealsCompleted", { count: profile.deals_completed })}. {profile.rating_count >= 1 && profile.avg_rating !== null ? t("rating", { avg: Number(profile.avg_rating), count: profile.rating_count }) : t("noRatings")}.</p>
        {profile.median_response_minutes ? <p className="text-sm text-muted">{t("responseTime", { minutes: profile.median_response_minutes })}</p> : null}
        {badges.length ? (
          <ul className="flex flex-wrap gap-2" aria-label={t("badges")}>
            {badges.map((b) => <li key={b}><Badge tone="ok"><CheckIcon width={14} height={14} />{t(`badge_${b}` as never)}</Badge></li>)}
          </ul>
        ) : null}
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer items-center gap-1 text-sm font-semibold">{t("breakdown")}<ChevronRightIcon width={18} height={18} className="transition-transform group-open:rotate-90" /></summary>
          <dl className="text-sm">
            {breakdown.map((l) => <div key={l.key} className="flex justify-between py-1"><dt>{tt(l.key as never)}</dt><dd className="font-semibold tabular-nums">{l.points > 0 ? `+${l.points}` : l.points}</dd></div>)}
          </dl>
          {improve?.length ? (
            <>
              <h3 className="mt-4 text-sm">{t("raiseIt")}</h3>
              <dl className="text-sm text-muted">
                {improve.map((l) => <div key={l.key} className="flex justify-between py-1"><dt>{tt(l.key as never)}</dt><dd className="tabular-nums">+{l.points}</dd></div>)}
              </dl>
            </>
          ) : null}
        </details>
      </section>
    </div>
  );
}
