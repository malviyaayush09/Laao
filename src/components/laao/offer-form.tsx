"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { settle } from "@/lib/settle";
import { makeOffer } from "@/server/actions/deals";

export function OfferForm({ tripId, requestId, defaultRupees, cta, warning }: { tripId: string; requestId: string; defaultRupees: number; cta: string; warning?: string }) {
  const t = useTranslations("offer");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reward, setReward] = useState(String(defaultRupees));
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const id = `${tripId.slice(0, 6)}-${requestId.slice(0, 6)}`;

  if (!open) return <Button variant="ink" className="self-start" onClick={() => setOpen(true)}>{cta}</Button>;
  return (
    <form
      className="flex flex-col gap-3 rounded-xl bg-surface p-4 ring-1 ring-line"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const res = await settle(makeOffer({ tripId, requestId, rewardRupees: Number(reward), message: message || undefined }));
          if (!res.ok) { setError(res.error === "already_offered" ? tc("error") : tc("error")); return; }
          router.push(`/deals/${res.data.dealId}`);
        });
      }}
    >
      {warning ? <Alert>{warning}</Alert> : null}
      <Field label={t("reward")} htmlFor={`reward-${id}`}>
        <Input id={`reward-${id}`} type="number" inputMode="numeric" min={100} step={50} value={reward} onChange={(e) => setReward(e.target.value)} required />
      </Field>
      <Field label={t("message")} htmlFor={`msg-${id}`} hint={t("messageHint")}>
        <Textarea id={`msg-${id}`} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} />
      </Field>
      {error ? <Alert>{error}</Alert> : null}
      <div className="flex gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)}>{tc("cancel")}</Button>
        <Button type="submit" className="flex-1" disabled={pending}>{pending ? tc("saving") : t("send")}</Button>
      </div>
    </form>
  );
}
