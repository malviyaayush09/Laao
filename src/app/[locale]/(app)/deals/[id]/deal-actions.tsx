"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { ReceiptIcon, StarIcon } from "@/components/laao/icons";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { useKeepTyped } from "@/lib/use-keep-typed";
import { useRouter } from "@/i18n/navigation";
import { formatInr } from "@/lib/money";
import {
  cancelDeal, enterHandoverCode, getHandoverCode, markTransit, rateDeal, receiptUrl, respondToOffer, uploadReceipt,
} from "@/server/actions/deals";
import { MAX_UPLOAD_MB, prepareUpload } from "@/lib/upload";
import { settle } from "@/lib/settle";
import type { DealEvent, DealStatus, Side } from "@/server/deals/machine";

interface Props {
  dealId: string;
  side: Side;
  status: DealStatus;
  events: DealEvent[];
  latestReward: number;
  countersLeft: number;
  offerExpires: string | null;
  rated: boolean;
  currency: string;
}

/** Opens the receipt through a short-lived signed link. */
export function ReceiptButton({ dealId }: { dealId: string }) {
  const t = useTranslations("deal");
  const [pending, start] = useTransition();
  return (
    <Button variant="secondary" className="self-start" disabled={pending} onClick={() => start(async () => {
      const r = await settle(receiptUrl({ dealId }));
      if (r.ok && r.data) window.open(r.data.url, "_blank", "noopener");
    })}><ReceiptIcon width={20} height={20} />{t("viewReceipt")}</Button>
  );
}

const TAGS = ["on_time", "friendly", "as_described", "good_packing", "clear_comms"] as const;

