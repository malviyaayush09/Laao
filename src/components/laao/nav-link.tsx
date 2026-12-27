"use client";
import type { ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";

export function NavLink({ href, exact, className, label, children }: { href: string; exact?: boolean; className?: string; label?: string; children: ReactNode }) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return <Link href={href} aria-current={active ? "page" : undefined} aria-label={label} className={className}>{children}</Link>;
}
