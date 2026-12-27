import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { NavLink } from "./nav-link";
import { Pwa } from "./pwa";

/** The menu is written straight on the shell. On a phone the five main words move to a dock under the thumb. */
export async function AppShell({ children, unread, isAdmin }: { children: ReactNode; unread: number; isAdmin: boolean }) {
  const t = await getTranslations("nav");
  const words = [
    { href: "/", label: t("home"), exact: true }, { href: "/explore", label: t("explore") }, { href: "/post", label: t("post"), tag: true },
    { href: "/deals", label: t("deals") }, { href: "/profile", label: t("profile") },
  ];
  const list = (cls?: string) => (
    <ul className={cls}>
      {words.map((w) => <li key={w.href}><NavLink href={w.href} exact={w.exact} className={cn("go", w.tag && "tag")}>{w.label}</NavLink></li>)}
    </ul>
  );
  return (
    <>
      <header className="bar tabbar">
        <Link href="/" className="logo">Laao</Link>
        <nav aria-label={t("primary")} className="hidden flex-1 lg:block">{list("flex items-center gap-7")}</nav>
        <div className="ml-auto flex items-center gap-5 lg:gap-7">
          {isAdmin ? <NavLink href="/admin" className="go max-lg:hidden">{t("admin")}</NavLink> : null}
          <NavLink href="/guide" className="go">{t("guide")}</NavLink>
          <NavLink href="/settings" className="go max-lg:hidden">{t("settings")}</NavLink>
          <NavLink href="/notifications" className={cn("go", unread > 0 && "go-on")} label={unread > 0 ? `${t("notifications")} (${unread})` : t("notifications")}>
            {unread > 0 ? t("news", { count: unread }) : t("notifications")}
          </NavLink>
        </div>
      </header>
      <main id="main">{children}</main>
      <Pwa />
      <nav aria-label={t("primary")} className="dock tabbar lg:hidden">{list()}</nav>
    </>
  );
}
