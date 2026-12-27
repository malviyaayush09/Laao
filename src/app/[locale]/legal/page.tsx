import { getTranslations, setRequestLocale } from "next-intl/server";
import { PublicBar } from "@/components/laao/public-bar";
import { LEGAL_SLUGS } from "@/content/legal";
import { Link } from "@/i18n/navigation";

export default async function LegalIndex({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("legal");
  return (
    <>
      <PublicBar />
      <main id="main" className="pad">
        <div className="paper sheet strip">
          <h1 className="title mb-6">{t("index")}</h1>
          <ul className="lines">
            {LEGAL_SLUGS.map((s) => <li key={s}><Link href={`/legal/${s}`} className="name flex min-h-14 items-center hover:underline">{t(s as never)}</Link></li>)}
          </ul>
        </div>
      </main>
    </>
  );
}
