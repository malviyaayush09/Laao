import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatInstant } from "@/lib/dates";
import { formatInr } from "@/lib/money";
import { serviceClient } from "@/server/db/clients";
import { problemsOf } from "@/server/deals/problem";
import { Decide } from "./decide";

/** Deals somebody stopped. Everything needed to decide is here: an admin isn't in the deal, so can't open its page. */
export async function ProblemDeals() {
  const [t, tp, td] = await Promise.all([getTranslations("admin"), getTranslations("problem"), getTranslations("deal")]);
  const db = serviceClient();
  const { data: deals } = await db.from("deals").select("*").eq("status", "DISPUTED").order("updated_at").limit(20);
  if (!deals?.length) return <p className="name">{t("noProblems")}</p>;
  const ids = deals.map((d) => d.id);
  const people = [...new Set(deals.flatMap((d) => [d.traveller_id, d.requester_id]).filter((x): x is string => Boolean(x)))];
  const [problems, { data: names }, { data: contacts }, { data: requests }, { data: receipts }, ...chats] = await Promise.all([
    problemsOf(ids),
    db.from("profiles").select("id, display_name").in("id", people),
    db.from("profile_contacts").select("user_id, email, phone_e164").in("user_id", people),
    db.from("requests").select("id, title").in("id", deals.map((d) => d.request_id).filter((x): x is string => Boolean(x))),
    db.from("receipts").select("deal_id, storage_path").in("deal_id", ids).order("created_at", { ascending: false }),
    ...ids.map((id) => db.from("messages").select("id, sender_id, body, quick_reply_key, image_path, created_at").eq("deal_id", id).order("created_at", { ascending: false }).limit(40)),
  ]);
  const paths = ids.flatMap((id) => receipts?.find((r) => r.deal_id === id)?.storage_path ?? []);
  const { data: signed } = paths.length ? await db.storage.from("receipts").createSignedUrls(paths, 600) : { data: [] };
  const nameOf = (id: string | null) => names?.find((n) => n.id === id)?.display_name || "—";
  const reach = (id: string | null) => { const c = contacts?.find((x) => x.user_id === id); return [c?.email, c?.phone_e164].filter(Boolean).join(", ") || "—"; };
  return (
    <ul className="lines">
      {deals.map((d, i) => {
        const p = problems.get(d.id);
        const receipt = signed?.find((s) => s.path?.startsWith(`${d.id}/`))?.signedUrl;
        const chat = [...(chats[i]?.data ?? [])].reverse();
        return (
          <li key={d.id} className="flex flex-col gap-3 py-6" data-testid="problem-deal">
            <h3 className="name">{requests?.find((r) => r.id === d.request_id)?.title ?? "—"}</h3>
            {p ? (
              <div>
                <p className="font-bold">{tp("saidBy", { name: nameOf(p.byUserId) })}: {tp(`reason_${p.reason}`)}</p>
                {p.details ? <p className="mt-1 max-w-(--measure) whitespace-pre-line break-words">{p.details}</p> : null}
                <p className="text-sm text-quiet">{formatInstant(p.at)}{p.fromStatus ? `, ${t("reached", { status: td(`status_${p.fromStatus}` as never) })}` : ""}</p>
              </div>
            ) : null}
            <ul className="flex flex-col gap-2">
              {([["traveller", d.traveller_id], ["requester", d.requester_id]] as const).map(([side, id]) => (
                <li key={side}>{td(side)}: {id ? <Link href={`/u/${id}`} className="word">{nameOf(id)}</Link> : "—"}<br /><span className="break-all">{reach(id)}</span></li>
              ))}
            </ul>
            <dl className="sum">
              <div><dt>{td("itemValue")}</dt><dd>{formatInr(d.item_value_paise)}</dd></div>
              <div><dt>{td("agreedReward")}</dt><dd>{formatInr(d.agreed_reward_paise)}</dd></div>
            </dl>
            {receipt ? <a href={receipt} target="_blank" rel="noreferrer" className="word self-start">{td("viewReceipt")}</a> : null}
            <details>
              <summary className="word">{t("readChat", { count: chat.length })}</summary>
              <ol className="mt-2 flex flex-col gap-2">
                {chat.map((m) => <li key={m.id} className="break-words"><b>{nameOf(m.sender_id)}</b>: {m.body ?? (m.image_path ? t("sentPhoto") : t("sentQuick"))} <time className="text-sm text-quiet">{formatInstant(m.created_at)}</time></li>)}
              </ol>
            </details>
            <Decide dealId={d.id} />
          </li>
        );
      })}
    </ul>
  );
}
