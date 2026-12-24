"use client";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { joinCircle } from "@/server/actions/social";

export function JoinButton({ code, label }: { code: string; label: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return <Button size="full" disabled={pending} onClick={() => start(async () => { const r = await joinCircle({ code }); if (r.ok) router.push("/circles"); })}>{label}</Button>;
}
