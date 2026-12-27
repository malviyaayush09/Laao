/** What can go wrong in a deal. Harassment and scams are reported from the chat instead, where the other person isn't told. */
export const PROBLEM_REASONS = ["no_reply", "wrong_item", "payment", "plans_changed", "customs", "other"] as const;
export type ProblemReason = (typeof PROBLEM_REASONS)[number];
export const PROBLEM_DETAILS_MIN = 10;
export const PROBLEM_DETAILS_MAX = 800;

export const isProblemReason = (x: unknown): x is ProblemReason => PROBLEM_REASONS.includes(x as ProblemReason);
