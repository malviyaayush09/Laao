import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("errors");
  return (
    <main id="main" className="mx-auto flex max-w-md flex-col gap-4 px-5 py-16">
      <p className="text-2xl font-extrabold text-accent">Laao</p>
      <div className="route-line" aria-hidden />
      <h1 className="text-2xl">{t("notFound")}</h1>
      <Link href="/" className={buttonVariants()}>{t("notFoundCta")}</Link>
    </main>
  );
}
