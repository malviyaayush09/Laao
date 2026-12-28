"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { usePathname, useRouter } from "@/i18n/navigation";
import { signOut } from "@/server/actions/auth";
import { settle } from "@/lib/settle";
import { setPreferences } from "@/server/actions/social";

export function SettingsForm({ locale, theme }: { locale: "en" | "hi"; theme: "system" | "light" | "dark" }) {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const [, start] = useTransition();
  const [switching, setSwitching] = useState(false);
  return (
    <div className="flex max-w-(--form) flex-col gap-5">
      <Field label={t("language")} htmlFor="lang" hint={switching ? tc("loading") : undefined}>
        <Select id="lang" defaultValue={locale} aria-disabled={switching} onChange={async (e) => {
          const next = e.target.value === "hi" ? "hi" : "en";
          setSwitching(true);
          await settle(setPreferences({ locale: next }));
          // A full load, so no page fetched ahead in the old language is left behind. The address switches it even if saving failed.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
          window.location.assign(`/${next}${pathname}`);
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
