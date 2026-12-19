import type { IsoDate } from "@/lib/dates";

export interface FxProvider {
  /** INR per 1 unit of each currency for the given day. */
  getDailyRates(date: IsoDate): Promise<Record<string, number>>;
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  tag: string;
}
export interface EmailProvider {
  send(msg: EmailMessage): Promise<{ id: string }>;
}

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}
export interface PushPayload {
  title: string;
  body: string;
  url: string;
}
export interface PushProvider {
  send(target: PushTarget, payload: PushPayload): Promise<"sent" | "gone">;
}

export interface WhatsAppProvider {
  sendTemplate(to: string, template: string, params: string[], lang: "en" | "hi"): Promise<{ id: string }>;
}

export interface ProductPreview {
  title: string | null;
  imageUrl: string | null;
  priceMinor: number | null;
  currency: string | null;
  siteName: string | null;
}
export interface LinkPreviewProvider {
  fetch(url: string): Promise<ProductPreview | null>;
}

export interface OutboxWriter {
  write(entry: { channel: string; recipient: string; subject?: string; body: string; meta?: Record<string, unknown> }): Promise<void>;
}
