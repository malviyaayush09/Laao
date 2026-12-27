import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Case } from "@/components/laao/case";
import { PublicBar } from "@/components/laao/public-bar";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getViewer } from "@/server/auth";
import { serverEnv } from "@/server/env";

type Path = "shop" | "carry" | "pickup";
const STEPS = [1, 2, 3, 4, 5] as const;
const START: Record<Path, string> = { shop: "/post/request", carry: "/post/trip", pickup: "/circles" };
const QUESTIONS = [
  { key: "safe", href: "/legal/safety" }, { key: "fee" }, { key: "noShow" }, { key: "ban", href: "/legal/prohibited-items" }, { key: "circle", href: "/circles" }, { key: "sample" },
] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("guide");
  return { title: t("title"), description: t("intro") };
}

/** How to use Laao, one situation at a time. Anyone can read it, signed in or not. */
export default async function GuidePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ for?: string }> }) {
  setRequestLocale((await params).locale);
  const [t, tn, tc, locale, viewer, sp] = await Promise.all([getTranslations("guide"), getTranslations("nav"), getTranslations("common"), getLocale(), getViewer(), searchParams]);
  const paths: Path[] = serverEnv().PICKUPS_ENABLED === "true" ? ["shop", "carry", "pickup"] : ["shop", "carry"];
  const path = paths.find((p) => p === sp.for) ?? "shop";
  const inApp = Boolean(viewer?.profile.onboarded_at);

  const body = (
    <div className="duo">
      <Case inner="flex flex-col gap-6">
        <header>
          <h1 className="title">{t("title")}</h1>
          <p className="mt-3 max-w-(--measure) text-lg">{t("intro")}</p>
        </header>
        <nav className="flex flex-wrap gap-x-7" aria-label={t("choose")}>
          {paths.map((p) => <Link key={p} href={`/guide?for=${p}`} scroll={false} aria-current={p === path ? "page" : undefined} className="pick name text-quiet lg:text-xl aria-[current]:text-ink">{t(`${p}Tab`)}</Link>)}
        </nav>
        <p className="max-w-(--measure)">{t(`${path}Who`)}</p>
        <ol className="steps">
          {STEPS.map((n) => (
            <li key={n}>
              <span className="step-no" aria-hidden>{n}</span>
              <h2 className="name">{t(`${path}${n}Title`)}</h2>
              <p className="mt-1 max-w-(--measure)">{t(`${path}${n}`)}</p>
              <p className="mt-2 max-w-(--measure) text-quiet">{t(`${path}${n}Ex`)}</p>
            </li>
          ))}
        </ol>
        <Link href={inApp ? START[path] : "/sign-in"} className={buttonVariants({ size: "big", className: "self-start" })}>{t(`${path}Cta`)}</Link>
        <p className="max-w-(--measure) text-sm text-quiet">{t("exampleNote")}</p>
      </Case>
      <aside aria-labelledby="q-h">
        <h2 id="q-h" className="head mb-4">{t("qTitle")}</h2>
        <div className="lines">
          {QUESTIONS.map((q) => (
            <details key={q.key} className="fold">
              <summary>{t(`${q.key}Q`)}</summary>
              <div className="flex flex-col items-start gap-1 pb-4">
                <p>{t(`${q.key}A`)}</p>
                {"href" in q ? <Link href={q.href} className="word">{t(`${q.key}Link`)}</Link> : null}
              </div>
            </details>
          ))}
        </div>
      </aside>
    </div>
  );
  if (inApp) return body;
  return (
    <>
      <PublicBar label={tn("primary")}>
        <Link href={`/guide?for=${path}`} locale={locale === "hi" ? "en" : "hi"} className="go">{locale === "hi" ? "English" : "हिन्दी"}</Link>
        <Link href="/sign-in" className="go">{tc("signIn")}</Link>
      </PublicBar>
      <main id="main">{body}</main>
    </>
  );
}
