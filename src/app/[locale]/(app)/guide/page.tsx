import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronRightIcon } from "@/components/laao/icons";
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
    <div className="flex max-w-2xl flex-col gap-8">
      <div>
        <h1 className="text-xl">{t("title")}</h1>
        <p className="mt-2 max-w-[56ch]">{t("intro")}</p>
      </div>
      <div>
        <nav className="flex gap-5 overflow-x-auto border-b border-line" aria-label={t("choose")}>
          {paths.map((p) => (
            <Link key={p} href={`/guide?for=${p}`} scroll={false} aria-current={p === path ? "page" : undefined}
              className={`-mb-px flex min-h-12 shrink-0 items-center border-b-[3px] text-sm sm:text-base ${p === path ? "border-fg font-extrabold" : "border-transparent text-muted"}`}>
              {t(`${p}Tab`)}
            </Link>
          ))}
        </nav>
        <p className="mt-5 max-w-[56ch] text-muted">{t(`${path}Who`)}</p>
        <ol className="mt-6">
          {STEPS.map((n) => (
            <li key={n} className="grid grid-cols-[2rem_1fr] gap-x-4">
              <span className="flex flex-col items-center" aria-hidden>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-accent text-sm font-extrabold tabular-nums">{n}</span>
                {n < STEPS.length ? <span className="w-0 flex-1 border-l-2 border-dashed border-accent" /> : null}
              </span>
              <div className="pb-7 pt-1">
                <h2 className="text-base font-extrabold">{t(`${path}${n}Title`)}</h2>
                <p className="mt-1 max-w-[52ch]">{t(`${path}${n}`)}</p>
                <p className="mt-2 max-w-[52ch] text-sm text-muted">{t(`${path}${n}Ex`)}</p>
              </div>
            </li>
          ))}
        </ol>
        <Link href={inApp ? START[path] : "/sign-in"} className={buttonVariants({ size: "full", className: "sm:w-auto sm:px-6" })}>{t(`${path}Cta`)}</Link>
        <p className="mt-4 text-xs text-muted">{t("exampleNote")}</p>
      </div>
      <section aria-labelledby="q-h">
        <h2 id="q-h" className="text-lg">{t("qTitle")}</h2>
        <div className="mt-2">
          {QUESTIONS.map((q) => (
            <details key={q.key} className="group border-b border-line">
              <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 py-2 font-semibold [&::-webkit-details-marker]:hidden">
                {t(`${q.key}Q`)}<ChevronRightIcon className="shrink-0 text-muted group-open:rotate-90" />
              </summary>
              <div className="flex max-w-[56ch] flex-col items-start pb-4">
                <p>{t(`${q.key}A`)}</p>
                {"href" in q ? <Link href={q.href} className="flex min-h-11 items-center text-sm font-semibold underline">{t(`${q.key}Link`)}</Link> : null}
              </div>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
  if (inApp) return body;
  return (
    <>
      <header className="mx-auto flex h-16 max-w-2xl items-center justify-between px-5">
        <Link href="/" className="flex min-h-11 items-center text-lg font-extrabold tracking-tight">Laao</Link>
        <nav className="flex items-center gap-5 text-sm font-semibold" aria-label={tn("primary")}>
          <Link href={`/guide?for=${path}`} locale={locale === "hi" ? "en" : "hi"} className="flex min-h-11 items-center">{locale === "hi" ? "English" : "हिन्दी"}</Link>
          <Link href="/sign-in" className="flex min-h-11 items-center">{tc("signIn")}</Link>
        </nav>
      </header>
      <main id="main" className="mx-auto max-w-2xl px-5 pb-16 pt-4">{body}</main>
    </>
  );
}
