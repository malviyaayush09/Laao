"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Textarea } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { settle } from "@/lib/settle";
import { decideProblem } from "@/server/actions/admin";

/** Closes a stopped deal one way or the other. Both people read the note, so it can't be left out. */
export function Decide({ dealId }: { dealId: string }) {
  const t = useTranslations("admin");
  const tc = useTranslations("common");
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const go = (outcome: "done" | "off") => {
    if (note.trim().length < 5) return setError(t("noteNeeded"));
    setError(null);
    start(async () => {
      if ((await settle(decideProblem({ dealId, outcome, note }))).ok) router.refresh(); else setError(tc("error"));
    });
  };
  return (
    <div className="flex flex-col gap-3 pt-2">
      {error ? <Alert>{error}</Alert> : null}
      <Field label={t("note")} htmlFor={`n-${dealId}`} hint={t("noteHint")}>
        <Textarea id={`n-${dealId}`} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="acts">
        <Button disabled={pending} onClick={() => go("done")}>{t("decideDone")}</Button>
        <Button variant="alarm" disabled={pending} onClick={() => go("off")}>{t("decideOff")}</Button>
      </div>
    </div>
  );
}
