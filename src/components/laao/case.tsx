import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The open suitcase. Whatever this page is about lies inside it. `strap` runs a buckled strap behind the contents. `scrolls` names a case that scrolls inside, so the keyboard can reach it. */
export function Case({ children, strap = false, scrolls, inner, className, ...props }: ComponentProps<"section"> & { children: ReactNode; strap?: boolean; scrolls?: string; inner?: string }) {
  return (
    <section className={cn("case", className)} {...props}>
      <div className={cn("lining", inner)} {...(scrolls ? { tabIndex: 0, role: "region", "aria-label": scrolls } : {})}>
        {strap ? <span className="strap" aria-hidden /> : null}
        {children}
      </div>
    </section>
  );
}
