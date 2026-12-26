"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { useRouter } from "@/i18n/navigation";
import { settle } from "@/lib/settle";
import { joinCircle } from "@/server/actions/social";

export function JoinButton({ code, label }: { code: string; label: string }) {
  const tc = useTranslations("common");
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  return (
    <>
      {failed ? <Alert>{tc("error")}</Alert> : null}
      <Button size="full" disabled={pending} onClick={() => {
        setFailed(false);
        start(async () => {
          const r = await settle(joinCircle({ code }));
          if (r.ok) router.push("/circles");
          else setFailed(true);
        });
      }}>{label}</Button>
    </>
  );
}
