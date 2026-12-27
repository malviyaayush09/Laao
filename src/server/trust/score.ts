/**
 * Trust score v1 (0–100). Starts at 10, then:
 * phone +10 · email +5 · ID +15 · in a circle Laao set up +10 · flight verified +5 · completed deals +3 each (max +21) ·
 * avg rating ≥4.5 with ≥3 ratings +10 (≥4.0 +5; <3.0 −10) · on-time purchase ≥90% (≥3 deals) +5 ·
 * account age ≥90 days +5 · dispute lost −15 each · cancelled after accept −5 each (last 180 days).
 */

export interface TrustInputs {
  phoneVerified: boolean;
  emailVerified: boolean;
  idVerified: boolean;
  circleMember: boolean; // of a circle Laao set up; ones people start themselves don't count
  flightVerified: boolean;
  dealsCompleted: number;
  avgRating: number | null;
  ratingCount: number;
  onTimePurchaseRate: number | null; // 0–1
  purchasesCounted: number;
  accountAgeDays: number;
  disputesLost: number;
  cancellationsAfterAccept180d: number;
}

export interface TrustLine {
  key: string;
  points: number;
}

export interface TrustScore {
  score: number;
  breakdown: TrustLine[];
  /** What the user could do next to raise it (i18n keys with points). */
  improve: TrustLine[];
}

export const TRUST_BASE = 10;

export function computeTrust(i: TrustInputs): TrustScore {
  const lines: TrustLine[] = [{ key: "base", points: TRUST_BASE }];
  const improve: TrustLine[] = [];
  const add = (cond: boolean, key: string, points: number) => {
    if (cond) lines.push({ key, points });
    else improve.push({ key, points });
  };
  add(i.phoneVerified, "phone_verified", 10);
  add(i.emailVerified, "email_verified", 5);
  add(i.idVerified, "id_verified", 15);
  add(i.circleMember, "circle_member", 10);
  add(i.flightVerified, "flight_verified", 5);

  const dealPts = Math.min(21, Math.max(0, i.dealsCompleted) * 3);
  if (dealPts > 0) lines.push({ key: "deals_completed", points: dealPts });
  if (dealPts < 21) improve.push({ key: "deals_completed", points: 3 });

  if (i.avgRating !== null && i.ratingCount >= 3) {
    if (i.avgRating >= 4.5) lines.push({ key: "great_ratings", points: 10 });
    else if (i.avgRating >= 4.0) lines.push({ key: "good_ratings", points: 5 });
    else if (i.avgRating < 3.0) lines.push({ key: "poor_ratings", points: -10 });
  }
  if (i.onTimePurchaseRate !== null && i.purchasesCounted >= 3 && i.onTimePurchaseRate >= 0.9) {
    lines.push({ key: "on_time", points: 5 });
  }
  add(i.accountAgeDays >= 90, "account_age", 5);
  if (i.disputesLost > 0) lines.push({ key: "disputes_lost", points: -15 * i.disputesLost });
  if (i.cancellationsAfterAccept180d > 0) lines.push({ key: "cancellations", points: -5 * i.cancellationsAfterAccept180d });

  const raw = lines.reduce((s, l) => s + l.points, 0);
  return { score: Math.min(100, Math.max(0, raw)), breakdown: lines, improve };
}
