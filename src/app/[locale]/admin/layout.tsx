import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { AppShell } from "@/components/laao/app-shell";
import { NavLink } from "@/components/laao/nav-link";
import { requireAdmin } from "@/server/auth";
import { unreadCount } from "@/server/queries";

export default async function AdminLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireAdmin();
  const t = await getTranslations("admin");
  return (
    <AppShell unread={await unreadCount(viewer.id)} isAdmin>
      <div className="pad">
        <nav className="mb-7 flex flex-wrap gap-x-7" aria-label={t("title")}>
          <NavLink href="/admin/metrics" className="go">{t("metrics")}</NavLink>
          <NavLink href="/admin/moderation" className="go">{t("moderation")}</NavLink>
          {(["customs_rules", "duty_rates", "restricted_items", "city_aliases", "fees_config"] as const).map((tb) => (
            <NavLink key={tb} href={`/admin/config/${tb}`} className="go">{t(`table_${tb}`)}</NavLink>
          ))}
        </nav>
        {children}
      </div>
    </AppShell>
  );
}
