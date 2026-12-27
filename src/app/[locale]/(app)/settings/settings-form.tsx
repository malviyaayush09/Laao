"use client";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { usePathname, useRouter } from "@/i18n/navigation";
import { signOut } from "@/server/actions/auth";
import { setPreferences } from "@/server/actions/social";

export function SettingsForm({ locale, theme }: { locale: "en" | "hi"; theme: "system" | "light" | "dark" }) {
  const t = useTranslations("settings");
  const router = useRouter();
  const pathname = usePathname();
  const [, start] = useTransition();
  return (
    <div className="flex max-w-(--form) flex-col gap-5">
      <Field label={t("language")} htmlFor="lang">
        <Select id="lang" defaultValue={locale} onChange={(e) => {
          const next = e.target.value === "hi" ? "hi" : "en";
          start(async () => { await setPreferences({ locale: next }); router.replace(pathname, { locale: next }); });
        }}>
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
        </Select>
      </Field>
      <Field label={t("theme")} htmlFor="theme">
        <Select id="theme" defaultValue={theme} onChange={(e) => {
          const v = e.target.value as "system" | "light" | "dark";
          if (v === "system") document.documentElement.removeAttribute("data-theme");
          else document.documentElement.setAttribute("data-theme", v);
          start(async () => { await setPreferences({ theme: v }); });
        }}>
          <option value="system">{t("themeSystem")}</option>
          <option value="light">{t("themeLight")}</option>
          <option value="dark">{t("themeDark")}</option>
        </Select>
      </Field>
    </div>
  );
}

export function SignOutButton({ label }: { label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <Button variant="word" disabled={pending} onClick={() => start(async () => { await signOut(); router.replace("/"); router.refresh(); })}>{label}</Button>;
}
