import type { PartyStats, RequestForMatch, TripForMatch } from "@/server/domain/types";
import { type FilterContext, passesHardFilters } from "./filters";
import { type MatchReason, scoreMatch } from "./score";

export interface ComputedMatch {
  tripId: string;
  requestId: string;
  score: number;
  reasons: MatchReason[];
}

/** Pure: given candidate trips and requests, return ranked matches that pass every hard filter. */
export function computeMatches(
  trips: TripForMatch[],
  requests: RequestForMatch[],
  stats: Map<string, PartyStats>,
  ctx: FilterContext,
): ComputedMatch[] {
  const out: ComputedMatch[] = [];
  for (const trip of trips) {
    for (const request of requests) {
      if (!passesHardFilters(trip, request, ctx)) continue;
      const traveller = stats.get(trip.travellerId) ?? defaultStats(trip.travellerId);
      const requester = stats.get(request.requesterId) ?? defaultStats(request.requesterId);
      const { score, reasons } = scoreMatch({
        trip,
        request,
        traveller,
        requester,
        sharesCircle: ctx.sharesCircle(trip.travellerId, request.requesterId),
      });
      out.push({ tripId: trip.id, requestId: request.id, score, reasons });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

export function defaultStats(userId: string): PartyStats {
  return { userId, trustScore: 10, dealsCompleted: 0, responseRate: null, idVerified: false };
}

/**
 * Notification dedupe: at most one match notification per request per IST day, unless the request is
 * urgent (needed within 7 days) or the reward is at least 1.5× the suggested high.
 */
export function shouldNotifyMatch(input: {
  lastNotifiedDay: string | null;
  today: string;
  daysToDeadline: number | null;
  rewardPaise: number;
  suggestedHighPaise: number;
}): boolean {
  if (input.lastNotifiedDay !== input.today) return true;
  if (input.daysToDeadline !== null && input.daysToDeadline <= 7) return true;
  return input.rewardPaise >= 1.5 * input.suggestedHighPaise;
}
