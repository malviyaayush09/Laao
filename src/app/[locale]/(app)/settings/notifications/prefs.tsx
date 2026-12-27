"use client";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { setNotificationPref } from "@/server/actions/social";

interface Grid { event: string; label: string; channels: { channel: string; label: string; enabled: boolean }[] }

export function PrefsTable({ grid }: { grid: Grid[] }) {
  const [, start] = useTransition();
  return (
    <div className="lines w-full">
      {grid.map((row) => (
        <fieldset key={row.event} aria-label={row.label} className="flex flex-wrap items-center gap-x-8 gap-y-1 py-3">
          <p aria-hidden className="min-w-56 flex-1 font-semibold">{row.label}</p>
          <div className="flex flex-wrap gap-x-7">
            {row.channels.map((c) => (
              <label key={c.channel} className="flex min-h-11 cursor-pointer items-center gap-2.5">
                <input type="checkbox" defaultChecked={c.enabled} className="tick"
                  onChange={(e) => start(async () => { await setNotificationPref({ event: row.event, channel: c.channel, enabled: e.target.checked }); })} />
                {c.label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Web push opt-in for this device (VAPID; free). Hidden when VAPID keys aren't configured. */
export function PushToggle({ vapidKey }: { vapidKey: string }) {
  const t = useTranslations("notifications");
  const initial = useSyncExternalStore(
    () => () => {},
    () => (!("Notification" in window) || !("serviceWorker" in navigator) ? "unknown" : Notification.permission === "denied" ? "blocked" : Notification.permission === "granted" ? "on" : "off"),
    () => "unknown",
  );
  const [override, setState] = useState<"on" | "off" | "blocked" | null>(null);
  const state = override ?? initial;
  if (!vapidKey || state === "unknown") return null;
  if (state === "blocked") return <Alert>{t("pushBlocked")}</Alert>;
  if (state === "on") return <Alert tone="ok">{t("pushOn")}</Alert>;
  return (
    <Button variant="secondary" onClick={async () => {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setState(perm === "denied" ? "blocked" : "off"); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidKey) });
      await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      setState("on");
    }}>{t("enablePush")}</Button>
  );
}
