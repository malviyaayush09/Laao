import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { AdminIcon, BellIcon, DealsIcon, ExploreIcon, HelpIcon, HomeIcon, PostIcon, ProfileIcon, SettingsIcon } from "./icons";
import { NavLink } from "./nav-link";
import { Pwa } from "./pwa";

const side = "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-fg";
const sideActive = "bg-surface-2 text-fg";

/** Bottom tab bar on phones, sidebar from 1024 px. */
export async function AppShell({ children, unread, isAdmin }: { children: ReactNode; unread: number; isAdmin: boolean }) {
  const t = await getTranslations("nav");
  const tabs = [
    { href: "/", label: t("home"), icon: <HomeIcon />, exact: true },
    { href: "/explore", label: t("explore"), icon: <ExploreIcon /> },
    { href: "/post", label: t("post"), icon: <PostIcon /> },
    { href: "/deals", label: t("deals"), icon: <DealsIcon /> },
    { href: "/profile", label: t("profile"), icon: <ProfileIcon /> },
  ];
  const badge = unread > 0 ? <span className="ml-auto rounded bg-fg px-1.5 text-xs text-bg tabular-nums">{unread}</span> : null;
  return (
    <div className="mx-auto max-w-[76rem] lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-5">
        <Link href="/" className="mb-6 px-3 text-xl font-extrabold tracking-tight">Laao</Link>
        <nav aria-label={t("primary")} className="flex flex-1 flex-col gap-0.5">
          {tabs.map((tab) => <NavLink key={tab.href} href={tab.href} exact={tab.exact} className={side} activeClassName={sideActive}>{tab.icon}{tab.label}</NavLink>)}
          <span className="flex-1" />
          <NavLink href="/guide" className={side} activeClassName={sideActive}><HelpIcon />{t("guide")}</NavLink>
          <NavLink href="/notifications" className={side} activeClassName={sideActive}><BellIcon />{t("notifications")}{badge}</NavLink>
          <NavLink href="/settings" className={side} activeClassName={sideActive}><SettingsIcon />{t("settings")}</NavLink>
          {isAdmin ? <NavLink href="/admin" className={side} activeClassName={sideActive}><AdminIcon />{t("admin")}</NavLink> : null}
        </nav>
      </aside>

      <div className="min-w-0">
        <header className="tabbar flex h-14 items-center justify-between px-4 lg:hidden">
          <Link href="/" className="flex min-h-11 items-center text-lg font-extrabold tracking-tight">Laao</Link>
          <Link href="/guide" className="ml-auto flex size-11 items-center justify-center" aria-label={t("guide")}><HelpIcon /></Link>
          <Link href="/notifications" className="relative -mr-2.5 flex size-11 items-center justify-center" aria-label={unread > 0 ? `${t("notifications")} (${unread})` : t("notifications")}>
            <BellIcon />
            {unread > 0 ? <span className="absolute right-1 top-1 min-w-4.5 rounded-full bg-fg px-1 text-center text-[11px] font-semibold leading-[18px] text-bg" aria-hidden>{unread > 9 ? "9+" : unread}</span> : null}
          </Link>
        </header>
        <main id="main" className="px-4 pb-28 pt-4 lg:px-8 lg:pb-16 lg:pt-8">{children}</main>
        <Pwa />
      </div>

      <nav aria-label={t("primary")} className="tabbar fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="grid grid-cols-5">
          {tabs.map((tab) => (
            <li key={tab.href}>
              <NavLink href={tab.href} exact={tab.exact} className="flex min-h-15 flex-col items-center justify-center gap-0.5 border-t-2 border-transparent text-xs text-muted" activeClassName="border-fg font-semibold text-fg">
                {tab.icon}{tab.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
