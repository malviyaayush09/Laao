import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { cookies } from "next/headers";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { SettingsForm, SignOutButton } from "./settings-form";

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  await requireViewer();
  const [t, ta, tl] = await Promise.all([getTranslations("settings"), getTranslations("auth"), getTranslations("legal")]);
  const theme = (await cookies()).get("theme")?.value ?? "system";
  const locale = await getLocale();
  const links = [
    { href: "/settings/notifications", label: t("notifications") },
    { href: "/settings/privacy", label: t("privacy") },
    { href: "/legal", label: tl("index") },
  ];
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl">{t("title")}</h1>
      <SettingsForm locale={locale === "hi" ? "hi" : "en"} theme={theme === "light" || theme === "dark" ? theme : "system"} />
      <ul className="flex flex-col gap-1">
        {links.map((l) => <li key={l.href}><Link href={l.href} className="flex min-h-12 items-center rounded-xl bg-surface-2 px-4 font-extrabold">{l.label}</Link></li>)}
      </ul>
      <SignOutButton label={ta("signOut")} />
    </div>
  );
}
