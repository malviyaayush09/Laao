import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/card";
import { formatInstant } from "@/lib/dates";
import type { Tables } from "@/server/db/types";
import type { TrustLine } from "@/server/trust/score";
import { Case } from "./case";

/** A person: their name in the lining like an owner's label, and the one number strangers decide by. */
export async function ProfileCard({ profile, badges, improve, children }: { profile: Tables<"profiles">; badges: string[]; improve?: TrustLine[]; children?: ReactNode }) {
  const [t, tt, tc, tci] = await Promise.all([getTranslations("profile"), getTranslations("trust"), getTranslations("common"), getTranslations("circles")]);
  const breakdown = (profile.trust_breakdown as unknown as TrustLine[]) ?? [];
  const lines = (list: TrustLine[]) => (
    <dl className="sum">{list.map((l) => <div key={l.key}><dt>{tt(l.key as never)}</dt><dd>{l.points > 0 ? `+${l.points}` : l.points}</dd></div>)}</dl>
  );
  return (
    <Case inner="flex flex-col gap-6">
      <div>
        <h1 className="title">{profile.display_name || tci("someone")}</h1>
        {profile.is_sample ? <p className="mt-2"><Badge tone="sample">{tc("sample")}</Badge></p> : null}
        {profile.bio ? <p className="mt-3 max-w-(--measure) text-lg">{profile.bio}</p> : null}
      </div>
      <div className="flex flex-wrap items-end gap-x-5 gap-y-1">
        <p className="huge" data-testid="trust-score">{profile.trust_score}</p>
        <h2 className="pb-1 text-lg font-semibold lg:pb-2">{t("trustScore")}<span className="block text-base font-normal text-quiet">{t("outOf")}</span></h2>
      </div>
      <div className="flex max-w-(--measure) flex-col gap-2">
        {badges.length ? <p className="text-lg">{t("checked")} <strong>{badges.map((b) => t(`badge_${b}` as never)).join(", ")}</strong></p> : null}
        <p>
          {t("dealsCompleted", { count: profile.deals_completed })}. {profile.rating_count >= 1 && profile.avg_rating !== null ? t("rating", { avg: Number(profile.avg_rating), count: profile.rating_count }) : t("noRatings")}.{" "}
          {profile.median_response_minutes ? `${t("responseTime", { minutes: profile.median_response_minutes })}. ` : ""}{t("memberSince", { date: formatInstant(profile.created_at).split(",")[0] ?? "" })}.
        </p>
      </div>
      {children}
      <details className="group">
        <summary className="word"><span className="group-open:hidden">{t("breakdown")}</span><span className="hidden group-open:inline">{tc("close")}</span></summary>
        <div className="grid gap-x-16 gap-y-6 pt-3 lg:grid-cols-2">
          <section><h3 className="font-bold">{t("breakdown")}</h3>{lines(breakdown)}</section>
          {improve?.length ? <section><h3 className="font-bold">{t("raiseIt")}</h3>{lines(improve)}</section> : null}
        </div>
      </details>
    </Case>
  );
}
