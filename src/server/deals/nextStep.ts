import type { DealStatus, Side } from "./machine";

export type NextStepKey =
  | "offerYourTurn" | "offerWaiting" | "acceptedTraveller" | "acceptedRequester" | "purchasedTraveller" | "purchasedRequester"
  | "transitTraveller" | "transitRequester" | "landedTraveller" | "landedRequester" | "rate" | "rateWaiting" | "closed";

/** What the viewer should do now. `yours` is true when the deal is waiting on them. */
export function nextStep(i: { status: DealStatus; side: Side; latestOfferBy: Side; iRated: boolean }): { key: NextStepKey; yours: boolean } {
  const t = i.side === "traveller";
  switch (i.status) {
    case "OFFERED": return i.latestOfferBy === i.side ? { key: "offerWaiting", yours: false } : { key: "offerYourTurn", yours: true };
    case "ACCEPTED": return { key: t ? "acceptedTraveller" : "acceptedRequester", yours: t };
    case "PURCHASED": return { key: t ? "purchasedTraveller" : "purchasedRequester", yours: t };
    case "IN_TRANSIT": return { key: t ? "transitTraveller" : "transitRequester", yours: t };
    case "LANDED": return { key: t ? "landedTraveller" : "landedRequester", yours: true };
    case "DELIVERED": return i.iRated ? { key: "rateWaiting", yours: false } : { key: "rate", yours: true };
    default: return { key: "closed", yours: false };
  }
}
