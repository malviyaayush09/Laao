/**
 * Circles anyone can start. The limits are product rules, not law: enough for a family, a flat or an office, small enough
 * that one account can't collect strangers.
 */
export const MAX_CIRCLES_RUN = 5;
export const MAX_CIRCLE_MEMBERS = 200;

export interface CircleMember {
  userId: string;
  role: "owner" | "member";
  joinedAt: string; // ISO
}

export const tidyName = (name: string): string => name.replace(/\s+/g, " ").trim();

/** Only Laao may use its own name, so nobody can start "Laao Support" and be believed. */
export function usesReservedName(name: string): boolean {
  const plain = name.normalize("NFKC");
  return /(^|[^\p{L}\p{M}])(l[a@4]{2}[o0]|लाओ)/iu.test(plain) || /^l[a@4]{2}[o0]/i.test(plain.replace(/[\s._-]/g, ""));
}

export function canStartCircle(runsNow: number): boolean {
  return runsNow < MAX_CIRCLES_RUN;
}

export function hasRoom(memberCount: number): boolean {
  return memberCount < MAX_CIRCLE_MEMBERS;
}

/** The person running a circle can remove anyone but themselves; they leave or close it instead. */
export function canRemove(members: CircleMember[], actorId: string, targetId: string): boolean {
  if (actorId === targetId) return false;
  return members.some((m) => m.userId === actorId && m.role === "owner") && members.some((m) => m.userId === targetId && m.role !== "owner");
}

/** Who runs the circle once `leavingId` has gone: whoever has been in it longest. Null when nobody needs to take over. */
export function successor(members: CircleMember[], leavingId: string): CircleMember | null {
  const rest = members.filter((m) => m.userId !== leavingId);
  if (rest.some((m) => m.role === "owner")) return null;
  return rest.sort((a, b) => a.joinedAt.localeCompare(b.joinedAt) || a.userId.localeCompare(b.userId))[0] ?? null;
}

/** A report about a circle carries its id on the first line, so Moderation can link to it. */
export const circleReport = {
  write: (circleId: string, details: string) => `circle:${circleId}\n${details}`,
  read: (details: string | null): { circleId: string; details: string } | null => {
    const m = /^circle:([0-9a-f-]{36})\n([\s\S]*)$/.exec(details ?? "");
    return m?.[1] ? { circleId: m[1], details: m[2] ?? "" } : null;
  },
};
