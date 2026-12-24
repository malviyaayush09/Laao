"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { createCircle, leaveCircle } from "@/server/actions/social";

export function CircleTools({ circleId, inviteUrl }: { circleId: string; inviteUrl: string }) {
  const t = useTranslations("circles");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-extrabold" htmlFor={`inv-${circleId}`}>{t("inviteLink")}</label>
      <div className="flex gap-2">
        <Input id={`inv-${circleId}`} readOnly value={inviteUrl} className="text-sm" />
        <Button variant="secondary" size="sm" onClick={() => { void navigator.clipboard.writeText(inviteUrl); setCopied(true); }}>{copied ? t("copied") : t("copy")}</Button>
      </div>
      <Button variant="ghost" size="sm" className="self-start" disabled={pending} onClick={() => start(async () => { await leaveCircle({ circleId }); router.refresh(); })}>{t("leave")}</Button>
    </div>
  );
}

export function CreateCircleForm() {
  const t = useTranslations("circles");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <form className="flex flex-col gap-3 rounded-[var(--radius-card)] border-2 border-dashed border-line p-4" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      start(async () => { await createCircle({ name: String(f.get("name")), description: String(f.get("description") ?? "") }); router.refresh(); });
    }}>
      <h2 className="text-lg">{t("createTitle")}</h2>
      <Field label={t("name")} htmlFor="cname"><Input id="cname" name="name" required minLength={2} maxLength={60} /></Field>
      <Field label={t("description")} htmlFor="cdesc"><Textarea id="cdesc" name="description" maxLength={280} /></Field>
      <Button type="submit" disabled={pending}>{t("create")}</Button>
    </form>
  );
}
