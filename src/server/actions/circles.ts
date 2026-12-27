"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionViewer, ActionError, type Viewer } from "@/server/auth";
import { canRemove, canStartCircle, circleReport, hasRoom, tidyName, usesReservedName } from "@/server/circles/rules";
import { circleMembers, leave, must, newInviteCode } from "@/server/circles/service";
import { serviceClient } from "@/server/db/clients";
import { rematch } from "@/server/matching/service";
import { notify, notifyAdmins } from "@/server/notifications/dispatch";
import { recomputeTrust } from "@/server/trust/recompute";
import { type ActionResult, fail, ok, toFailure } from "./result";

const uuid = z.string().uuid();
type Db = ReturnType<typeof serviceClient>;
const refresh = () => revalidatePath("/[locale]", "layout");

/** Who they can see has changed, so re-check the matches of what they've already posted. */
async function recheckPosts(db: Db, userId: string): Promise<void> {
  const [{ data: trips }, { data: requests }] = await Promise.all([
    db.from("trips").select("id").eq("traveller_id", userId).eq("status", "open").limit(10),
    db.from("requests").select("id").eq("requester_id", userId).eq("status", "open").limit(10),
  ]);
  await Promise.all([...(trips ?? []).map((x) => rematch({ tripId: x.id })), ...(requests ?? []).map((x) => rematch({ requestId: x.id }))]);
}

/** Loads an open circle the viewer runs (or any, for an admin). Everyone else gets the same answer as for one that doesn't exist. */
async function circleRunBy(db: Db, viewer: Viewer, circleId: string) {
  const [{ data: circle }, members] = await Promise.all([
    db.from("circles").select("id, name, is_active").eq("id", circleId).maybeSingle(),
    circleMembers(db, circleId),
  ]);
  const runs = members.some((m) => m.userId === viewer.id && m.role === "owner");
  if (!circle?.is_active || (!runs && !viewer.isAdmin)) throw new ActionError("not_found");
  return { circle, members, runs };
}

async function audit(db: Db, viewer: Viewer, action: string, circleId: string, after: object) {
  must(await db.from("audit_admin").insert({ admin_id: viewer.id, action, target_kind: "circle", target_id: circleId, after: after as never }));
}

/** Anyone can start a circle, up to a limit. One an admin starts is a circle Laao set up, which counts towards trust. */
export async function createCircle(input: { name: string; description?: string }): Promise<ActionResult<{ id: string }>> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ name: z.string().transform(tidyName).pipe(z.string().min(2).max(60)), description: z.string().trim().max(280).optional() }).parse(input);
    if (!viewer.isAdmin && usesReservedName(v.name)) return fail("reserved_name");
    const db = serviceClient();
    const { count } = await db.from("circle_members").select("circle_id, circles!inner(is_active)", { count: "exact", head: true })
      .eq("user_id", viewer.id).eq("role", "owner").eq("circles.is_active", true);
    if (!viewer.isAdmin && !canStartCircle(count ?? 0)) return fail("too_many_circles");
    const base = v.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "circle";
    const { data, error } = await db.from("circles")
      .insert({ name: v.name, slug: `${base}-${newInviteCode().slice(0, 8)}`, description: v.description || null, created_by: viewer.id }).select("id").single();
    if (error) throw error;
    const joined = await db.from("circle_members").insert({ circle_id: data.id, user_id: viewer.id, role: "owner", joined_via: viewer.isAdmin ? "admin" : "invite" });
    if (joined.error) {
      await db.from("circles").delete().eq("id", data.id); // a circle nobody is in could never be opened or closed
      throw joined.error;
    }
    if (viewer.isAdmin) await Promise.all([audit(db, viewer, "create_circle", data.id, v), recomputeTrust(viewer.id)]);
    refresh();
    return ok({ id: data.id });
  } catch (e) {
    return toFailure(e);
  }
}

