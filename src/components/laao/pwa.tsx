"use client";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Registers the service worker and shows a one-time install banner when the browser offers it. */
export function Pwa() {
  const t = useTranslations("pwa");
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") void navigator.serviceWorker.register("/sw.js");
    const onPrompt = (e: Event) => {
      e.preventDefault();
      if (localStorage.getItem("laao-install-dismissed")) return;
      setEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  if (!evt) return null;
  return (
    <div role="dialog" aria-label={t("install")} className="paper sheet float fixed inset-x-3 bottom-20 z-40 flex flex-col gap-3 lg:bottom-6 lg:left-auto lg:right-6 lg:w-96">
      <p className="font-bold">{t("installHint")}</p>
      <div className="acts">
        <Button onClick={async () => { await evt.prompt(); setEvt(null); }}>{t("install")}</Button>
        <Button variant="word" onClick={() => { localStorage.setItem("laao-install-dismissed", "1"); setEvt(null); }}>{t("dismiss")}</Button>
      </div>
    </div>
  );
}
