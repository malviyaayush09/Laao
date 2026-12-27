import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The open suitcase. Whatever this page is about lies inside it. `strap` runs a buckled strap behind the contents. */
export function Case({ children, strap = false, inner, className, ...props }: ComponentProps<"section"> & { children: ReactNode; strap?: boolean; inner?: string }) {
  return (
    <section className={cn("case", className)} {...props}>
      <div className={cn("lining", inner)}>
        {strap ? <span className="strap" aria-hidden /> : null}
        {children}
      </div>
    </section>
  );
}
