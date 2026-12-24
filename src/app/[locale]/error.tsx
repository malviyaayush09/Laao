"use client";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("common");
  return (
    <main id="main" className="mx-auto flex max-w-md flex-col gap-4 px-5 py-16">
      <h1 className="text-2xl">{t("error")}</h1>
      <Button onClick={reset}>↻</Button>
    </main>
  );
}
