import "server-only";
import { serviceClient } from "@/server/db/clients";
import { email, push, whatsapp } from "@/server/providers";
import { channelsFor, type NotificationEvent } from "./events";
import { renderText } from "./render";

export interface NotifyInput {
  userId: string;
  event: NotificationEvent;
  params: Record<string, string | number>;
  link: string;
  /** Same key twice for the same user → delivered once. */
  dedupeKey: string;
}

/** Names and titles are typed by people, so they never go into an email as markup. */
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Tells everyone with the admin role that something is waiting in Moderation. */
export async function notifyAdmins(title: string, dedupeKey: string): Promise<void> {
  const { data } = await serviceClient().from("user_roles").select("user_id").eq("role", "admin").limit(20);
  await Promise.all((data ?? []).map((a) => notify({ userId: a.user_id, event: "admin_review", params: { title }, link: "/admin/moderation", dedupeKey })));
}

/** Writes the in-app notification (deduped) and fans out to the user's channels. Never throws. */
export async function notify(n: NotifyInput): Promise<void> {
  try {
    const db = serviceClient();
    const { data: row, error } = await db.from("notifications").insert({
      user_id: n.userId, event: n.event, title_key: n.event, body_params: n.params as never, link: n.link, dedupe_key: n.dedupeKey,
    }).select("id").maybeSingle();
    if (error) {
      if (error.code === "23505") return; // duplicate → already notified
      throw error;
    }
    if (!row) return;

    const [{ data: prefs }, { data: profile }, { data: contacts }] = await Promise.all([
      db.from("notification_prefs").select("event, channel, enabled").eq("user_id", n.userId),
      db.from("profiles").select("locale").eq("id", n.userId).maybeSingle(),
      db.from("profile_contacts").select("email, whatsapp_e164, phone_e164").eq("user_id", n.userId).maybeSingle(),
    ]);
    const locale = profile?.locale === "hi" ? "hi" : "en";
    const text = await renderText(locale, n.event, n.params);
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
    const url = `${site}${locale === "hi" ? "/hi" : ""}${n.link}`;
    const log = (channel: string, status: "sent" | "skipped" | "failed" | "gone", ref?: string, err?: string) =>
      db.from("notification_deliveries").insert({ notification_id: row.id, channel, status, provider_ref: ref ?? null, error: err ?? null });

    for (const ch of channelsFor(n.event, prefs ?? [])) {
      try {
        if (ch === "email") {
          if (!contacts?.email) { await log(ch, "skipped"); continue; }
          const r = await email().send({ to: contacts.email, subject: text, text: `${text}\n\n${url}`, html: `<p>${escapeHtml(text)}</p><p><a href="${url}">Open Laao</a></p>`, tag: n.event });
          await log(ch, "sent", r.id);
        } else if (ch === "push") {
          const { data: subs } = await db.from("push_subscriptions").select("*").eq("user_id", n.userId);
          for (const s of subs ?? []) {
            const res = await push().send({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, { title: "Laao", body: text, url });
            if (res === "gone") await db.from("push_subscriptions").delete().eq("id", s.id);
            await log(ch, res);
          }
        } else if (ch === "whatsapp") {
          const to = contacts?.whatsapp_e164 ?? contacts?.phone_e164;
          if (!to) { await log(ch, "skipped"); continue; }
          const r = await whatsapp().sendTemplate(to, n.event, Object.values(n.params).map(String), locale);
          await log(ch, "sent", r.id);
        }
      } catch (e) {
        await log(ch, "failed", undefined, e instanceof Error ? e.message.slice(0, 200) : "error");
      }
    }
  } catch (e) {
    console.error("[notify]", e);
  }
}
