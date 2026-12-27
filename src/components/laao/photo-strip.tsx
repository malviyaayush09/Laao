"use client";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { useRouter } from "@/i18n/navigation";
import { MAX_UPLOAD_MB, sendRequestPhotos } from "@/lib/request-photos";
import { settle } from "@/lib/settle";
import { MAX_REQUEST_PHOTOS } from "@/lib/upload";
import { removeRequestPhoto } from "@/server/actions/requests";

const ACCEPT = "image/jpeg,image/png,image/webp";

/** The button that opens the phone's photo picker. */
function Pick({ label, disabled, onPick }: { label: string; disabled?: boolean; onPick: (files: File[]) => void }) {
  return (
    <label className={`word cursor-pointer self-start focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-ink ${disabled ? "opacity-60" : ""}`}>
      {label}
      <input type="file" accept={ACCEPT} multiple disabled={disabled} className="sr-only" onChange={(e) => {
        const files = [...(e.target.files ?? [])];
        e.target.value = ""; // so the same photo can be picked again
        if (files.length) onPick(files);
      }} />
    </label>
  );
}

/** Photos of the thing asked for. The person who posted it can add and remove them while it's still open. */
export function PhotoStrip({ requestId, photos, canEdit, failedBefore = false }: { requestId: string; photos: { id: string; url: string }[]; canEdit: boolean; failedBefore?: boolean }) {
  const t = useTranslations("photos");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(failedBefore ? t("someFailed") : null);
  const room = MAX_REQUEST_PHOTOS - photos.length;
  if (!photos.length && !canEdit) return null;
  return (
    <section aria-label={t("title")} className="flex flex-col gap-3">
      {error ? <Alert>{error}</Alert> : null}
      {photos.length ? (
        <ul className="grid max-w-(--form) grid-cols-3 gap-3">
          {photos.map((p, i) => (
            <li key={p.id} className="flex flex-col items-start gap-1">
              <a href={p.url} target="_blank" rel="noreferrer" className="w-full">
                {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                <img src={p.url} alt={t("alt", { n: i + 1 })} className="aspect-square w-full rounded-photo object-cover" loading="lazy" />
              </a>
              {canEdit ? <Button variant="alarm" className="text-sm" aria-label={t("removeN", { n: i + 1 })} disabled={pending} onClick={() => start(async () => {
                setError(null);
                if ((await settle(removeRequestPhoto({ requestId, photoId: p.id }))).ok) router.refresh(); else setError(t("removeFailed"));
              })}>{t("remove")}</Button> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {canEdit && room > 0 ? (
        <>
          <Pick label={pending ? t("sending") : t("add")} disabled={pending} onPick={(files) => start(async () => {
            setError(null);
            const r = await sendRequestPhotos(requestId, files.slice(0, room));
            if (!r.ok) setError(r.why?.problem === "too_big" ? t("tooBig", { max: MAX_UPLOAD_MB }) : r.why ? t("type") : t("failed"));
            router.refresh();
          })} />
          <p className="text-sm text-quiet">{t("hint", { max: MAX_REQUEST_PHOTOS })}</p>
        </>
      ) : null}
    </section>
  );
}

function Thumb({ file, alt }: { file: File; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the link must be made and released together
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  // eslint-disable-next-line @next/next/no-img-element -- a photo still on this phone
  return src ? <img src={src} alt={alt} className="aspect-square w-full rounded-photo object-cover" /> : <span className="aspect-square w-full" />;
}

/** The same thing before the request exists: photos wait here and are sent once it's posted. */
export function PhotoPicker({ files, onChange }: { files: File[]; onChange: (files: File[]) => void }) {
  const t = useTranslations("photos");
  const tc = useTranslations("common");
  return (
    <div role="group" aria-labelledby="ph-l" className="flex flex-col gap-2">
      <p id="ph-l" className="font-bold leading-snug">{t("title")}<span className="ml-1.5 font-medium text-quiet">({tc("optional")})</span></p>
      {files.length ? (
        <ul className="grid grid-cols-3 gap-3">
          {files.map((f, i) => (
            <li key={`${f.name}${f.size}${f.lastModified}`} className="flex flex-col items-start gap-1">
              <Thumb file={f} alt={t("alt", { n: i + 1 })} />
              <Button variant="alarm" className="text-sm" aria-label={t("removeN", { n: i + 1 })} onClick={() => onChange(files.filter((x) => x !== f))}>{t("remove")}</Button>
            </li>
          ))}
        </ul>
      ) : null}
      {files.length < MAX_REQUEST_PHOTOS ? <Pick label={t("add")} onPick={(more) => onChange([...files, ...more.filter((m) => !files.some((f) => f.name === m.name && f.size === m.size && f.lastModified === m.lastModified))].slice(0, MAX_REQUEST_PHOTOS))} /> : null}
      <p className="text-sm text-quiet">{t("hint", { max: MAX_REQUEST_PHOTOS })}</p>
    </div>
  );
}
