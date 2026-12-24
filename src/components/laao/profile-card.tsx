import { getTranslations } from "next-intl/server";
import { Badge, Card } from "@/components/ui/card";
import { formatInstant } from "@/lib/dates";
import type { Tables } from "@/server/db/types";
import type { TrustLine } from "@/server/trust/score";
import { CheckIcon } from "./icons";

/** Public profile: badges, trust score with breakdown, deals, ratings, member since. */
export async function ProfileCard({ profile, badges, improve }: { profile: Tables<"profiles">; badges: string[]; improve?: TrustLine[] }) {
  const t = await getTranslations("profile");
  const tt = await getTranslations("trust");
  const tc = await getTranslations("common");
  const breakdown = (profile.trust_breakdown as unknown as TrustLine[]) ?? [];
  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-4">
        <span aria-hidden className="flex size-16 items-center justify-center rounded-full bg-accent text-2xl font-extrabold text-accent-fg">
          {(profile.display_name || "?").slice(0, 1).toUpperCase()}
        </span>
        <div>
          <h1 className="text-2xl">{profile.display_name || "—"} {profile.is_sample ? <Badge tone="sample">{tc("sample")}</Badge> : null}</h1>
          <p className="text-sm text-muted">{t("memberSince", { date: formatInstant(profile.created_at).split(",")[0] ?? "" })}</p>
        </div>
      </header>
      {profile.bio ? <p>{profile.bio}</p> : null}
      <Card className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg">{t("trustScore")}</h2>
          <p className="text-3xl font-extrabold text-accent" data-testid="trust-score">{profile.trust_score}<span className="text-base text-muted">/100</span></p>
        </div>
        <ul className="flex flex-wrap gap-2" aria-label={t("badges")}>
          {badges.map((b) => <li key={b}><Badge tone="ok"><CheckIcon width={14} height={14} /> {t(`badge_${b}` as never)}</Badge></li>)}
        </ul>
        <p className="text-[15px]">
          {t("dealsCompleted", { count: profile.deals_completed })} · {profile.rating_count >= 1 && profile.avg_rating !== null ? t("rating", { avg: Number(profile.avg_rating), count: profile.rating_count }) : t("noRatings")}
        </p>
        {profile.median_response_minutes ? <p className="text-sm text-muted">{t("responseTime", { minutes: profile.median_response_minutes })}</p> : null}
        <details>
          <summary className="min-h-11 cursor-pointer content-center font-extrabold">{t("breakdown")}</summary>
          <ul className="flex flex-col gap-1 text-[15px]">
            {breakdown.map((l) => <li key={l.key} className="flex justify-between"><span>{tt(l.key as never)}</span><span className="tabular-nums">{l.points > 0 ? `+${l.points}` : l.points}</span></li>)}
          </ul>
          {improve?.length ? (
            <>
              <h3 className="mt-3 font-extrabold">{t("raiseIt")}</h3>
              <ul className="flex flex-col gap-1 text-[15px] text-muted">
                {improve.map((l) => <li key={l.key} className="flex justify-between"><span>{tt(l.key as never)}</span><span>+{l.points}</span></li>)}
              </ul>
            </>
          ) : null}
        </details>
      </Card>
    </div>
  );
}
