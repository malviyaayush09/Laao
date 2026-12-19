/**
 * Restricted-item check (Phase 1: rules table + category/keyword match).
 * Rules come from the restricted_items table; each carries a source URL and needs_verification.
 */
export type RestrictedRuleLevel = "prohibited" | "restricted";

export interface RestrictedRule {
  id: string;
  pattern: string; // keyword (whole-word, case-insensitive) or /regex/
  categorySlug: string | null;
  level: RestrictedRuleLevel;
  reasonKey: string;
}

export interface RestrictedResult {
  level: "none" | RestrictedRuleLevel;
  matches: { ruleId: string; reasonKey: string; level: RestrictedRuleLevel }[];
}

function toRegex(pattern: string): RegExp {
  const m = /^\/(.+)\/([a-z]*)$/.exec(pattern);
  if (m) return new RegExp(m[1] ?? "", (m[2] ?? "").includes("i") ? m[2] : `${m[2] ?? ""}i`);
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, "iu");
}

export function checkRestricted(input: { text: string; categorySlug: string }, rules: RestrictedRule[]): RestrictedResult {
  const matches: RestrictedResult["matches"] = [];
  for (const rule of rules) {
    const catHit = rule.categorySlug !== null && rule.categorySlug === input.categorySlug && rule.pattern === "*";
    const textHit = rule.pattern !== "*" && toRegex(rule.pattern).test(input.text);
    if (catHit || textHit) matches.push({ ruleId: rule.id, reasonKey: rule.reasonKey, level: rule.level });
  }
  const level = matches.some((m) => m.level === "prohibited") ? "prohibited" : matches.length ? "restricted" : "none";
  return { level, matches };
}
