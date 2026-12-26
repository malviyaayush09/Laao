import { describe, expect, it } from "vitest";
import { nextStep } from "./nextStep";

const base = { side: "traveller", latestOfferBy: "traveller", iRated: false } as const;
describe("nextStep", () => {
  it("knows whose turn an offer is", () => {
    expect(nextStep({ ...base, status: "OFFERED" })).toEqual({ key: "offerWaiting", yours: false });
    expect(nextStep({ ...base, status: "OFFERED", side: "requester" })).toEqual({ key: "offerYourTurn", yours: true });
  });
  it("gives each side its own step", () => {
    expect(nextStep({ ...base, status: "ACCEPTED" }).key).toBe("acceptedTraveller");
    expect(nextStep({ ...base, status: "ACCEPTED", side: "requester" })).toEqual({ key: "acceptedRequester", yours: false });
    expect(nextStep({ ...base, status: "LANDED", side: "requester" }).yours).toBe(true);
  });
  it("asks for a rating once", () => {
    expect(nextStep({ ...base, status: "DELIVERED" }).key).toBe("rate");
    expect(nextStep({ ...base, status: "DELIVERED", iRated: true }).key).toBe("rateWaiting");
    expect(nextStep({ ...base, status: "COMPLETED" }).key).toBe("closed");
  });
});
