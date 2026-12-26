import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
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
      <ul className="flex flex-col gap-3">
        {(data ?? []).map((r) => (
          <li key={r.id} className="border-b border-line pb-3">
            <p>{r.description}</p>
            <p className="mt-1 text-sm text-muted">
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
      <ul className="flex flex-col gap-2">
        {[...seen.entries()].map(([k, v]) => (
          <li key={k} className="border-b border-line pb-3">
            <span className={v.level === "prohibited" ? "font-semibold text-warn" : "font-semibold"}>{tr(k as never)}</span>. <a href={v.url} className="text-sm underline" target="_blank" rel="noreferrer">{tc("source")}</a>{v.verify ? <span className="text-sm text-muted"> ({tc("needsVerification").toLowerCase()})</span> : null}
          </li>
        ))}
      </ul>
    );
  } else {
    body = LEGAL[slug as keyof typeof LEGAL].map((s) => (
      <section key={s.heading} className="flex flex-col gap-2">
        <h2 className="text-lg">{s.heading}</h2>
        {s.body.map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
      </section>
    ));
  }
  return (
    <main id="main" className="mx-auto flex max-w-2xl flex-col gap-7 px-5 py-8">
      <Link href="/" className="text-2xl font-extrabold tracking-tight">Laao</Link>
      <Alert>{t("draft")}</Alert>
      <h1 className="text-xl">{t(slug as never)}</h1>
      {(slug === "customs" || slug === "prohibited-items") ? <p className="font-extrabold">{tc("notLegalAdvice")}</p> : null}
      {body}
      <nav className="mt-6 flex flex-wrap gap-3 text-sm underline">
        {LEGAL_SLUGS.map((s) => <Link key={s} href={`/legal/${s}`}>{t(s as never)}</Link>)}
      </nav>
    </main>
  );
}
