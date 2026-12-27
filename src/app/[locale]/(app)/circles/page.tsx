import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/laao/cards";
import { ChevronRightIcon } from "@/components/laao/icons";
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
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-xl">{t("title")}</h1>
        <p className="text-muted">{t("intro")}</p>
      </header>
      <section>
        <h2 className="text-lg">{t("yours")}</h2>
        {ids.length === 0 ? <EmptyState>{t("none")}</EmptyState> : (
          <ul>
            {mine.map((c) => (
              <li key={c.id} className="border-b border-line">
                <Link href={`/circles/${c.id}`} className="flex min-h-16 items-center justify-between gap-4 py-3">
                  <span className="min-w-0">
                    <span className="block break-words font-semibold leading-snug">{c.name}</span>
                    <span className="block text-sm text-muted">{t("members", { count: counts.get(c.id) ?? 1 })}{c.runs ? `, ${t("youRunIt")}` : ""}</span>
                  </span>
                  <ChevronRightIcon width={20} height={20} className="shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <CreateCircleForm />
    </div>
  );
}
