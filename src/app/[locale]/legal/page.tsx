import { getTranslations, setRequestLocale } from "next-intl/server";
import { LEGAL_SLUGS } from "@/content/legal";
import { Link } from "@/i18n/navigation";

export default async function LegalIndex({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("legal");
  return (
    <main id="main" className="mx-auto flex max-w-2xl flex-col gap-4 px-5 py-8">
      <h1 className="text-3xl">{t("index")}</h1>
      <ul className="flex flex-col gap-2">
        {LEGAL_SLUGS.map((s) => <li key={s}><Link href={`/legal/${s}`} className="flex min-h-12 items-center rounded-xl bg-surface-2 px-4 font-extrabold">{t(s as never)}</Link></li>)}
      </ul>
    </main>
  );
}
