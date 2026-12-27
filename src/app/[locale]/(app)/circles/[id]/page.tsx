import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Case } from "@/components/laao/case";
import { ReportLink } from "@/components/laao/report-link";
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
  const [trep, t, tr, members] = await Promise.all([getTranslations("report"), getTranslations("circles"), getTranslations("row"), circleMembers(db, id)]);
  const people = await profilesById(members.map((m) => m.userId));
  const nameOf = (userId: string) => people.get(userId)?.display_name || t("someone");
  const me = members.find((m) => m.userId === viewer.id);
  const manages = me?.role === "owner" || viewer.isAdmin;
  const next = successor(members, viewer.id);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return (
    <div className="duo">
      <Case inner="flex flex-col gap-8">
        <header>
          <h1 className="title">{circle.name}</h1>
          {circle.description ? <p className="mt-3 max-w-(--measure) break-words text-lg">{circle.description}</p> : null}
          <p className="mt-2 max-w-(--measure) text-quiet">{t("whatItDoes")}</p>
        </header>
        <InviteLink circleId={circle.id} name={circle.name} url={`${site}/join/${circle.invite_code}`} canChange={manages} />
      </Case>
      <aside className="flex flex-col gap-8">
        <section>
          <h2 className="head mb-3">{t("members", { count: members.length })}</h2>
          <ul className="lines">
            {members.map((m) => (
              <li key={m.userId} className="py-1.5">
                <RemoveMember circleId={circle.id} userId={m.userId} name={nameOf(m.userId)} allowed={manages && m.userId !== viewer.id && (m.role !== "owner" || viewer.isAdmin)}>
                  <Link href={`/u/${m.userId}`} className="flex min-h-12 min-w-0 flex-1 flex-col justify-center hover:underline">
                    <span className="name">{nameOf(m.userId)}{m.userId === viewer.id ? ` (${t("you")})` : ""}</span>
                    <span className="text-quiet">{tr("trust", { score: people.get(m.userId)?.trust_score ?? 10 })}{m.role === "owner" ? `, ${t("runsIt")}` : ""}</span>
                  </Link>
                </RemoveMember>
              </li>
            ))}
          </ul>
          {members.length === 1 ? <p className="pt-3 text-quiet">{t("onlyYou")}</p> : null}
        </section>
        <LeaveOrClose circleId={circle.id} canLeave={Boolean(me) && members.length > 1} canClose={manages} nextName={me?.role === "owner" && next ? nameOf(next.userId) : null} />
        {me && me.role !== "owner" ? <ReportLink kind="circle" id={circle.id} label={trep("circle")} /> : null}
      </aside>
    </div>
  );
}