export function DealActions(p: Props) {
  const t = useTranslations("deal");
  const tc = useTranslations("common");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [counter, setCounter] = useState(String(p.latestReward));
  const [fileError, setFileError] = useState<string | null>(null);
  const [showCounter, setShowCounter] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const rating = useKeepTyped<HTMLFormElement>(); // or 2 stars picked early would be sent as 5
  const [stars, setStars] = useState(5);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const can = (e: DealEvent) => p.events.includes(e);

  const errText = (code: string, fields?: Record<string, string>) => {
    if (code === "code_wrong") return t("codeWrong", { left: Number(fields?.attemptsLeft ?? 0) });
    if (code === "code_locked") return t("codeLocked");
    if (code === "code_expired") return t("codeExpired");
    if (code === "code_used") return t("codeUsed");
    if (code === "stale_state") return t("staleState");
    if (["not_allowed", "not_your_turn", "wrong_actor", "counter_limit", "offer_expired", "request_taken"].includes(code)) return t("notAllowed");
    return tc("error");
  };
  const run = (fn: () => Promise<{ ok: boolean; error?: string; fields?: Record<string, string> }>) => {
    setError(null);
    start(async () => {
      try {
        const res = await fn();
        if (!res.ok) { if (res.error !== "shown") setError(errText(res.error ?? "", res.fields)); return; }
        router.refresh();
      } catch {
        // Offline, or the request was refused: keep the page and what was typed.
        setError(t("sendFailed"));
      }
    });
  };

  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      {error ? <Alert>{error}</Alert> : null}

      {p.status === "OFFERED" ? (
        <div className="flex flex-col gap-4">
          <p className={can("accept") ? "text-lg font-extrabold tracking-tight" : "font-semibold"}>{can("accept") ? t("yourTurn") : t("theirTurn", { when: p.offerExpires ?? "" })}</p>
          {can("accept") ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button size="full" disabled={pending} onClick={() => run(() => respondToOffer({ dealId: p.dealId, action: "accept" }))}>{t("accept", { amount: formatInr(p.latestReward * 100) })}</Button>
              {can("counter") ? <Button variant="secondary" className="flex-1" disabled={pending} onClick={() => setShowCounter((s) => !s)}>{t("counter")}</Button> : null}
              <Button variant="secondary" className="flex-1" disabled={pending} onClick={() => run(() => respondToOffer({ dealId: p.dealId, action: "decline" }))}>{t("decline")}</Button>
            </div>
          ) : null}
          {showCounter && can("counter") ? (
            <form className="flex items-start gap-3" onSubmit={(e) => { e.preventDefault(); run(() => respondToOffer({ dealId: p.dealId, action: "counter", rewardRupees: Number(counter) })); setShowCounter(false); }}>
              <Field label={t("counterLabel")} htmlFor="counter" hint={t("countersLeft", { count: p.countersLeft })}>
                <Input id="counter" type="number" inputMode="numeric" min={100} step={50} value={counter} onChange={(e) => setCounter(e.target.value)} />
              </Field>
              <Button type="submit" variant="ink" className="mt-[1.85rem] min-h-12" disabled={pending}>{tc("submit")}</Button>
            </form>
          ) : null}
          {can("withdraw") ? <Button variant="danger" className="self-start" disabled={pending} onClick={() => run(() => respondToOffer({ dealId: p.dealId, action: "withdraw" }))}>{t("withdraw")}</Button> : null}
        </div>
      ) : null}

      {can("purchase") ? (
        <div>
          <form className="flex flex-col gap-3" onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const picked = fd.get("file");
            if (!(picked instanceof File)) return;
            fd.set("dealId", p.dealId);
            fd.set("currency", p.currency);
            setFileError(null);
            run(async () => {
              const ready = await prepareUpload(picked, { pdf: true });
              if ("problem" in ready) {
                setFileError(ready.problem === "too_big" ? t("fileTooBig", { size: ready.mb, max: MAX_UPLOAD_MB }) : t("fileType"));
                return { ok: false, error: "shown" };
              }
              fd.set("file", ready.file);
              return uploadReceipt(fd);
            });
          }}>
            <Field label={t("receiptFile")} htmlFor="receipt" hint={t("receiptHint", { max: MAX_UPLOAD_MB })} error={fileError ?? undefined}>
              <Input id="receipt" name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required aria-describedby={fileError ? "receipt-error" : "receipt-hint"} aria-invalid={Boolean(fileError)} onChange={() => setFileError(null)} />
            </Field>
            <Field label={`${t("receiptTotal")} (${p.currency})`} htmlFor="total" optionalLabel={tc("optional")}>
              <Input id="total" name="total" type="number" inputMode="decimal" step="0.01" min={0} />
            </Field>
            <Button type="submit" disabled={pending}>{pending ? t("uploading") : t("uploadReceipt")}</Button>
          </form>
        </div>
      ) : null}

      {can("depart") ? <Button disabled={pending} onClick={() => run(() => markTransit({ dealId: p.dealId, event: "depart" }))}>{t("markDeparted")}</Button> : null}
      {can("land") ? <Button disabled={pending} onClick={() => run(() => markTransit({ dealId: p.dealId, event: "land" }))}>{t("markLanded")}</Button> : null}

      {p.side === "requester" && p.status === "LANDED" ? (
        <div className="flex flex-col gap-2">
          {code ? (
            <p className="rounded-lg bg-surface-2 py-4 text-center text-3xl font-extrabold tabular-nums tracking-[0.12em]" data-testid="handover-code" aria-label={code.split("").join(" ")}>{code}</p>
          ) : (
            <Button variant="secondary" disabled={pending} onClick={() => start(async () => {
              const r = await settle(getHandoverCode({ dealId: p.dealId }));
              if (r.ok) setCode(r.data.code); else setError(errText(r.error));
            })}>{t("showCode")}</Button>
          )}
          <p className="text-sm text-muted">{t("codeHint")}</p>
        </div>
      ) : null}

      {can("deliver") ? (
        <div>
          {/* Uncontrolled: digits typed before hydration on slow networks are kept. */}
          <form className="flex flex-col gap-3" onSubmit={(e) => {
            e.preventDefault();
            const code = String(new FormData(e.currentTarget).get("code") ?? "");
            run(() => enterHandoverCode({ dealId: p.dealId, code }));
          }}>
            <Field label={t("enterCode")} htmlFor="hcode">
              <Input id="hcode" name="code" inputMode="numeric" autoComplete="off" pattern="\d{3} ?\d{3}" maxLength={7} required className="text-center text-xl font-extrabold tabular-nums tracking-[0.2em]" />
            </Field>
            <Button type="submit" disabled={pending}>{t("confirmHandover")}</Button>
          </form>
        </div>
      ) : null}

      {p.status === "DELIVERED" && !p.rated ? (
        <div>
          <form ref={rating} className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); run(() => rateDeal({ dealId: p.dealId, stars, tags, comment: comment || undefined })); }}>
            <fieldset>
              <legend className="text-sm font-extrabold">{t("stars")}</legend>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="flex size-11 cursor-pointer items-center justify-center text-3xl">
                    <input type="radio" name="stars" value={n} checked={stars === n} onChange={() => setStars(n)} className="sr-only" />
                    <StarIcon width={30} height={30} className={n <= stars ? "fill-fg" : "text-control"} />
                    <span className="sr-only">{n}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-extrabold">{t("tags")}</legend>
              <div className="grid grid-cols-2">
                {TAGS.map((tag) => (
                  <Checkbox key={tag} checked={tags.includes(tag)} onChange={(e) => setTags((prev) => e.target.checked ? [...prev, tag] : prev.filter((x) => x !== tag))} label={t(`tag_${tag}`)} />
                ))}
              </div>
            </fieldset>
            <Field label={t("comment")} htmlFor="comment">
              <Textarea id="comment" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
            </Field>
            <Button type="submit" disabled={pending}>{t("submitRating")}</Button>
          </form>
        </div>
      ) : null}
      {p.status === "DELIVERED" && p.rated ? <Alert tone="ok">{t("ratingHidden")}</Alert> : null}

      {can("cancel") ? (
        cancelling ? (
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); run(() => cancelDeal({ dealId: p.dealId, reason })); }}>
            <Field label={t("cancelReason")} htmlFor="reason">
              <Input id="reason" required minLength={2} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <Button type="submit" variant="danger" disabled={pending || reason.trim().length < 2}>{t("cancelDeal")}</Button>
          </form>
        ) : (
          <Button variant="danger" className="self-start" onClick={() => setCancelling(true)}>{t("cancelDeal")}</Button>
        )
      ) : null}
    </div>
  );
}
