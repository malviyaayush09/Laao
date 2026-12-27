"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { settle } from "@/lib/settle";
import { createCircle } from "@/server/actions/circles";
import { MAX_CIRCLES_RUN } from "@/server/circles/rules";

export function CreateCircleForm() {
  const t = useTranslations("circles");
  const tc = useTranslations("common");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const nameError = error === "reserved_name" ? t("reservedName") : error === "invalid_input" ? t("nameLength") : undefined;
  return (
    <form className="flex max-w-(--form) flex-col gap-5" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setError(null);
      start(async () => {
        const r = await settle(createCircle({ name: String(f.get("name")), description: String(f.get("description") ?? "") }));
        if (r.ok) router.push(`/circles/${r.data.id}`);
        else setError(r.error);
      });
    }}>
      <h2 className="head">{t("createTitle")}</h2>
      <Field label={t("name")} htmlFor="cname" hint={t("nameHint")} error={nameError}>
        <Input id="cname" name="name" required minLength={2} maxLength={60} autoComplete="off" aria-invalid={Boolean(nameError)} aria-describedby={nameError ? "cname-error" : "cname-hint"} />
      </Field>
      <Field label={t("description")} htmlFor="cdesc" optionalLabel={tc("optional")}><Textarea id="cdesc" name="description" maxLength={280} /></Field>
      {error && !nameError ? <Alert>{error === "too_many_circles" ? t("tooMany", { max: MAX_CIRCLES_RUN }) : tc("error")}</Alert> : null}
      <Button type="submit" size="big" className="self-start" disabled={pending}>{pending ? tc("saving") : t("create")}</Button>
    </form>
  );
}
