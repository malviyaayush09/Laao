import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** A raised panel. Use it only for something to act on or a sum to check; lists are rows, not cards. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-xl bg-surface p-4 ring-1 ring-line", className)} {...props} />;
}

export function Badge({ className, tone = "neutral", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "accent" | "warn" | "ok" | "sample" }) {
  const tones = {
    neutral: "bg-surface-2 text-fg",
    accent: "bg-fg text-bg",
    warn: "bg-warn-soft text-warn",
    ok: "bg-ok-soft text-ok",
    sample: "text-muted ring-1 ring-inset ring-control",
  } as const;
  return <span className={cn("inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold", tones[tone], className)} {...props} />;
}

export function Alert({ className, tone = "warn", ...props }: HTMLAttributes<HTMLDivElement> & { tone?: "warn" | "ok" | "info" }) {
  const tones = { warn: "bg-warn-soft", ok: "bg-ok-soft", info: "bg-surface-2" } as const;
  return <div role={tone === "warn" ? "alert" : "status"} className={cn("rounded-lg px-4 py-3 text-sm", tones[tone], className)} {...props} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton h-4", className)} />;
}
