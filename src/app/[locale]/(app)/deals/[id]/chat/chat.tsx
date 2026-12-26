"use client";
import { useTranslations } from "next-intl";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { AlertIcon, CameraIcon, SendIcon } from "@/components/laao/icons";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { formatInstant } from "@/lib/dates";
import { MAX_UPLOAD_MB, prepareUpload } from "@/lib/upload";
import { browserClient } from "@/lib/supabase/browser";
import { useKeepTyped } from "@/lib/use-keep-typed";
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
  const typed = useKeepTyped<HTMLFormElement>();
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
    let closed = false;
    const channel = sb.channel(`deal:${dealId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `deal_id=eq.${dealId}` }, (p) => {
        setMessages((prev) => (prev.some((m) => m.id === (p.new as Msg).id) ? prev : [...prev, p.new as Msg]));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `deal_id=eq.${dealId}` }, (p) => {
        setMessages((prev) => prev.map((m) => (m.id === (p.new as Msg).id ? (p.new as Msg) : m)));
      });
    // Attach the person's login before joining. Joining first counts as anonymous, and row-level security then withholds every message.
    void sb.auth.getSession().then(async ({ data }) => {
      if (closed) return;
      await sb.realtime.setAuth(data.session?.access_token ?? null);
      if (!closed) channel.subscribe();
    });
    // Fallback poll every 5 s in case Realtime is unavailable on the network.
    const poll = setInterval(async () => {
      const { data } = await sb.from("messages").select("*").eq("deal_id", dealId).order("created_at").limit(200);
      if (data) setMessages(data);
    }, 5000);
    return () => { closed = true; void sb.removeChannel(channel); clearInterval(poll); };
  }, [dealId]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
    if (messages.some((m) => m.sender_id !== me && !m.read_at)) void markChatRead({ dealId });
    const paths = messages.map((m) => m.image_path).filter((p): p is string => Boolean(p) && !images[p as string]);
    if (paths.length) void chatImageUrls({ dealId, paths }).then((r) => r.ok && setImages((prev) => ({ ...prev, ...r.data })));
  }, [messages, me, dealId, images]);

  async function refresh() {
    const { data } = await browserClient().from("messages").select("*").eq("deal_id", dealId).order("created_at").limit(200);
    if (data) setMessages(data);
  }

  function send(body?: string, quickReplyKey?: (typeof QUICK)[number]) {
    if (!body?.trim() && !quickReplyKey) return;
    const temp: Msg = {
      id: `tmp-${++tmpSeq.current}`, deal_id: dealId, sender_id: me, body: body ?? null, image_path: null, quick_reply_key: quickReplyKey ?? null,
      safety_flags: [], read_at: null, created_at: nowIso(),
    };
    setText("");
    start(async () => {
      addOptimistic(temp);
      try {
        const r = await sendMessage({ dealId, body: body || undefined, quickReplyKey });
        if (!r.ok) setNotice(r.error === "blocked" ? t("blocked") : t("locked"));
      } catch {
        setNotice(t("sendFailed"));
        if (body) setText(body); // give the message back instead of losing it
        return;
      }
      await refresh();
    });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="-mx-4 flex-1 overflow-y-auto px-4 py-4 lg:mx-0">
        {optimistic.length === 0 ? <p className="text-sm text-muted">{t("empty")}</p> : null}
        <ol className="flex flex-col gap-1.5" aria-live="polite" aria-label={t("title")}>
          {optimistic.map((m, i) => {
            const mine = m.sender_id === me;
            const newSpeaker = optimistic[i - 1]?.sender_id !== m.sender_id;
            const lastOfRun = optimistic[i + 1]?.sender_id !== m.sender_id;
            return (
              <li key={m.id} className={`flex max-w-[82%] flex-col ${mine ? "items-end self-end" : "items-start self-start"} ${newSpeaker && i > 0 ? "mt-3" : ""}`}>
                {!mine && m.safety_flags.length ? (
                  <p role="alert" className="mb-1 flex gap-2 rounded-lg bg-warn-soft px-3 py-2 text-sm font-semibold text-warn"><AlertIcon width={18} height={18} className="mt-0.5 shrink-0" />{m.safety_flags.map((f) => t(WARN[f] as never)).join(" ")}</p>
                ) : null}
                <div className={`rounded-2xl px-3.5 py-2 ${mine ? "bg-fg text-bg" : "bg-surface ring-1 ring-line"}`}>
                  {m.quick_reply_key ? <p>{t(m.quick_reply_key as never)}</p> : null}
                  {m.body ? <p className="whitespace-pre-wrap break-words">{m.body}</p> : null}
                  {m.image_path && images[m.image_path] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, sized by CSS
                    <img src={images[m.image_path]} alt="" className="my-1 max-h-64 rounded-lg" loading="lazy" />
                  ) : null}
                </div>
                {lastOfRun ? <p className="mt-1 text-xs text-muted">{formatInstant(m.created_at)}{mine && m.read_at ? `, ${t("read").toLowerCase()}` : ""}</p> : null}
              </li>
            );
          })}
        </ol>
        <div ref={end} />
      </div>

      <div className="-mx-4 border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:mx-0 lg:px-0">
        {notice ? <Alert className="mb-3">{notice}</Alert> : null}
        <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0">
          {QUICK.map((q) => <Button key={q} variant="secondary" className="shrink-0" onClick={() => send(undefined, q)}>{t(q)}</Button>)}
        </div>
        <form ref={typed} className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <label className="flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-surface-2" title={t("attach")}>
            <span className="sr-only">{t("attach")}</span>
            <CameraIcon />
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              e.target.value = ""; // so the same photo can be picked again
              setNotice(null);
              start(async () => {
                try {
                  const ready = await prepareUpload(f, { pdf: false });
                  if ("problem" in ready) {
                    setNotice(ready.problem === "too_big" ? t("photoTooBig", { size: ready.mb, max: MAX_UPLOAD_MB }) : t("photoType"));
                    return;
                  }
                  const fd = new FormData();
                  fd.set("dealId", dealId);
                  fd.set("file", ready.file);
                  const r = await sendChatImage(fd);
                  if (!r.ok) setNotice(r.error === "blocked" ? t("blocked") : t("sendFailed"));
                  else await refresh();
                } catch {
                  setNotice(t("sendFailed"));
                }
              });
            }} />
          </label>
          <label htmlFor="msg" className="sr-only">{t("placeholder")}</label>
          <Input id="msg" className="flex-1" placeholder={t("placeholder")} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" className="size-12 shrink-0 px-0" disabled={!text.trim()} aria-label={t("send")}><SendIcon /></Button>
        </form>
        {otherId ? (
          reportOpen ? (
            <form className="mt-3 flex gap-2" onSubmit={(e) => {
              e.preventDefault();
              const reason = new FormData(e.currentTarget).get("reason") as "scam";
              start(async () => { await report({ targetKind: "deal", targetId: dealId, reason }); setNotice(t("reported")); setReportOpen(false); });
            }}>
              <label htmlFor="reason" className="sr-only">{t("reportReason")}</label>
              <Select id="reason" name="reason" defaultValue="scam">
                {(["scam", "harassment", "prohibited_item", "fake", "spam", "other"] as const).map((r) => <option key={r} value={r}>{t(`reason_${r}`)}</option>)}
              </Select>
              <Button type="submit" variant="ink" className="min-h-12">{t("report")}</Button>
            </form>
          ) : (
            <div className="mt-1 flex justify-end gap-5">
              <Button variant="ghost" className="text-xs font-normal text-muted" onClick={() => setReportOpen(true)}>{t("report")}</Button>
              <Button variant="ghost" className="text-xs font-normal text-muted" onClick={() => start(async () => { await blockUser({ userId: otherId }); setNotice(t("blocked")); })}>{t("block")}</Button>
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
