"use client";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { settle } from "@/lib/settle";
import { changeInviteLink, closeCircle, leaveCircle, removeMember } from "@/server/actions/circles";
import type { ActionResult } from "@/server/actions/result";

/** One question with the action that answers it. Nothing here can be undone with a tap, so everything asks first. */
function Confirm({ question, action, label, onDone, onCancel }: { question: string; action: () => Promise<ActionResult>; label: string; onDone: () => void; onCancel: () => void }) {
  const tc = useTranslations("common");
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-surface p-4 ring-1 ring-line">
      <p className="text-sm">{question}</p>
      {failed ? <Alert>{tc("error")}</Alert> : null}
      <div className="flex flex-wrap gap-3">
        <Button variant="ink" disabled={pending} onClick={() => {
          setFailed(false);
          start(async () => {
            if ((await settle(action())).ok) onDone();
            else setFailed(true);
          });
        }}>{label}</Button>
        <Button variant="secondary" disabled={pending} onClick={onCancel}>{tc("cancel")}</Button>
      </div>
    </div>
  );
}

export function InviteLink({ circleId, name, url, canChange }: { circleId: string; name: string; url: string; canChange: boolean }) {
  const t = useTranslations("circles");
  const router = useRouter();
  const link = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      link.current?.select(); // in-app browsers can refuse; leave it selected so they can copy by hand
    }
  };
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg">{t("inviteTitle")}</h2>
      <p className="text-sm text-muted">{t("inviteHint")}</p>
      <a href={`https://wa.me/?text=${encodeURIComponent(t("shareText", { name, url }))}`} target="_blank" rel="noreferrer" className={buttonVariants({ size: "full" })}>{t("whatsapp")}</a>
      <div className="flex gap-2">
        <Input ref={link} readOnly value={url} aria-label={t("inviteLink")} className="min-w-0 text-base" onFocus={(e) => e.currentTarget.select()} />
        <Button variant="secondary" className="shrink-0" onClick={() => void copy()}>{copied ? t("copied") : t("copy")}</Button>
      </div>
      {!canChange ? null : asking ? (
        <Confirm question={t("changeLinkAsk")} label={t("changeLink")} action={() => changeInviteLink({ circleId })}
          onDone={() => { setAsking(false); setCopied(false); router.refresh(); }} onCancel={() => setAsking(false)} />
      ) : <Button variant="ghost" className="self-start" onClick={() => setAsking(true)}>{t("changeLink")}</Button>}
    </section>
  );
}

export function RemoveMember({ circleId, userId, name, allowed, children }: { circleId: string; userId: string; name: string; allowed: boolean; children: ReactNode }) {
  const t = useTranslations("circles");
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        {children}
        {allowed && !asking ? <Button variant="danger" aria-label={t("removeName", { name })} onClick={() => setAsking(true)}>{t("remove")}</Button> : null}
      </div>
      {asking ? (
        <div className="pb-3">
          <Confirm question={t("removeAsk", { name })} label={t("removeName", { name })} action={() => removeMember({ circleId, userId })}
            onDone={() => { setAsking(false); router.refresh(); }} onCancel={() => setAsking(false)} />
        </div>
      ) : null}
    </>
  );
}

export function LeaveOrClose({ circleId, canLeave, canClose, nextName }: { circleId: string; canLeave: boolean; canClose: boolean; nextName: string | null }) {
  const t = useTranslations("circles");
  const router = useRouter();
  const [asking, setAsking] = useState<"leave" | "close" | null>(null);
  const done = () => { router.replace("/circles"); router.refresh(); };
  if (asking) {
    return (
      <Confirm onDone={done} onCancel={() => setAsking(null)} label={asking === "leave" ? t("leave") : t("close")}
        question={asking === "close" ? t("closeAsk") : nextName ? t("leaveAskOwner", { name: nextName }) : t("leaveAsk")}
        action={() => (asking === "leave" ? leaveCircle({ circleId }) : closeCircle({ circleId }))} />
    );
  }
  return (
    <div className="flex flex-wrap gap-x-6">
      {canLeave ? <Button variant="danger" onClick={() => setAsking("leave")}>{t("leave")}</Button> : null}
      {canClose ? <Button variant="danger" onClick={() => setAsking("close")}>{t("close")}</Button> : null}
    </div>
  );
}
