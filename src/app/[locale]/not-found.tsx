import { getTranslations } from "next-intl/server";
import { Case } from "@/components/laao/case";
import { PublicBar } from "@/components/laao/public-bar";
import { Suitcase } from "@/components/laao/thing";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Lost luggage: one case left on the belt. */
export default async function NotFound() {
  const t = await getTranslations("errors");
  return (
    <>
      <PublicBar />
      <main id="main" className="solo">
        <Case className="strip" inner="flex flex-wrap items-end gap-x-10 gap-y-6">
          <Suitcase id="lost" kg={9} className="h-56 w-40" />
          <div className="flex min-w-60 flex-1 flex-col items-start gap-6 pb-3">
            <h1 className="title">{t("notFound")}</h1>
            <Link href="/" className={buttonVariants()}>{t("notFoundCta")}</Link>
          </div>
        </Case>
      </main>
    </>
  );
}
