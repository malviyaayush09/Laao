import "server-only";
import { serviceClient } from "@/server/db/clients";
import { computeTrust } from "./score";

/** Recomputes and stores a user's trust score, rating and deal stats from source tables. */
export async function recomputeTrust(userId: string): Promise<number> {
  const db = serviceClient();
  const since180 = new Date(Date.now() - 180 * 86_400_000).toISOString();
  const [profile, verifs, circles, completed, ratings, cancels, purchases] = await Promise.all([
    db.from("profiles").select("created_at").eq("id", userId).single(),
    db.from("verifications").select("kind").eq("user_id", userId).eq("status", "verified"),
    db.from("circle_members").select("circle_id", { count: "exact", head: true }).eq("user_id", userId),
    db.from("deals").select("id", { count: "exact", head: true }).eq("status", "COMPLETED").or(`traveller_id.eq.${userId},requester_id.eq.${userId}`),
    db.from("ratings").select("stars").eq("ratee_id", userId).not("revealed_at", "is", null),
    db.from("deals").select("id", { count: "exact", head: true }).eq("cancelled_by", userId).not("accepted_at", "is", null).gte("closed_at", since180),
    db.from("deals").select("purchased_at, purchase_deadline").eq("traveller_id", userId).not("purchased_at", "is", null),
  ]);
  const kinds = new Set((verifs.data ?? []).map((v) => v.kind));
  const stars = (ratings.data ?? []).map((r) => r.stars);
  const avg = stars.length ? stars.reduce((a, b) => a + b, 0) / stars.length : null;
  const purchaseRows = purchases.data ?? [];
  const onTime = purchaseRows.filter((p) => p.purchase_deadline && p.purchased_at && p.purchased_at.slice(0, 10) <= p.purchase_deadline).length;
  const ageDays = profile.data ? Math.floor((Date.now() - Date.parse(profile.data.created_at)) / 86_400_000) : 0;

  const trust = computeTrust({
    phoneVerified: kinds.has("phone"),
    emailVerified: kinds.has("email"),
    idVerified: kinds.has("id"),
    circleMember: (circles.count ?? 0) > 0,
    flightVerified: kinds.has("flight"),
    dealsCompleted: completed.count ?? 0,
    avgRating: avg,
    ratingCount: stars.length,
    onTimePurchaseRate: purchaseRows.length ? onTime / purchaseRows.length : null,
    purchasesCounted: purchaseRows.length,
    accountAgeDays: ageDays,
    disputesLost: 0, // Phase 2 (disputes)
    cancellationsAfterAccept180d: cancels.count ?? 0,
  });

  await db.from("profiles").update({
    trust_score: trust.score,
    trust_breakdown: trust.breakdown as never,
    deals_completed: completed.count ?? 0,
    avg_rating: avg === null ? null : Math.round(avg * 10) / 10,
    rating_count: stars.length,
    on_time_purchase_rate: purchaseRows.length ? Math.round((onTime / purchaseRows.length) * 1000) / 1000 : null,
  }).eq("id", userId);
  return trust.score;
}
