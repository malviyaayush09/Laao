import { createTranslator } from "next-intl";
import type { NotificationEvent } from "./events";

/** Renders a notification title in the recipient's language (outside a request, e.g. cron). */
export async function renderText(locale: "en" | "hi", event: NotificationEvent, params: Record<string, string | number>): Promise<string> {
  const messages = (await import(`../../../messages/${locale}.json`)).default;
  const t = createTranslator({ locale, messages, namespace: "notifications" });
  try {
    return t(event, params);
  } catch {
    return event;
  }
}
