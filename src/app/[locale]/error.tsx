"use client";
import { useTranslations } from "next-intl";
import { Case } from "@/components/laao/case";
import { EmptyState } from "@/components/laao/empty-state";
import { Suitcase } from "@/components/laao/thing";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("common");
  return (
    <main id="main" className="solo pt-6">
      <Case className="strip">
        <h1 className="title mb-4">{t("pageFailed")}</h1>
        <EmptyState art={<Suitcase id="empty" kg={8} />} action={<div className="acts"><Button onClick={reset}>{t("tryAgain")}</Button><Link href="/" className={buttonVariants({ variant: "word" })}>{t("goHome")}</Link></div>}>{t("pageFailedHint")}</EmptyState>
      </Case>
    </main>
  );
}
