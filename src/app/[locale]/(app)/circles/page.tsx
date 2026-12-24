import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { Card } from "@/components/ui/card";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { CircleTools, CreateCircleForm } from "./circle-tools";

export default async function CirclesPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const t = await getTranslations("circles");
  const db = await userClient();
  const { data: memberships } = await db.from("circle_members").select("circle_id").eq("user_id", viewer.id);
  const ids = (memberships ?? []).map((m) => m.circle_id);
  const { data: circles } = ids.length ? await db.from("circles").select("*").in("id", ids) : { data: [] };
  const { data: members } = ids.length ? await db.from("circle_members").select("circle_id").in("circle_id", ids) : { data: [] };
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl">{t("title")}</h1>
      <p className="text-muted">{t("intro")}</p>
      <h2 className="text-lg">{t("yours")}</h2>
      {(circles ?? []).length === 0 ? <EmptyState>{t("none")}</EmptyState> : null}
      {(circles ?? []).map((c) => (
        <Card key={c.id} className="flex flex-col gap-2">
          <h3 className="text-lg">{c.name}</h3>
          {c.description ? <p className="text-muted">{c.description}</p> : null}
          <p className="text-sm">{t("members", { count: (members ?? []).filter((m) => m.circle_id === c.id).length })}</p>
          <CircleTools circleId={c.id} inviteUrl={`${site}/join/${c.invite_code}`} />
        </Card>
      ))}
      {viewer.isAdmin ? <CreateCircleForm /> : null}
    </div>
  );
}
