import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { LanguageLink } from "./language-link";

/** The menu for people who aren't signed in. */
export function PublicBar({ children, label }: { children?: ReactNode; label?: string }) {
  return (
    <header className="bar justify-between max-lg:gap-2">
      <Link href="/" className="logo">Laao</Link>
      <div className="flex items-center gap-2 max-sm:[&_.go]:text-sm lg:gap-8">
        <LanguageLink />
        {children ? <nav aria-label={label} className="flex items-center gap-2 lg:gap-8">{children}</nav> : null}
      </div>
    </header>
  );
}
