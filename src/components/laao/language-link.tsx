"use client";
import { useLocale } from "next-intl";
import { usePathname } from "@/i18n/navigation";

/**
 * Names the other language, in that language, and opens this same page in it.
 * A plain link on purpose: a full load changes everything on the page at once, and the address alone is enough, because
 * the proxy remembers the choice when it sees /en or /hi. It works before JavaScript arrives, too.
 */
export function LanguageLink() {
  const other = useLocale() === "hi" ? "en" : "hi";
  const path = usePathname();
  return (
    <a href={`/${other}${path === "/" ? "" : path}`} lang={other} hrefLang={other} className="go"
      onClick={(e) => { e.currentTarget.search = window.location.search; }}>{other === "hi" ? "हिन्दी" : "English"}</a>
  );
}
