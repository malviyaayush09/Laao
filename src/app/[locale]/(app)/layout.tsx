import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";
import { AppShell } from "@/components/laao/app-shell";
import { getViewer } from "@/server/auth";
import { unreadCount } from "@/server/queries";

/** Signed-in pages get the tab shell; signed-out visitors (landing) get a bare layout. */
export default async function AppLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const viewer = await getViewer();
  if (!viewer || !viewer.profile.onboarded_at) return <>{children}</>;
  return (
    <AppShell unread={await unreadCount(viewer.id)} isAdmin={viewer.isModerator}>
      {children}
    </AppShell>
  );
}
