import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { successor } from "@/server/circles/rules";
import { circleMembers } from "@/server/circles/service";
import { userClient } from "@/server/db/clients";
import { profilesById } from "@/server/queries";
import { InviteLink, LeaveOrClose, RemoveMember } from "../circle-tools";

export default async function CirclePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const viewer = await requireViewer();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await userClient();
  // RLS returns nothing to people who aren't in it.
  const { data: circle } = await db.from("circles").select("id, name, description, invite_code").eq("id", id).eq("is_active", true).maybeSingle();
  if (!circle) notFound();
  const [t, tr, members] = await Promise.all([getTranslations("circles"), getTranslations("row"), circleMembers(db, id)]);
  const people = await profilesById(members.map((m) => m.userId));
  const nameOf = (userId: string) => people.get(userId)?.display_name || t("someone");
  const me = members.find((m) => m.userId === viewer.id);
  const manages = me?.role === "owner" || viewer.isAdmin;
  const next = successor(members, viewer.id);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return (
    <div className="flex flex-col gap-9">
      <header className="flex flex-col gap-2">
        <h1 className="break-words text-xl">{circle.name}</h1>
        {circle.description ? <p className="break-words">{circle.description}</p> : null}
        <p className="text-muted">{t("whatItDoes")}</p>
      </header>
      <InviteLink circleId={circle.id} name={circle.name} url={`${site}/join/${circle.invite_code}`} canChange={manages} />
      <section>
        <h2 className="text-lg">{t("members", { count: members.length })}</h2>
        <ul>
          {members.map((m) => (
            <li key={m.userId} className="border-b border-line py-1.5">
              <RemoveMember circleId={circle.id} userId={m.userId} name={nameOf(m.userId)} allowed={manages && m.userId !== viewer.id && (m.role !== "owner" || viewer.isAdmin)}>
                <Link href={`/u/${m.userId}`} className="flex min-h-12 min-w-0 flex-1 flex-col justify-center">
                  <span className="break-words font-semibold leading-snug">{nameOf(m.userId)}{m.userId === viewer.id ? ` (${t("you")})` : ""}</span>
                  <span className="text-sm text-muted">{tr("trust", { score: people.get(m.userId)?.trust_score ?? 10 })}{m.role === "owner" ? `, ${t("runsIt")}` : ""}</span>
                </Link>
              </RemoveMember>
            </li>
          ))}
        </ul>
        {members.length === 1 ? <p className="pt-3 text-sm text-muted">{t("onlyYou")}</p> : null}
      </section>
      <LeaveOrClose circleId={circle.id} canLeave={Boolean(me) && members.length > 1} canClose={manages} nextName={me?.role === "owner" && next ? nameOf(next.userId) : null} />
    </div>
  );
}
