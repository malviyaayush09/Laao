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
    <div role="dialog" aria-label={t("install")} className="fixed inset-x-3 bottom-24 z-40 flex items-center gap-3 rounded-2xl border-2 border-fg/80 bg-surface p-3 shadow-lg lg:bottom-4 lg:left-auto lg:w-96">
      <p className="flex-1 text-sm">{t("installHint")}</p>
      <Button size="sm" variant="ghost" onClick={() => { localStorage.setItem("laao-install-dismissed", "1"); setEvt(null); }}>{t("dismiss")}</Button>
      <Button size="sm" onClick={async () => { await evt.prompt(); setEvt(null); }}>{t("install")}</Button>
    </div>
  );
}
