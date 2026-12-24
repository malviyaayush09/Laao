"use client";
import { useTranslations } from "next-intl";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { formatInstant } from "@/lib/dates";
import { browserClient } from "@/lib/supabase/browser";
import { chatImageUrls, markChatRead, sendChatImage, sendMessage } from "@/server/actions/deals";
import { blockUser, report } from "@/server/actions/social";
import type { Tables } from "@/server/db/types";

type Msg = Tables<"messages">;
const nowIso = () => new Date().toISOString();
const QUICK = ["quick_bought", "quick_landed", "quick_meet"] as const;
const WARN: Record<string, string> = {
  advance_payment: "warnAdvance", third_party_account: "warnThirdParty", upi_handle: "warnUpi", phone_number: "warnPhone",
  lookalike_link: "warnLink", off_platform: "warnOffPlatform",
};

export function Chat({ dealId, me, otherId, initial, blocked }: { dealId: string; me: string; otherId: string | null; initial: Msg[]; blocked: boolean }) {
  const t = useTranslations("chat");
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [optimistic, addOptimistic] = useOptimistic(messages, (state, m: Msg) => [...state, m]);
  const [text, setText] = useState("");
  const [images, setImages] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(blocked ? t("blocked") : null);
  const [reportOpen, setReportOpen] = useState(false);
  const [, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  const tmpSeq = useRef(0);

  // Realtime: new messages and read receipts (RLS limits rows to deal parties).
  useEffect(() => {
    const sb = browserClient();
    const ch = sb.channel(`deal:${dealId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${dealId}` }, (p) => {
        setMessages((prev) => (prev.some((m) => m.id === (p.new as Msg).id) ? prev : [...prev, p.new as Msg]));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `deal_id=eq.${dealId}` }, (p) => {
        setMessages((prev) => prev.map((m) => (m.id === (p.new as Msg).id ? (p.new as Msg) : m)));
      })
      .subscribe();
    // Fallback poll every 5 s in case Realtime is unavailable on the network.
    const poll = setInterval(async () => {
      const { data } = await sb.from("messages").select("*").eq("deal_id", dealId).order("created_at").limit(200);
      if (data) setMessages(data);
    }, 5000);
    return () => { void sb.removeChannel(ch); clearInterval(poll); };
  }, [dealId]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
    if (messages.some((m) => m.sender_id !== me && !m.read_at)) void markChatRead({ dealId });
    const paths = messages.map((m) => m.image_path).filter((p): p is string => Boolean(p) && !images[p as string]);
    if (paths.length) void chatImageUrls({ dealId, paths }).then((r) => r.ok && setImages((prev) => ({ ...prev, ...r.data })));
  }, [messages, me, dealId, images]);

  function send(body?: string, quickReplyKey?: (typeof QUICK)[number]) {
    if (!body?.trim() && !quickReplyKey) return;
    const temp: Msg = {
      id: `tmp-${++tmpSeq.current}`, deal_id: dealId, sender_id: me, body: body ?? null, image_path: null, quick_reply_key: quickReplyKey ?? null,
      safety_flags: [], read_at: null, created_at: nowIso(),
    };
    setText("");
    start(async () => {
      addOptimistic(temp);
      const r = await sendMessage({ dealId, body: body || undefined, quickReplyKey });
      if (!r.ok) setNotice(r.error === "blocked" ? t("blocked") : t("locked"));
      const { data } = await browserClient().from("messages").select("*").eq("deal_id", dealId).order("created_at").limit(200);
      if (data) setMessages(data);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {notice ? <Alert>{notice}</Alert> : null}
      <ol className="flex min-h-[50dvh] flex-col gap-2" aria-live="polite" aria-label={t("title")}>
        {optimistic.length === 0 ? <li className="text-muted">{t("empty")}</li> : null}
        {optimistic.map((m) => {
          const mine = m.sender_id === me;
          return (
            <li key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 ${mine ? "self-end bg-accent text-accent-fg" : "self-start bg-surface-2"}`}>
              {!mine && m.safety_flags.length ? (
                <p role="alert" className="mb-1 rounded-lg bg-warn-soft p-2 text-sm font-extrabold text-fg">{m.safety_flags.map((f) => t(WARN[f] as never)).join(" ")}</p>
              ) : null}
              {m.quick_reply_key ? <p className="font-extrabold">{t(m.quick_reply_key as never)}</p> : null}
              {m.body ? <p className="whitespace-pre-wrap break-words">{m.body}</p> : null}
              {m.image_path && images[m.image_path] ? (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, sized by CSS
                <img src={images[m.image_path]} alt="" className="mt-1 max-h-64 rounded-lg" loading="lazy" />
              ) : null}
              <p className={`mt-0.5 text-xs ${mine ? "text-accent-fg/80" : "text-muted"}`}>
                {formatInstant(m.created_at)}{mine && m.read_at ? ` · ${t("read")}` : ""}
              </p>
            </li>
          );
        })}
      </ol>
      <div ref={end} />
      <div className="flex flex-wrap gap-2">
        {QUICK.map((q) => <Button key={q} variant="secondary" size="sm" onClick={() => send(undefined, q)}>{t(q)}</Button>)}
      </div>
      <form className="sticky bottom-20 flex gap-2 bg-bg py-2 lg:bottom-0" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <label htmlFor="msg" className="sr-only">{t("placeholder")}</label>
        <input id="msg" className="min-h-11 flex-1 rounded-xl border-2 border-line bg-surface px-3 text-base" placeholder={t("placeholder")} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
        <label className="flex size-11 cursor-pointer items-center justify-center rounded-xl border-2 border-line" title={t("attach")}>
          <span className="sr-only">{t("attach")}</span>
          <span aria-hidden>📷</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const fd = new FormData();
            fd.set("dealId", dealId);
            fd.set("file", f);
            start(async () => { await sendChatImage(fd); });
          }} />
        </label>
        <Button type="submit" disabled={!text.trim()}>{t("send")}</Button>
      </form>
      {otherId ? (
        <div className="flex gap-2 text-sm">
          {reportOpen ? (
            <form className="flex flex-1 gap-2" onSubmit={(e) => {
              e.preventDefault();
              const reason = new FormData(e.currentTarget).get("reason") as "scam";
              start(async () => { await report({ targetKind: "deal", targetId: dealId, reason }); setNotice(t("reported")); setReportOpen(false); });
            }}>
              <label htmlFor="reason" className="sr-only">{t("reportReason")}</label>
              <Select id="reason" name="reason" defaultValue="scam">
                {(["scam", "harassment", "prohibited_item", "fake", "spam", "other"] as const).map((r) => <option key={r} value={r}>{t(`reason_${r}`)}</option>)}
              </Select>
              <Button type="submit" size="sm">{t("report")}</Button>
            </form>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setReportOpen(true)}>{t("report")}</Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => start(async () => { await blockUser({ userId: otherId }); setNotice(t("blocked")); })}>{t("block")}</Button>
        </div>
      ) : null}
    </div>
  );
}
