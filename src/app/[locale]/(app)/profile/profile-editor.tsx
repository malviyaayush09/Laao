"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { updateProfile } from "@/server/actions/social";

export function ProfileEditor(p: { displayName: string; bio: string; homeCityId: string; whatsapp: string; cities: { id: string; name: string }[] }) {
  const t = useTranslations("profile");
  const to = useTranslations("onboarding");
  const tc = useTranslations("common");
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <details className="rounded-[var(--radius-card)] border-2 border-line p-4">
      <summary className="min-h-11 cursor-pointer content-center text-lg font-extrabold">{t("editTitle")}</summary>
      <form className="mt-3 flex flex-col gap-4" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => {
          const r = await updateProfile({ displayName: String(f.get("name")), bio: String(f.get("bio") ?? ""), homeCityId: String(f.get("city")), whatsapp: String(f.get("whatsapp") ?? "") });
          setMsg(r.ok ? { ok: true, text: tc("save") + " ✓" } : { ok: false, text: tc("error") });
          if (r.ok) router.refresh();
        });
      }}>
        <Field label={to("nameLabel")} htmlFor="name"><Input id="name" name="name" defaultValue={p.displayName} minLength={2} maxLength={60} required /></Field>
        <Field label={to("cityLabel")} htmlFor="city">
          <Select id="city" name="city" defaultValue={p.homeCityId}>{p.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        </Field>
        <Field label={t("bio")} htmlFor="bio" optionalLabel={tc("optional")}><Textarea id="bio" name="bio" defaultValue={p.bio} maxLength={280} /></Field>
        <Field label={t("whatsapp")} htmlFor="whatsapp" hint={t("whatsappHint")} optionalLabel={tc("optional")}>
          <Input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" placeholder="+919845012345" defaultValue={p.whatsapp} />
        </Field>
        {msg ? <Alert tone={msg.ok ? "ok" : "warn"}>{msg.text}</Alert> : null}
        <Button type="submit" disabled={pending}>{pending ? tc("saving") : tc("save")}</Button>
      </form>
    </details>
  );
}
