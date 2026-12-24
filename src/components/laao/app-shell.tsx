import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { BellIcon, CompassIcon, HandshakeIcon, HomeIcon, PlusIcon, SettingsIcon, UserIcon } from "./icons";
import { NavLink } from "./nav-link";
import { Pwa } from "./pwa";

/** Bottom tab bar on mobile, sidebar from 1024 px. */
export async function AppShell({ children, unread, isAdmin }: { children: ReactNode; unread: number; isAdmin: boolean }) {
  const t = await getTranslations("nav");
  const tabs = [
    { href: "/", label: t("home"), icon: <HomeIcon />, exact: true },
    { href: "/explore", label: t("explore"), icon: <CompassIcon /> },
    { href: "/post", label: t("post"), icon: <PlusIcon />, primary: true },
    { href: "/deals", label: t("deals"), icon: <HandshakeIcon /> },
    { href: "/profile", label: t("profile"), icon: <UserIcon /> },
  ];
  return (
    <div className="lg:flex">
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:flex-col lg:gap-1 lg:border-r-2 lg:border-line lg:p-4">
        <Link href="/" className="mb-4 px-3 text-2xl font-extrabold text-accent">Laao</Link>
        <nav aria-label={t("primary")} className="flex flex-col gap-1">
          {tabs.map((tab) => (
            <NavLink key={tab.href} href={tab.href} exact={tab.exact} className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-extrabold hover:bg-surface-2" activeClassName="bg-accent-soft">
              {tab.icon}
              {tab.label}
            </NavLink>
          ))}
          <NavLink href="/notifications" className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-extrabold hover:bg-surface-2" activeClassName="bg-accent-soft">
            <BellIcon />
            {t("notifications")}
            {unread > 0 ? <span className="ml-auto rounded-full bg-accent px-2 text-xs text-accent-fg">{unread}</span> : null}
          </NavLink>
          <NavLink href="/settings" className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-extrabold hover:bg-surface-2" activeClassName="bg-accent-soft">
            <SettingsIcon />
            {t("settings")}
          </NavLink>
          {isAdmin ? (
            <NavLink href="/admin" className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-extrabold hover:bg-surface-2" activeClassName="bg-accent-soft">
              {t("admin")}
            </NavLink>
          ) : null}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b-2 border-line bg-bg/95 px-4 backdrop-blur lg:hidden">
          <Link href="/" className="text-xl font-extrabold text-accent">Laao</Link>
          <Link href="/notifications" className="relative flex size-11 items-center justify-center rounded-full hover:bg-surface-2" aria-label={unread > 0 ? `${t("notifications")} (${unread})` : t("notifications")}>
            <BellIcon />
            {unread > 0 ? <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-accent" aria-hidden /> : null}
          </Link>
        </header>
        <main id="main" className="mx-auto w-full max-w-2xl px-4 pb-28 pt-4 lg:pb-10">{children}</main>
        <Pwa />
      </div>

      <nav aria-label={t("primary")} className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto flex max-w-2xl justify-around">
          {tabs.map((tab) => (
            <li key={tab.href} className="flex-1">
              <NavLink
                href={tab.href}
                exact={tab.exact}
                className={tab.primary ? "mx-auto -mt-4 flex size-14 flex-col items-center justify-center rounded-full bg-accent text-accent-fg shadow-lg" : "flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-extrabold text-muted"}
                activeClassName={tab.primary ? "" : "text-accent"}
              >
                {tab.icon}
                <span className={tab.primary ? "sr-only" : ""}>{tab.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
