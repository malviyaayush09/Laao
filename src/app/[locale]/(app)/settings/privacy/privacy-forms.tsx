"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { settle } from "@/lib/settle";
import { useKeepTyped } from "@/lib/use-keep-typed";
import { deleteAccount, setConsent } from "@/server/actions/social";

type Purpose = "email_updates" | "whatsapp" | "push" | "marketing";

export function ConsentToggles({ items }: { items: { purpose: Purpose; label: string; granted: boolean }[] }) {
  const [, start] = useTransition();
  const router = useRouter();
  return (
    <div className="flex flex-col">
      {items.map((i) => (
        <Checkbox key={i.purpose} defaultChecked={i.granted} label={i.label}
          onChange={(e) => start(async () => { await setConsent({ purpose: i.purpose, granted: e.target.checked }); router.refresh(); })} />
      ))}
    </div>
  );
}

export function DeleteAccount() {
  const t = useTranslations("privacy");
  const tc = useTranslations("common");
  const typed = useKeepTyped<HTMLDivElement>();
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <section className="paper sheet flex flex-col gap-4">
      <h2 className="head">{t("deleteTitle")}</h2>
      <p>{t("deleteHint")}</p>
      <div ref={typed}><Field label={t("deleteConfirm")} htmlFor="del"><Input id="del" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" /></Field></div>
      {error ? <Alert>{error}</Alert> : null}
      <Button variant="alarm" className="self-start" disabled={pending || confirm !== "DELETE"} onClick={() => start(async () => {
        const r = await settle(deleteAccount({ confirm }));
        if (!r.ok) { setError(r.error === "active_deals" ? t("deleteBlocked") : tc("error")); return; }
        router.replace("/");
        router.refresh();
      })}>{t("deleteButton")}</Button>
    </section>
  );
}
