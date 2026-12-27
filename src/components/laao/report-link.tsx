"use client";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Select, Textarea } from "@/components/ui/field";
import { settle } from "@/lib/settle";
import { reportCircle } from "@/server/actions/circles";
import { report } from "@/server/actions/social";

const REASONS = ["scam", "harassment", "prohibited_item", "fake", "spam", "other"] as const;

/** Tells Laao about a post or a circle, privately. */
export function ReportLink({ kind, id, label }: { kind: "request" | "circle"; id: string; label: string }) {
  const t = useTranslations("chat");
  const tr = useTranslations("report");
  const tc = useTranslations("common");
  const field = useId();
  const [state, setState] = useState<"shut" | "open" | "sent">("shut");
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  if (state === "sent") return <Alert tone="ok">{t("reported")}</Alert>;
  if (state === "shut") return <Button variant="word" className="self-start" onClick={() => setState("open")}>{label}</Button>;
  return (
    <form className="flex max-w-(--form) flex-col gap-4" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const input = { reason: String(f.get("reason")), details: String(f.get("details")).trim() };
      setFailed(false);
      start(async () => {
        const r = await settle(kind === "circle" ? reportCircle({ circleId: id, ...input }) : report({ targetKind: kind, targetId: id, ...input }));
        if (r.ok) setState("sent"); else setFailed(true);
      });
    }}>
      {failed ? <Alert>{t("sendFailed")}</Alert> : null}
      <Field label={t("reportReason")} htmlFor={`${field}r`}>
        <Select id={`${field}r`} name="reason" defaultValue="scam">{REASONS.map((r) => <option key={r} value={r}>{t(`reason_${r}`)}</option>)}</Select>
      </Field>
      <Field label={tr("details")} htmlFor={`${field}d`} optionalLabel={tc("optional")} hint={tr("private")}>
        <Textarea id={`${field}d`} name="details" maxLength={800} />
      </Field>
      <div className="acts">
        <Button type="submit" disabled={pending}>{tr("send")}</Button>
        <Button variant="word" disabled={pending} onClick={() => setState("shut")}>{tc("cancel")}</Button>
      </div>
    </form>
  );
}
