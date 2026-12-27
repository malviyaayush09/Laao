import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { Case } from "@/components/laao/case";
import { Thing } from "@/components/laao/thing";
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
    <div className="solo">
      <Case className="strip">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6">
          <h1 className="title">{t("title")}</h1>
          {items.some((n) => !n.read_at) ? <MarkAllRead label={t("markAllRead")} /> : null}
        </div>
        {items.length === 0 ? <EmptyState art={<Thing name="parcel" asked />} action={<Link href="/post" className={buttonVariants()}>{(await getTranslations("nav"))("post")}</Link>}>{t("empty")}</EmptyState> : (
          <ul className="lines">
            {items.map((n) => (
              <li key={n.id}>
                <Link href={n.link ?? "/"} className="flex min-h-14 flex-wrap items-baseline justify-between gap-x-6 py-3 hover:underline">
                  <span className={n.read_at ? "min-w-0" : "min-w-0 font-bold"}>{n.read_at ? null : <span aria-hidden className="unread" />}{t(n.title_key as never, n.body_params as never)}</span>
                  <span className="text-sm text-quiet">{formatInstant(n.created_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link href="/settings/notifications" className="word mt-5">{t("prefsTitle")}</Link>
      </Case>
    </div>
  );
}
