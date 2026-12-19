/**
 * Match score 0–100 and plain-English reasons (as i18n keys + params).
 * Weights: reward per kg 25 · deadline buffer 20 · traveller trust 20 · requester trust 10 ·
 * traveller response rate 10 · circle overlap 10 · handover fit 5.
 */
import { diffDays } from "@/lib/dates";
import type { PartyStats, RequestForMatch, TripForMatch } from "@/server/domain/types";
import { requiredWeightKg } from "./filters";

export const MATCH_WEIGHTS = {
  rewardPerKg: 25,
  deadlineBuffer: 20,
  travellerTrust: 20,
  requesterTrust: 10,
  responseRate: 10,
  circleOverlap: 10,
  handover: 5,
} as const;

/** ₹1,000 per kg or more earns full reward-per-kg points. */
const FULL_REWARD_PER_KG_PAISE = 100_000;
/** 10+ days of buffer before the deadline earns full buffer points. */
const FULL_BUFFER_DAYS = 10;

export interface MatchReason {
  key: string;
  params?: Record<string, string | number>;
}

export interface ScoreInput {
  trip: TripForMatch;
  request: RequestForMatch;
  traveller: PartyStats;
  requester: PartyStats;
  sharesCircle: boolean;
}

export interface ScoreResult {
  score: number;
  reasons: MatchReason[];
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function scoreMatch(input: ScoreInput): ScoreResult {
  const { trip, request, traveller, requester, sharesCircle } = input;
  const kg = Math.max(0.1, requiredWeightKg(request));
  const rewardPerKg = request.rewardPaise / kg;
  const bufferDays = request.neededBy ? diffDays(trip.arrivalDate, request.neededBy) : FULL_BUFFER_DAYS;

  const parts = {
    rewardPerKg: clamp01(rewardPerKg / FULL_REWARD_PER_KG_PAISE),
    deadlineBuffer: clamp01(bufferDays / FULL_BUFFER_DAYS),
    travellerTrust: clamp01(traveller.trustScore / 100),
    requesterTrust: clamp01(requester.trustScore / 100),
    responseRate: traveller.responseRate === null ? 0.5 : clamp01(traveller.responseRate),
    circleOverlap: sharesCircle ? 1 : 0,
    handover: trip.handoverOptions.includes("meetup") || trip.handoverOptions.includes("airport") ? 1 : 0.5,
  };

  let total = 0;
  for (const key of Object.keys(MATCH_WEIGHTS) as (keyof typeof MATCH_WEIGHTS)[]) {
    total += MATCH_WEIGHTS[key] * parts[key];
  }
  const score = Math.round(Math.min(100, Math.max(0, total)));

  const reasons: MatchReason[] = [];
  reasons.push(request.fromCountry === null ? { key: "any_country" } : { key: "same_route" });
  if (request.neededBy) {
    reasons.push(bufferDays === 0 ? { key: "lands_on_deadline" } : { key: "lands_before", params: { days: bufferDays } });
  }
  if (traveller.idVerified) reasons.push({ key: "id_verified" });
  if (traveller.dealsCompleted > 0) reasons.push({ key: "deals_done", params: { count: traveller.dealsCompleted } });
  if (sharesCircle) reasons.push({ key: "shared_circle" });
  if (rewardPerKg >= FULL_REWARD_PER_KG_PAISE) reasons.push({ key: "good_reward" });

  return { score, reasons };
}
