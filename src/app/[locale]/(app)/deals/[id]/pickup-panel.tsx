"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { CameraIcon } from "@/components/laao/icons";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { ItemList, type PickupItem } from "@/components/laao/item-list";
import { MAX_UPLOAD_MB, prepareUpload } from "@/lib/upload";
import { useKeepTyped } from "@/lib/use-keep-typed";
import { addPickupPhoto, collectItem, confirmReturn, getPickupCode, refuseItem, requestReturn, setPickupDetails } from "@/server/actions/pickup";
import type { DealStatus, Side } from "@/server/deals/machine";
import { PICKUP_CHECKS, PICKUP_MAX_PHOTOS, PICKUP_MIN_PHOTOS, REFUSE_REASONS } from "@/server/pickup/rules";

export interface PickupView {
  giverName: string | null;
  giverPhone: string | null;
  address: string | null;
  photos: number;
  returnRequested: boolean;
  items: PickupItem[];
}

/** Everything about collecting the item: the shopper's side sets it up, the traveller's side does the checks. */
export function PickupPanel({ dealId, side, status, pickup, otherName }: { dealId: string; side: Side; status: DealStatus; pickup: PickupView; otherName: string }) {
  const t = useTranslations("pickup");
  const td = useTranslations("deal");
  const router = useRouter();
  const typed = useKeepTyped<HTMLDivElement>();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(!pickup.address);
  const [code, setCode] = useState<string | null>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [refusing, setRefusing] = useState(false);

  const message = (e: string, fields?: Record<string, string>) => {
    if (e === "code_wrong") return td("codeWrong", { left: Number(fields?.attemptsLeft ?? 0) });
    if (e === "code_locked") return td("codeLocked");
    if (e === "code_bad_format") return t("codeFormat");
    if (e === "collect_photos") return t("needPhotos", { min: PICKUP_MIN_PHOTOS });
    if (e === "collect_checks") return t("needChecks");
    if (e === "collect_no_address") return t("waitAddress", { name: otherName });
    if (e === "photo") return t("photoProblem", { max: MAX_UPLOAD_MB });
    if (e === "invalid_input") return t("checkDetails");
    return e === "stale_state" || e === "not_allowed" ? td("staleState") : td("sendFailed");
  };
  const run = (fn: () => Promise<{ ok: boolean; error?: string; fields?: Record<string, string> }>, done?: () => void) => {
    setError(null);
    start(async () => {
      try {
        const r = await fn();
        if (!r.ok) {
          setError(message(r.error ?? "", r.fields));
          return;
        }
        done?.();
        router.refresh();
      } catch {
        setError(td("sendFailed"));
      }
    });
  };

  if (side === "requester" && status === "ACCEPTED") {
    return (
      <div ref={typed} className="flex flex-col gap-4" aria-live="polite">
        {error ? <Alert>{error}</Alert> : null}
        {editing ? (
          <form className="flex flex-col gap-4" onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            run(() => setPickupDetails({ dealId, name: String(f.get("name")), phone: String(f.get("phone")), address: String(f.get("address")), permission: f.get("permission") === "on" }), () => setEditing(false));
          }}>
            <p className="text-sm text-muted">{t("detailsHint", { name: otherName })}</p>
            <Field label={t("giverName")} htmlFor="gname"><Input id="gname" name="name" required minLength={2} maxLength={60} defaultValue={pickup.giverName ?? ""} autoComplete="off" /></Field>
            <Field label={t("giverPhone")} htmlFor="gphone" hint={t("giverPhoneHint")}><Input id="gphone" name="phone" type="tel" inputMode="tel" required placeholder="+1 408 555 0100" defaultValue={pickup.giverPhone ?? ""} autoComplete="off" /></Field>
            <Field label={t("address")} htmlFor="gaddr"><Textarea id="gaddr" name="address" required minLength={8} maxLength={300} defaultValue={pickup.address ?? ""} autoComplete="off" /></Field>
            <Checkbox name="permission" required label={t("permission")} />
            <Button type="submit" size="full" disabled={pending}>{t("saveDetails")}</Button>
          </form>
        ) : (
          <>
            <div className="text-sm"><p className="font-semibold">{pickup.giverName}, {pickup.giverPhone}</p><p className="whitespace-pre-line text-muted">{pickup.address}</p></div>
            <Button variant="ghost" className="self-start" onClick={() => setEditing(true)}>{t("editDetails")}</Button>
          </>
        )}
        {pickup.address ? (
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <h3 className="text-base">{t("codeTitle", { name: pickup.giverName ?? "" })}</h3>
            {code ? <p className="rounded-lg bg-surface-2 py-4 text-center text-3xl font-extrabold tabular-nums tracking-[0.12em]" data-testid="pickup-code">{code}</p> : (
              <Button variant="secondary" disabled={pending} onClick={() => run(async () => { const r = await getPickupCode({ dealId }); if (r.ok) setCode(r.data.code); return r; })}>{t("showCode")}</Button>
            )}
            <p className="text-sm text-muted">{t("codeHint", { name: otherName })}</p>
          </div>
        ) : null}
      </div>
    );
  }

  if (side === "traveller" && status === "ACCEPTED") {
    if (!pickup.address) return <p className="text-sm text-muted">{t("waitAddress", { name: otherName })}</p>;
    return (
      <div ref={typed} className="flex flex-col gap-6" aria-live="polite">
        <div className="text-sm">
          <p className="font-semibold">{pickup.giverName}</p>
          <p className="whitespace-pre-line">{pickup.address}</p>
          <p className="mt-1 flex flex-wrap gap-x-5">
            <a className="flex min-h-11 items-center underline decoration-control underline-offset-4" href={`tel:${pickup.giverPhone}`}>{pickup.giverPhone}</a>
            <a className="flex min-h-11 items-center underline decoration-control underline-offset-4" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pickup.address)}`} target="_blank" rel="noreferrer">{t("directions")}</a>
          </p>
        </div>
        <Alert><strong className="font-semibold">{t("warnTitle")}</strong> {t("warn")}</Alert>
        <div>
          <h3 className="text-base">{t("insideTitle")}</h3>
          <ItemList items={pickup.items} totalLabel={t("declared")} />
        </div>

        <form className="flex flex-col gap-5" onSubmit={(e) => {
          e.preventDefault();
          const code_ = String(new FormData(e.currentTarget).get("code") ?? "");
          run(() => collectItem({ dealId, checks, code: code_ }));
        }}>
          <fieldset className="flex flex-col">
            <legend className="mb-1 text-base font-extrabold">{t("checksTitle")}</legend>
            {PICKUP_CHECKS.map((c) => <Checkbox key={c} checked={Boolean(checks[c])} onChange={(e) => setChecks((p) => ({ ...p, [c]: e.target.checked }))} label={t(`check_${c}`)} />)}
          </fieldset>
          <div className="flex flex-col gap-2">
            <h3 className="text-base">{t("photosTitle")}</h3>
            <p className="text-sm text-muted">{t("photosHint", { min: PICKUP_MIN_PHOTOS })}</p>
            <p className="text-sm font-semibold" data-testid="photo-count">{t("photosCount", { count: pickup.photos, min: PICKUP_MIN_PHOTOS })}</p>
            {pickup.photos < PICKUP_MAX_PHOTOS ? (
              <label className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg bg-surface-2 px-4 text-sm font-semibold hover:bg-line">
                <CameraIcon width={20} height={20} />{pending ? td("uploading") : t("addPhoto")}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={pending} data-testid="pickup-photo" onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  e.target.value = "";
                  run(async () => {
                    const ready = await prepareUpload(f, { pdf: false });
                    if ("problem" in ready) return { ok: false, error: "photo" };
                    const fd = new FormData();
                    fd.set("dealId", dealId);
                    fd.set("file", ready.file);
                    return addPickupPhoto(fd);
                  });
                }} />
              </label>
            ) : null}
          </div>
          <Field label={t("enterCode", { name: pickup.giverName ?? "" })} htmlFor="pcode" hint={t("enterCodeHint")}>
            <Input id="pcode" name="code" inputMode="numeric" autoComplete="off" pattern="\d{3} ?\d{3}" maxLength={7} required className="text-center text-xl font-extrabold tabular-nums tracking-[0.2em]" />
          </Field>
          {error ? <Alert>{error}</Alert> : null}
          <Button type="submit" size="full" disabled={pending}>{t("collect")}</Button>
        </form>

        <div className="border-t border-line pt-4">
          {refusing ? (
            <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const reason = String(new FormData(e.currentTarget).get("reason")); run(() => refuseItem({ dealId, reason })); }}>
              <p className="text-sm">{t("refuseHint")}</p>
              <Field label={t("refuseWhy")} htmlFor="why"><Select id="why" name="reason" defaultValue="not_as_listed">{REFUSE_REASONS.map((r) => <option key={r} value={r}>{t(`refuse_${r}`)}</option>)}</Select></Field>
              <Button type="submit" variant="ink" disabled={pending}>{t("refuseConfirm")}</Button>
            </form>
          ) : <Button variant="danger" onClick={() => setRefusing(true)}>{t("refuse")}</Button>}
        </div>
      </div>
    );
  }

  if (status === "PURCHASED") {
    if (side === "traveller") {
      return (
        <div className="flex flex-col gap-3">
          {error ? <Alert>{error}</Alert> : null}
          {pickup.returnRequested ? <Alert tone="info">{t("returnWait", { name: otherName })}</Alert> : <Button variant="danger" className="self-start" disabled={pending} onClick={() => run(() => requestReturn({ dealId }))}>{t("giveBack")}</Button>}
        </div>
      );
    }
    if (pickup.returnRequested) {
      return (
        <div className="flex flex-col gap-3">
          {error ? <Alert>{error}</Alert> : null}
          <p className="text-sm">{t("returnAsk", { name: otherName })}</p>
          <Button size="full" disabled={pending} onClick={() => run(() => confirmReturn({ dealId }))}>{t("returnConfirm")}</Button>
        </div>
      );
    }
  }
  return null;
}
