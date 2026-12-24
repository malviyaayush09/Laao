"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { useRouter } from "@/i18n/navigation";
import { deleteSearch, saveSearch } from "@/server/actions/social";

export function SaveSearch({ kind, filters, label }: { kind: "trips" | "requests"; filters: Record<string, string | number | undefined>; label: string }) {
  const t = useTranslations("explore");
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  if (done) return <Alert tone="ok">{t("saved")}</Alert>;
  return (
    <Button variant="secondary" size="sm" className="self-start" disabled={pending} onClick={() => start(async () => {
      const clean = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined));
      const r = await saveSearch({ kind, label: label || kind, filters: clean });
      if (r.ok) { setDone(true); router.refresh(); }
    })}>{t("saveSearch")}</Button>
  );
}

export function SavedSearchList({ title, searches, removeLabel }: { title: string; searches: { id: string; kind: string; label: string }[]; removeLabel: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg">{title}</h2>
      <ul className="flex flex-col gap-2">
        {searches.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3">
            <span className="text-[15px]">{s.label}</span>
            <Button variant="ghost" size="sm" disabled={pending} onClick={() => start(async () => { await deleteSearch({ id: s.id }); router.refresh(); })}>{removeLabel}</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
