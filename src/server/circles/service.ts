import "server-only";
import { cache } from "react";
import { serviceClient, type userClient } from "@/server/db/clients";
import { successor, type CircleMember } from "./rules";

type ServiceDb = ReturnType<typeof serviceClient>;
type Db = ServiceDb | Awaited<ReturnType<typeof userClient>>;

/** Circles this person is in that are still open. Closed ones count for nothing. */
export async function openCircleIds(db: Db, userId: string): Promise<string[]> {
  const { data } = await db.from("circle_members").select("circle_id, circles!inner(is_active)").eq("user_id", userId).eq("circles.is_active", true).limit(500);
  return (data ?? []).map((m) => m.circle_id);
}

/**
 * Whether they're in a circle Laao set up itself. Only those raise the trust score: anyone can start a circle now, so counting
 * them all would sell 10 points for two taps.
 */
export async function inLaaoCircle(db: Db, userId: string): Promise<boolean> {
  const ids = await openCircleIds(db, userId);
  if (!ids.length) return false;
  const { data } = await db.from("circle_members").select("circle_id").in("circle_id", ids).eq("role", "owner").eq("joined_via", "admin").limit(1);
  return Boolean(data?.length);
}

export async function circleMembers(db: Db, circleId: string): Promise<CircleMember[]> {
  const { data } = await db.from("circle_members").select("user_id, role, joined_at").eq("circle_id", circleId).order("joined_at").limit(500);
  return (data ?? []).map((m) => ({ userId: m.user_id, role: m.role === "owner" ? "owner" : "member", joinedAt: m.joined_at }));
}

/**
 * What an invite link may show to someone who isn't in the circle: its name and who runs it. Uses the service client because
 * RLS hides circles from non-members; the code itself is the permission.
 */
export const circleByInvite = cache(async (code: string): Promise<{ id: string; name: string; description: string | null; runBy: string | null; members: number } | null> => {
  if (!/^[a-f0-9]{16}$/.test(code)) return null;
  const db = serviceClient();
  const { data: circle } = await db.from("circles").select("id, name, description, is_active").eq("invite_code", code).maybeSingle();
  if (!circle?.is_active) return null;
  const members = await circleMembers(db, circle.id);
  const owner = members.find((m) => m.role === "owner");
  const { data: profile } = owner ? await db.from("profiles").select("display_name").eq("id", owner.userId).maybeSingle() : { data: null };
  return { id: circle.id, name: circle.name, description: circle.description, runBy: profile?.display_name || null, members: members.length };
});

/** Takes someone out. If they ran it, the longest-standing member takes over; if they were alone, it closes. */
export async function leave(db: ServiceDb, circleId: string, userId: string): Promise<void> {
  const members = await circleMembers(db, circleId);
  if (!members.some((m) => m.userId === userId)) return;
  const next = successor(members, userId);
  // Take over first: if the second step fails, two people run it rather than nobody.
  if (next) must(await db.from("circle_members").update({ role: "owner" }).eq("circle_id", circleId).eq("user_id", next.userId));
  if (members.length === 1) must(await db.from("circles").update({ is_active: false }).eq("id", circleId));
  must(await db.from("circle_members").delete().eq("circle_id", circleId).eq("user_id", userId));
}

export function must<T extends { error: unknown }>(result: T): T {
  if (result.error) throw result.error;
  return result;
}

/** 16 hex characters, like the database's own default. */
export function newInviteCode(): string {
  return [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
