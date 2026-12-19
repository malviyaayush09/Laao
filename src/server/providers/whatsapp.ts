import { randomUUID } from "node:crypto";
import type { OutboxWriter, WhatsAppProvider } from "./types";

/** Phase 1: WhatsApp is mocked only. Live Meta Cloud API arrives in Phase 2. */
export function mockWhatsApp(outbox: OutboxWriter): WhatsAppProvider {
  return {
    async sendTemplate(to, template, params, lang) {
      await outbox.write({ channel: "whatsapp", recipient: to, subject: template, body: params.join(" | "), meta: { lang } });
      return { id: `mock_${randomUUID()}` };
    },
  };
}
