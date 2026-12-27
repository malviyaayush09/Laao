"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Select, Textarea } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { settle } from "@/lib/settle";
import { reportProblem } from "@/server/actions/deals";
import { PROBLEM_DETAILS_MAX, PROBLEM_DETAILS_MIN, PROBLEM_REASONS } from "@/server/deals/problemReasons";

/** Kept as one quiet line until it's needed. It stops the deal, so it says that before asking anything. */
export function ProblemForm({ dealId, otherName }: { dealId: string; otherName: string }) {
  const t = useTranslations("problem");
  const tc = useTranslations("common");
  const td = useTranslations("deal");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [short, setShort] = useState(false);
  const [pending, start] = useTransition();
  if (!open) return <Button variant="word" className="self-start" onClick={() => setOpen(true)}>{t("open")}</Button>;
  return (
    <form noValidate className="ask-next mt-0 flex max-w-(--form) flex-col items-start gap-5 *:w-full" aria-labelledby="pr-h" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const details = String(f.get("details")).trim();
      setError(null);
      setShort(details.length < PROBLEM_DETAILS_MIN);
      if (details.length < PROBLEM_DETAILS_MIN) return;
      start(async () => {
        const r = await settle(reportProblem({ dealId, reason: String(f.get("reason")), details }));
        if (!r.ok) setError(r.error === "stale_state" || r.error === "not_allowed" || r.error === "dispute_window_closed" ? td("staleState") : td("sendFailed"));
        else router.refresh();
      });
    }}>
      <h2 id="pr-h" className="head">{t("open")}</h2>
      <p>{t("means", { name: otherName })}</p>
      {error ? <Alert>{error}</Alert> : null}
      <Field label={t("what")} htmlFor="pr-reason">
        <Select id="pr-reason" name="reason" defaultValue="no_reply">{PROBLEM_REASONS.map((r) => <option key={r} value={r}>{t(`reason_${r}`)}</option>)}</Select>
      </Field>
      <Field label={t("details")} htmlFor="pr-details" hint={t("detailsHint", { name: otherName })} error={short ? t("tooShort") : undefined}>
        <Textarea id="pr-details" name="details" required maxLength={PROBLEM_DETAILS_MAX} aria-invalid={short} aria-describedby={short ? "pr-details-error" : "pr-details-hint"} />
      </Field>
      <div className="acts">
        <Button type="submit" disabled={pending}>{pending ? tc("saving") : t("send")}</Button>
        <Button variant="word" disabled={pending} onClick={() => setOpen(false)}>{t("back")}</Button>
      </div>
    </form>
  );
}
