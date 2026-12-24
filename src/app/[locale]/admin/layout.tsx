import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { AppShell } from "@/components/laao/app-shell";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/server/auth";
import { unreadCount } from "@/server/queries";

export default async function AdminLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireAdmin();
  const t = await getTranslations("admin");
  return (
    <AppShell unread={await unreadCount(viewer.id)} isAdmin>
      <nav className="mb-5 flex flex-wrap gap-2 text-sm font-extrabold" aria-label={t("title")}>
        <Link href="/admin" className="rounded-full bg-surface-2 px-3 py-2">{t("title")}</Link>
        <Link href="/admin/moderation" className="rounded-full bg-surface-2 px-3 py-2">{t("moderation")}</Link>
        <Link href="/admin/metrics" className="rounded-full bg-surface-2 px-3 py-2">{t("metrics")}</Link>
        {["customs_rules", "duty_rates", "restricted_items", "city_aliases", "fees_config"].map((tb) => (
          <Link key={tb} href={`/admin/config/${tb}`} className="rounded-full bg-surface-2 px-3 py-2">{tb}</Link>
        ))}
      </nav>
      {children}
    </AppShell>
  );
}
