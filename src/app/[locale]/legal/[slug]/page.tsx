import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { PublicBar } from "@/components/laao/public-bar";
import { Alert } from "@/components/ui/card";
import { LEGAL, LEGAL_SLUGS, type LegalSlug } from "@/content/legal";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { serviceClient } from "@/server/db/clients";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = await getTranslations("legal");
  return { title: LEGAL_SLUGS.includes(slug as LegalSlug) ? t(slug as never) : "Legal" };
}

export default async function LegalPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  if (!LEGAL_SLUGS.includes(slug as LegalSlug)) notFound();
  const [t, tc, tr] = await Promise.all([getTranslations("legal"), getTranslations("common"), getTranslations("restricted")]);
  const db = serviceClient();
  let body: React.ReactNode;
  if (slug === "customs") {
    const { data } = await db.from("customs_rules").select("*").order("effective_from", { ascending: false });
    body = (
      <ul className="lines">
        {(data ?? []).map((r) => (
          <li key={r.id} className="py-4">
            <p>{r.description}</p>
            <p className="mt-1 text-sm text-quiet">
              {r.value_paise ? `${formatInr(r.value_paise)}, ` : ""}{formatDay(r.effective_from)}, <a href={r.source_url} className="underline" target="_blank" rel="noreferrer">{tc("source")}</a>
              {r.needs_verification ? ` (${tc("needsVerification").toLowerCase()})` : ""}
            </p>
          </li>
        ))}
      </ul>
    );
  } else if (slug === "prohibited-items") {
    const { data } = await db.from("restricted_items").select("level, reason_key, source_url, needs_verification").order("level");
    const seen = new Map<string, { level: string; url: string; verify: boolean }>();
    for (const r of data ?? []) if (!seen.has(r.reason_key)) seen.set(r.reason_key, { level: r.level, url: r.source_url, verify: r.needs_verification });
    body = (
      <ul className="lines">
        {[...seen.entries()].map(([k, v]) => (
          <li key={k} className="py-4">
            <span className={v.level === "prohibited" ? "font-semibold text-alarm" : "font-semibold"}>{tr(k as never)}</span>. <a href={v.url} className="text-sm underline" target="_blank" rel="noreferrer">{tc("source")}</a>{v.verify ? <span className="text-sm text-quiet"> ({tc("needsVerification").toLowerCase()})</span> : null}
          </li>
        ))}
      </ul>
    );
  } else {
    body = LEGAL[slug as keyof typeof LEGAL].map((s) => (
      <section key={s.heading} className="flex flex-col gap-2">
        <h2 className="head">{s.heading}</h2>
        {s.body.map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
      </section>
    ));
  }
  const isList = slug === "customs" || slug === "prohibited-items";
  return (
    <>
      <PublicBar />
      <main id="main">
        <div className="duo">
          <article className="paper sheet mx-(--gutter) lg:mx-0">
            <div className="flex max-w-(--measure) flex-col gap-7">
              <h1 className="title">{t(slug as never)}</h1>
              <Alert tone="info" className="mark-line self-start">{t("draft")}</Alert>
              {isList ? <p className="font-bold">{tc("notLegalAdvice")}</p> : null}
              {body}
            </div>
          </article>
          <aside>
            <nav aria-label={t("others")}>
              <h2 className="head mb-3">{t("others")}</h2>
              <ul className="lines">
                {LEGAL_SLUGS.filter((s) => s !== slug).map((s) => <li key={s}><Link href={`/legal/${s}`} className="flex min-h-12 items-center font-semibold hover:underline">{t(s as never)}</Link></li>)}
              </ul>
            </nav>
          </aside>
        </div>
      </main>
    </>
  );
}
