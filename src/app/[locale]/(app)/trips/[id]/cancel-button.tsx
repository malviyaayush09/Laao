"use client";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { cancelTrip } from "@/server/actions/trips";
import { cancelRequest } from "@/server/actions/requests";

export function CancelPostButton({ kind, id, label }: { kind: "trip" | "request"; id: string; label: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button variant="alarm" className="self-start" disabled={pending} onClick={() => start(async () => {
      if (kind === "trip") await cancelTrip({ tripId: id });
      else await cancelRequest({ requestId: id });
      router.refresh();
    })}>
      {label}
    </Button>
  );
}
