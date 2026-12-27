import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { cookies } from "next/headers";
import { Case } from "@/components/laao/case";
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
    <div className="duo">
      <Case>
        <h1 className="title mb-7">{t("title")}</h1>
        <SettingsForm locale={locale === "hi" ? "hi" : "en"} theme={theme === "light" || theme === "dark" ? theme : "system"} />
      </Case>
      <aside className="flex flex-col items-start gap-6">
        <ul className="lines w-full">
          {links.map((l) => <li key={l.href}><Link href={l.href} className="flex min-h-14 items-center text-lg font-semibold hover:text-tag">{l.label}</Link></li>)}
        </ul>
        <SignOutButton label={ta("signOut")} />
      </aside>
    </div>
  );
}
