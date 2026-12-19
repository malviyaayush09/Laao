import webpush from "web-push";
import type { OutboxWriter, PushProvider } from "./types";

export function mockPush(outbox: OutboxWriter): PushProvider {
  return {
    async send(target, payload) {
      await outbox.write({ channel: "push", recipient: target.endpoint, subject: payload.title, body: payload.body, meta: { url: payload.url } });
      return "sent";
    },
  };
}

/** Web Push with VAPID (free, no account). */
export function vapidPush(cfg: { publicKey: string; privateKey: string; subject: string }): PushProvider {
  webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);
  return {
    async send(target, payload) {
      try {
        await webpush.sendNotification(
          { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 24 },
        );
        return "sent";
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) return "gone";
        throw e;
      }
    },
  };
}
