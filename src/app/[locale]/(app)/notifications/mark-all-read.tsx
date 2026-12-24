"use client";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { markAllNotificationsRead } from "@/server/actions/social";

export function MarkAllRead({ label }: { label: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return <Button variant="ghost" size="sm" disabled={pending} onClick={() => start(async () => { await markAllNotificationsRead(); router.refresh(); })}>{label}</Button>;
}
