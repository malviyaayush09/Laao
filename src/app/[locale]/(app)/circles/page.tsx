import { getTranslations, setRequestLocale } from "next-intl/server";
import { Case } from "@/components/laao/case";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { CreateCircleForm } from "./create-circle-form";

export default async function CirclesPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const viewer = await requireViewer();
  const [t, db] = await Promise.all([getTranslations("circles"), userClient()]);
  const { data: memberships } = await db.from("circle_members").select("circle_id, role").eq("user_id", viewer.id).order("joined_at").limit(100);
  const { data: open } = await db.from("circles").select("id, name").in("id", (memberships ?? []).map((m) => m.circle_id)).eq("is_active", true);
  const mine = (memberships ?? []).flatMap((m) => (open ?? []).filter((c) => c.id === m.circle_id).map((c) => ({ ...c, runs: m.role === "owner" })));
  const ids = mine.map((c) => c.id);
  const counts = new Map(await Promise.all(ids.map(async (id) => [id, (await db.from("circle_members").select("user_id", { count: "exact", head: true }).eq("circle_id", id)).count ?? 1] as const)));
  return (
    <div className="duo">
      <Case inner="flex flex-col gap-6">
        <header>
          <h1 className="title">{t("title")}</h1>
          <p className="mt-3 max-w-(--measure) text-lg">{t("intro")}</p>
        </header>
        <section>
          <h2 className="head mb-3">{t("yours")}</h2>
          {ids.length === 0 ? <p className="name max-w-[40ch]">{t("none")}</p> : (
            <ul className="lines">
              {mine.map((c) => (
                <li key={c.id}>
                  <Link href={`/circles/${c.id}`} className="block py-3 hover:underline">
                    <span className="name block">{c.name}</span>
                    <span className="block text-quiet">{t("members", { count: counts.get(c.id) ?? 1 })}{c.runs ? `, ${t("youRunIt")}` : ""}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </Case>
      <aside><CreateCircleForm /></aside>
    </div>
  );
}
