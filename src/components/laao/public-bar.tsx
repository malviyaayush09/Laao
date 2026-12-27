import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

/** The menu for people who aren't signed in. */
export function PublicBar({ children, label }: { children?: ReactNode; label?: string }) {
  return (
    <header className="bar justify-between">
      <Link href="/" className="logo">Laao</Link>
      {children ? <nav aria-label={label} className="flex items-center gap-4 lg:gap-8">{children}</nav> : null}
    </header>
  );
}
