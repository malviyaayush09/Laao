import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "@/components/laao/icons";
import { Alert } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { requireViewer } from "@/server/auth";
import { userClient } from "@/server/db/clients";
import { isUnlocked } from "@/server/deals/machine";
import { sideOf } from "@/server/deals/service";
import { profilesById } from "@/server/queries";
import { Chat } from "./chat";

export default async function ChatPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const viewer = await requireViewer();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await userClient();
  const { data: deal } = await db.from("deals").select("*").eq("id", id).maybeSingle();
  if (!deal) notFound();
  const side = sideOf(deal, viewer.id);
  if (!side) notFound();
  const [t, tc] = await Promise.all([getTranslations("chat"), getTranslations("common")]);
  const other = side === "traveller" ? deal.requester_id : deal.traveller_id;
  const people = await profilesById([other]);
  const { data: req } = deal.request_id ? await db.from("requests").select("title").eq("id", deal.request_id).maybeSingle() : { data: null };
  if (!isUnlocked(deal.status)) {
    return <Alert tone="info">{t("locked")} <Link href={`/deals/${id}`} className="underline">{tc("back")}</Link></Alert>;
  }
  const { data: messages } = await db.from("messages").select("*").eq("deal_id", id).order("created_at").limit(200);
  const { data: blocked } = await db.from("blocks").select("blocked_id").eq("blocker_id", viewer.id).eq("blocked_id", other ?? "").maybeSingle();
  return (
    <div data-fullscreen className="-mt-4 flex h-dvh flex-col lg:-mt-8">
      <header className="-mx-4 flex min-h-16 items-center gap-2 border-b border-line px-2 lg:mx-0">
        <Link href={`/deals/${id}`} className="flex size-11 shrink-0 items-center justify-center" aria-label={tc("back")}><ArrowLeftIcon /></Link>
        <div className="min-w-0">
          <h1 className="truncate text-base">{(other && people.get(other)?.display_name) || "—"}</h1>
          <p className="truncate text-xs text-muted">{req?.title ?? ""}</p>
        </div>
      </header>
      <Chat dealId={id} me={viewer.id} otherId={other} initial={messages ?? []} blocked={Boolean(blocked)} />
    </div>
  );
}
