import type { DealKind, DealStatus, Side } from "./machine";

export type NextStepKey =
  | "offerYourTurn" | "offerWaiting" | "acceptedTraveller" | "acceptedRequester" | "purchasedTraveller" | "purchasedRequester"
  | "transitTraveller" | "transitRequester" | "landedTraveller" | "landedRequester" | "rate" | "rateWaiting" | "closed"
  | "pickupAddAddress" | "pickupWaitAddress" | "pickupCollect" | "pickupWaiting" | "collectedRequester" | "returnTraveller" | "returnRequester" | "problem";

export interface NextStepInput {
  status: DealStatus;
  side: Side;
  latestOfferBy: Side;
  iRated: boolean;
  kind: DealKind;
  /** Pickup deals only */
  hasAddress: boolean;
  returnRequested: boolean;
}

/** What the viewer should do now. `yours` is true when the deal is waiting on them. */
export function nextStep(i: NextStepInput): { key: NextStepKey; yours: boolean } {
  const t = i.side === "traveller";
  if (i.kind === "pickup" && i.status === "ACCEPTED") {
    if (!i.hasAddress) return { key: t ? "pickupWaitAddress" : "pickupAddAddress", yours: !t };
    return { key: t ? "pickupCollect" : "pickupWaiting", yours: t };
  }
  if (i.kind === "pickup" && i.status === "PURCHASED") {
    if (i.returnRequested) return { key: t ? "returnTraveller" : "returnRequester", yours: true };
    if (!t) return { key: "collectedRequester", yours: false };
  }
  switch (i.status) {
    case "OFFERED": return i.latestOfferBy === i.side ? { key: "offerWaiting", yours: false } : { key: "offerYourTurn", yours: true };
    case "ACCEPTED": return { key: t ? "acceptedTraveller" : "acceptedRequester", yours: t };
    case "PURCHASED": return { key: t ? "purchasedTraveller" : "purchasedRequester", yours: t };
    case "IN_TRANSIT": return { key: t ? "transitTraveller" : "transitRequester", yours: t };
    case "LANDED": return { key: t ? "landedTraveller" : "landedRequester", yours: true };
    case "DELIVERED": return i.iRated ? { key: "rateWaiting", yours: false } : { key: "rate", yours: true };
    case "DISPUTED": return { key: "problem", yours: false };
    default: return { key: "closed", yours: false };
  }
}

/** Which waiting deal comes first. Someone standing at a meeting point beats an offer that runs out, and rating can always wait. */
const FIRST: readonly DealStatus[] = ["LANDED", "IN_TRANSIT", "OFFERED", "ACCEPTED", "PURCHASED", "DELIVERED"];
export function byUrgency(a: { yours: boolean; status: DealStatus }, b: { yours: boolean; status: DealStatus }): number {
  const rank = (s: DealStatus) => (FIRST.includes(s) ? FIRST.indexOf(s) : FIRST.length);
  return Number(b.yours) - Number(a.yours) || rank(a.status) - rank(b.status);
}
