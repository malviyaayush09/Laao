import { getTranslations, setRequestLocale } from "next-intl/server";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { CHANNELS, defaultEnabled, PREF_GROUPS } from "@/server/notifications/events";
import { PrefsTable, PushToggle } from "./prefs";

export default async function NotificationPrefsPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const t = await getTranslations("notifications");
  const db = await userClient();
  const { data } = await db.from("notification_prefs").select("event, channel, enabled").eq("user_id", viewer.id);
  const grid = PREF_GROUPS.map((event) => ({
    event, label: t(`event_${event}`),
    channels: CHANNELS.filter((c) => c !== "inapp").map((channel) => ({
      channel, label: t(`channel_${channel}`),
      enabled: data?.find((p) => p.event === event && p.channel === channel)?.enabled ?? defaultEnabled(event, channel),
    })),
  }));
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl">{t("prefsTitle")}</h1>
      <PushToggle vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
      <PrefsTable grid={grid} />
    </div>
  );
}
