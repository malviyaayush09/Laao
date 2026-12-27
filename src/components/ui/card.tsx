import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** One or two words about the state of something. */
export function Badge({ className, tone = "neutral", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "warn" | "ok" | "sample" }) {
  const tones = { neutral: "", warn: "mark-alarm", ok: "mark-done", sample: "mark-line" } as const;
  return <span className={cn("mark", tones[tone], className)} {...props} />;
}

/** A note tucked into the bag. Red means stop and read; green means it worked. */
export function Alert({ className, tone = "warn", ...props }: HTMLAttributes<HTMLDivElement> & { tone?: "warn" | "ok" | "info" }) {
  const tones = { warn: "notice-alarm", ok: "notice-done", info: "" } as const;
  return <div role={tone === "warn" ? "alert" : "status"} className={cn("notice", tones[tone], className)} {...props} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton h-4", className)} />;
}
