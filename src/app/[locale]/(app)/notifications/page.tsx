import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatInstant } from "@/lib/dates";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { MarkAllRead } from "./mark-all-read";

export default async function NotificationsPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const t = await getTranslations("notifications");
  const db = await userClient();
  const { data } = await db.from("notifications").select("*").eq("user_id", viewer.id).order("created_at", { ascending: false }).limit(100);
  const items = data ?? [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl">{t("title")}</h1>
        {items.some((n) => !n.read_at) ? <MarkAllRead label={t("markAllRead")} /> : null}
      </div>
      {items.length === 0 ? <EmptyState action={<Link href="/post" className={buttonVariants({ size: "sm" })}>{(await getTranslations("nav"))("post")}</Link>}>{t("empty")}</EmptyState> : null}
      <ul className="flex flex-col gap-2">
        {items.map((n) => (
          <li key={n.id}>
            <Link href={n.link ?? "/"} className={`flex min-h-14 flex-col justify-center rounded-xl px-3 py-2 ${n.read_at ? "bg-surface" : "bg-accent-soft"}`}>
              <span className={n.read_at ? "" : "font-extrabold"}>{t(n.title_key as never, n.body_params as never)}</span>
              <span className="text-xs text-muted">{formatInstant(n.created_at)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/settings/notifications" className="text-sm underline">{t("prefsTitle")}</Link>
    </div>
  );
}
