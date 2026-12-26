"use client";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("common");
  return (
    <main id="main" className="mx-auto flex max-w-md flex-col items-start gap-5 px-5 py-16">
      <h1 className="text-xl">{t("pageFailed")}</h1>
      <p className="text-muted">{t("pageFailedHint")}</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={reset}>{t("tryAgain")}</Button>
        <Link href="/" className={buttonVariants({ variant: "secondary" })}>{t("goHome")}</Link>
      </div>
    </main>
  );
}
