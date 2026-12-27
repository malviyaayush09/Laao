"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { useRouter } from "@/i18n/navigation";
import { settle } from "@/lib/settle";
import { joinCircle } from "@/server/actions/circles";

export function JoinButton({ code, label }: { code: string; label: string }) {
  const t = useTranslations("circles");
  const tc = useTranslations("common");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <>
      {error ? <Alert>{error === "circle_full" ? t("full") : error === "invalid_invite" ? t("invalidInvite") : tc("error")}</Alert> : null}
      <Button size="full" disabled={pending} onClick={() => {
        setError(null);
        start(async () => {
          const r = await settle(joinCircle({ code }));
          if (r.ok) router.push(`/circles/${r.data.circleId}`);
          else setError(r.error);
        });
      }}>{label}</Button>
    </>
  );
}
