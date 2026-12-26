import "server-only";
import { serverEnv } from "@/server/env";
import { serviceClient } from "@/server/db/clients";
import { liveLinkPreview, mockLinkPreview } from "@/server/linkPreview/fetcher";
import { keepTestMailLocal, mockEmail, smtpEmail } from "./email";
import { frankfurterFx, mockFx } from "./fx";
import { mockPush, vapidPush } from "./push";
import type { EmailProvider, FxProvider, LinkPreviewProvider, OutboxWriter, PushProvider, WhatsAppProvider } from "./types";
import { mockWhatsApp } from "./whatsapp";

/** Mocks record what they would have sent in dev_outbox (server-only table) so tests can read it. */
const outbox: OutboxWriter = {
  async write(entry) {
    const { error } = await serviceClient().from("dev_outbox").insert({
      channel: entry.channel,
      recipient: entry.recipient,
      subject: entry.subject ?? null,
      body: entry.body,
      meta: (entry.meta ?? {}) as never,
    });
    if (error) console.error("[dev_outbox]", error.message);
  },
};

export function fx(): FxProvider {
  const env = serverEnv();
  return env.FX_PROVIDER === "frankfurter" ? frankfurterFx(env.FX_API_URL) : mockFx;
}

export function email(): EmailProvider {
  const env = serverEnv();
  if (env.EMAIL_PROVIDER === "smtp" && env.SMTP_HOST) {
    const live = smtpEmail({ host: env.SMTP_HOST, port: env.SMTP_PORT ?? 587, user: env.SMTP_USER, pass: env.SMTP_PASS, from: env.EMAIL_FROM });
    return keepTestMailLocal(live, mockEmail(outbox));
  }
  return mockEmail(outbox);
}

export function push(): PushProvider {
  const env = serverEnv();
  if (env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
    return vapidPush({ publicKey: env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT });
  }
  return mockPush(outbox);
}

export function whatsapp(): WhatsAppProvider {
  return mockWhatsApp(outbox);
}

export function linkPreview(): LinkPreviewProvider {
  return serverEnv().LINK_PREVIEW_PROVIDER === "live" ? liveLinkPreview : mockLinkPreview;
}
