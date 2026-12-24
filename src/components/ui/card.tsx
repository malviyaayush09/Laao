import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-[var(--radius-card)] border-2 border-line bg-surface p-4", className)} {...props} />;
}

export function Badge({ className, tone = "neutral", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "accent" | "warn" | "ok" | "sample" }) {
  const tones = {
    neutral: "bg-surface-2 text-fg",
    accent: "bg-accent-soft text-fg",
    warn: "bg-warn-soft text-fg",
    ok: "bg-ok-soft text-fg",
    sample: "border border-dashed border-warn text-warn",
  } as const;
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold", tones[tone], className)} {...props} />;
}

export function Alert({ className, tone = "warn", ...props }: HTMLAttributes<HTMLDivElement> & { tone?: "warn" | "ok" | "info" }) {
  const tones = { warn: "border-warn bg-warn-soft", ok: "border-ok bg-ok-soft", info: "border-line bg-surface-2" } as const;
  return <div role={tone === "warn" ? "alert" : "status"} className={cn("rounded-xl border-l-4 p-3 text-[15px]", tones[tone], className)} {...props} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton h-4", className)} />;
}