export async function joinCircle(input: { code: string }): Promise<ActionResult<{ circleId: string }>> {
  try {
    const viewer = await actionViewer();
    const { code } = z.object({ code: z.string().regex(/^[a-f0-9]{16}$/) }).parse(input);
    const db = serviceClient();
    const { data: circle } = await db.from("circles").select("id, name, is_active").eq("invite_code", code).maybeSingle();
    if (!circle?.is_active) return fail("invalid_invite");
    const members = await circleMembers(db, circle.id);
    if (!members.some((m) => m.userId === viewer.id)) {
      if (!hasRoom(members.length)) return fail("circle_full");
      must(await db.from("circle_members").upsert({ circle_id: circle.id, user_id: viewer.id, joined_via: "invite" }, { onConflict: "circle_id,user_id", ignoreDuplicates: true }));
      // Whoever runs it hears at once, so a stranger with a leaked link doesn't go unnoticed.
      const hour = new Date().toISOString().slice(0, 13);
      const tell = members.filter((m) => m.role === "owner").map((m) => notify({
        userId: m.userId, event: "circle_joined", params: { name: viewer.profile.display_name, circle: circle.name },
        link: `/circles/${circle.id}`, dedupeKey: `circle:${circle.id}:${viewer.id}:${hour}`,
      }));
      await Promise.all([recomputeTrust(viewer.id), recheckPosts(db, viewer.id), ...tell]);
    }
    refresh();
    return ok({ circleId: circle.id });
  } catch (e) {
    return toFailure(e);
  }
}

export async function leaveCircle(input: { circleId: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const { circleId } = z.object({ circleId: uuid }).parse(input);
    const db = serviceClient();
    await leave(db, circleId, viewer.id);
    await Promise.all([recomputeTrust(viewer.id), recheckPosts(db, viewer.id)]);
    refresh();
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

/** Takes someone out and changes the invite link, so the old one can't bring them back. Deals already agreed carry on. */
export async function removeMember(input: { circleId: string; userId: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ circleId: uuid, userId: uuid }).parse(input);
    const db = serviceClient();
    const { members, runs } = await circleRunBy(db, viewer, v.circleId);
    if (runs ? !canRemove(members, viewer.id, v.userId) : !members.some((m) => m.userId === v.userId)) return fail("not_found");
    // Link first: the other way round they could rejoin in between.
    must(await db.from("circles").update({ invite_code: newInviteCode() }).eq("id", v.circleId));
    await leave(db, v.circleId, v.userId);
    if (!runs) await audit(db, viewer, "remove_circle_member", v.circleId, { user_id: v.userId });
    await Promise.all([recomputeTrust(v.userId), recheckPosts(db, v.userId)]);
    refresh();
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

export async function changeInviteLink(input: { circleId: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const { circleId } = z.object({ circleId: uuid }).parse(input);
    const db = serviceClient();
    const { runs } = await circleRunBy(db, viewer, circleId);
    must(await db.from("circles").update({ invite_code: newInviteCode() }).eq("id", circleId));
    if (!runs) await audit(db, viewer, "change_circle_link", circleId, {});
    refresh();
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

/** Closes it for everyone. Circle-only posts stop being visible at once (`shares_circle` ignores closed circles). */
export async function closeCircle(input: { circleId: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const { circleId } = z.object({ circleId: uuid }).parse(input);
    const db = serviceClient();
    const { circle, runs } = await circleRunBy(db, viewer, circleId);
    must(await db.from("circles").update({ is_active: false }).eq("id", circleId));
    if (!runs) await audit(db, viewer, "close_circle", circleId, { name: circle.name });
    await recheckPosts(db, viewer.id);
    refresh();
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

/** A member reports the circle. Filed against whoever runs it, with the circle named, because reports are about people or posts. */
export async function reportCircle(input: { circleId: string; reason: string; details?: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ circleId: uuid, reason: z.enum(["scam", "harassment", "prohibited_item", "fake", "spam", "other"]), details: z.string().trim().max(800).optional() }).parse(input);
    const db = serviceClient();
    const [{ data: circle }, members] = await Promise.all([db.from("circles").select("name, is_active").eq("id", v.circleId).maybeSingle(), circleMembers(db, v.circleId)]);
    const runner = members.find((m) => m.role === "owner" && m.userId !== viewer.id);
    if (!circle?.is_active || !runner || !members.some((m) => m.userId === viewer.id)) return fail("not_found");
    must(await db.from("reports").insert({ reporter_id: viewer.id, target_kind: "user", target_id: runner.userId, reason: v.reason, details: circleReport.write(v.circleId, v.details ?? "") }));
    await notifyAdmins(circle.name, `report:${viewer.id}:${v.circleId}`);
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}
