import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { cookies } from "next/headers";
import { ChevronRightIcon } from "@/components/laao/icons";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { SettingsForm, SignOutButton } from "./settings-form";

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  await requireViewer();
  const [t, ta, tl, tn] = await Promise.all([getTranslations("settings"), getTranslations("auth"), getTranslations("legal"), getTranslations("nav")]);
  const theme = (await cookies()).get("theme")?.value ?? "system";
  const locale = await getLocale();
  const links = [
    { href: "/guide", label: tn("guide") },
    { href: "/settings/notifications", label: t("notifications") },
    { href: "/settings/privacy", label: t("privacy") },
    { href: "/legal", label: tl("index") },
  ];
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl">{t("title")}</h1>
      <SettingsForm locale={locale === "hi" ? "hi" : "en"} theme={theme === "light" || theme === "dark" ? theme : "system"} />
      <ul>
        {links.map((l) => <li key={l.href}><Link href={l.href} className="flex min-h-13 items-center justify-between border-b border-line text-base font-semibold">{l.label}<ChevronRightIcon className="text-muted" /></Link></li>)}
      </ul>
      <SignOutButton label={ta("signOut")} />
    </div>
  );
}
