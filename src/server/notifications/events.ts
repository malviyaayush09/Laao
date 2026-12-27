/** Notification events → preference group, title key, default channels. */
export type NotificationEvent =
  | "new_match" | "offer" | "counter" | "accepted" | "declined" | "expired" | "cancelled" | "purchased" | "collected" | "refused" | "returned" | "return_requested" | "pickup_ready"
  | "in_transit" | "landed" | "delivered" | "completed" | "rating_request" | "purchase_reminder" | "saved_search_hit" | "message"
  | "problem" | "problem_resolved" | "circle_joined" | "admin_review";

export type PrefGroup = "new_match" | "offer" | "deal_update" | "message" | "reminder" | "saved_search" | "circle";
export type Channel = "inapp" | "push" | "email" | "whatsapp";

export const PREF_GROUPS: readonly PrefGroup[] = ["new_match", "offer", "deal_update", "message", "reminder", "saved_search", "circle"];
export const CHANNELS: readonly Channel[] = ["inapp", "push", "email", "whatsapp"];

export function groupOf(event: NotificationEvent): PrefGroup {
  switch (event) {
    case "new_match": return "new_match";
    case "offer": case "counter": return "offer";
    case "message": return "message";
    case "purchase_reminder": case "rating_request": return "reminder";
    case "saved_search_hit": return "saved_search";
    case "circle_joined": return "circle";
    default: return "deal_update";
  }
}

/** Defaults when the user has no stored preference: in-app always; push on; email for important events; WhatsApp off. */
export function defaultEnabled(group: PrefGroup, channel: Channel): boolean {
  if (channel === "inapp") return true;
  if (channel === "push") return true;
  if (channel === "email") return group !== "message" && group !== "new_match";
  return false;
}

/** In-app is always delivered (it is the inbox); other channels follow preferences. */
export function channelsFor(event: NotificationEvent, prefs: { event: string; channel: string; enabled: boolean }[]): Channel[] {
  const group = groupOf(event);
  return CHANNELS.filter((ch) => {
    if (ch === "inapp") return true;
    const p = prefs.find((x) => x.event === group && x.channel === ch);
    return p ? p.enabled : defaultEnabled(group, ch);
  });
}
