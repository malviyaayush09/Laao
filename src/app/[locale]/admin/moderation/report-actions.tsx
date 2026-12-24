"use client";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { resolveReport } from "@/server/actions/admin";

export function ReportActions({ id, actionLabel, dismissLabel }: { id: string; actionLabel: string; dismissLabel: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const go = (status: "actioned" | "dismissed") => start(async () => { await resolveReport({ id, status }); router.refresh(); });
  return (
    <div className="flex gap-2">
      <Button size="sm" disabled={pending} onClick={() => go("actioned")}>{actionLabel}</Button>
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => go("dismissed")}>{dismissLabel}</Button>
    </div>
  );
}
