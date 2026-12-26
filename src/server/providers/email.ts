import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import type { EmailProvider, OutboxWriter } from "./types";

/** ".test", ".example", ".invalid" and ".localhost" are reserved (RFC 2606) and can never receive mail. */
export function isReservedAddress(address: string): boolean {
  return /[@.](test|example|invalid|localhost)$/i.test(address.trim());
}

/** Sends real mail, but keeps mail for reserved test addresses (sample and practice users) in the outbox instead of bouncing it. */
export function keepTestMailLocal(live: EmailProvider, local: EmailProvider): EmailProvider {
  return { send: (msg) => (isReservedAddress(msg.to) ? local : live).send(msg) };
}

/** Mock: writes the email to the dev outbox (and the console) instead of sending it. */
export function mockEmail(outbox: OutboxWriter): EmailProvider {
  return {
    async send(msg) {
      await outbox.write({ channel: "email", recipient: msg.to.toLowerCase(), subject: msg.subject, body: msg.text, meta: { tag: msg.tag } });
      if (process.env.NODE_ENV !== "test") console.info(`[mock email] to=${msg.to} subject="${msg.subject}"`);
      return { id: `mock_${randomUUID()}` };
    },
  };
}

export function smtpEmail(cfg: { host: string; port: number; user?: string; pass?: string; from: string }): EmailProvider {
  const transport = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
  });
  return {
    async send(msg) {
      const info = await transport.sendMail({ from: cfg.from, to: msg.to, subject: msg.subject, html: msg.html, text: msg.text });
      return { id: info.messageId };
    },
  };
}
