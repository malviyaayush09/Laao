"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { actionViewer, getViewer } from "@/server/auth";
import { leave } from "@/server/circles/service";
import { serviceClient, userClient } from "@/server/db/clients";
import { notifyAdmins } from "@/server/notifications/dispatch";
import { PREF_GROUPS, CHANNELS } from "@/server/notifications/events";
import { POLICY_VERSION } from "@/server/reference";
import { deleteRequestPhotos } from "@/server/requests/photos";
import { type ActionResult, fail, ok, toFailure } from "./result";

const uuid = z.string().uuid();

// ---------- report / block ----------
export async function report(input: { targetKind: "user" | "trip" | "request" | "message" | "deal"; targetId: string; reason: string; details?: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({
      targetKind: z.enum(["user", "trip", "request", "message", "deal"]), targetId: uuid,
      reason: z.enum(["scam", "harassment", "prohibited_item", "fake", "spam", "other"]), details: z.string().trim().max(1000).optional(),
    }).parse(input);
    const db = await userClient();
    const { error } = await db.from("reports").insert({ reporter_id: viewer.id, target_kind: v.targetKind, target_id: v.targetId, reason: v.reason, details: v.details || null });
    if (error) throw error;
    await notifyAdmins(v.reason, `report:${viewer.id}:${v.targetId}`);
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

export async function blockUser(input: { userId: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const { userId } = z.object({ userId: uuid }).parse(input);
    if (userId === viewer.id) return fail("invalid_input");
    const db = await userClient();
    const { error } = await db.from("blocks").upsert({ blocker_id: viewer.id, blocked_id: userId });
    if (error) throw error;
    revalidatePath("/[locale]", "layout");
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

// ---------- saved searches ----------
const filtersSchema = z.object({
  from: z.string().regex(/^[A-Z]{2}$/).optional(), to: z.string().regex(/^[a-z0-9-]+$/).optional(),
  dateFrom: z.string().optional(), dateTo: z.string().optional(), category: z.string().regex(/^[a-z_]+$/).optional(),
  minReward: z.coerce.number().int().min(0).optional(),
});

export async function saveSearch(input: { kind: "trips" | "requests"; label: string; filters: z.input<typeof filtersSchema> }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ kind: z.enum(["trips", "requests"]), label: z.string().trim().min(1).max(120), filters: filtersSchema }).parse(input);
    const db = await userClient();
    const { error } = await db.from("saved_searches").insert({ user_id: viewer.id, kind: v.kind, label: v.label, filters: v.filters as never, last_alerted_at: new Date().toISOString() });
    if (error) throw error;
    revalidatePath("/[locale]/(app)/explore", "page");
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

export async function deleteSearch(input: { id: string }): Promise<ActionResult> {
  try {
    await actionViewer();
    const db = await userClient();
    await db.from("saved_searches").delete().eq("id", uuid.parse(input.id));
    revalidatePath("/[locale]/(app)/explore", "page");
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

// ---------- notifications ----------
export async function markAllNotificationsRead(): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const db = await userClient();
    await db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", viewer.id).is("read_at", null);
    revalidatePath("/[locale]", "layout");
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

export async function setNotificationPref(input: { event: string; channel: string; enabled: boolean }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ event: z.enum(PREF_GROUPS), channel: z.enum(CHANNELS), enabled: z.boolean() }).parse(input);
    const db = await userClient();
    const { error } = await db.from("notification_prefs").upsert({ user_id: viewer.id, event: v.event, channel: v.channel, enabled: v.enabled });
    if (error) throw error;
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

// ---------- profile & settings ----------
export async function updateProfile(input: { displayName: string; bio?: string; homeCityId: string; whatsapp?: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({
      displayName: z.string().trim().min(2).max(60), bio: z.string().trim().max(280).optional(),
      homeCityId: z.string().regex(/^[a-z0-9-]+$/), whatsapp: z.union([z.literal(""), z.string().trim().regex(/^\+[1-9]\d{7,14}$/)]).optional(),
    }).parse(input);
    const db = await userClient();
    const { error } = await db.from("profiles").update({ display_name: v.displayName, bio: v.bio || null, home_city_id: v.homeCityId }).eq("id", viewer.id);
    if (error) throw error;
    if (v.whatsapp !== undefined) {
      await serviceClient().from("profile_contacts").update({ whatsapp_e164: v.whatsapp || null }).eq("user_id", viewer.id);
    }
    revalidatePath("/[locale]", "layout");
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

export async function setPreferences(input: { locale?: "en" | "hi"; theme?: "system" | "light" | "dark" }): Promise<ActionResult> {
  try {
    const v = z.object({ locale: z.enum(["en", "hi"]).optional(), theme: z.enum(["system", "light", "dark"]).optional() }).parse(input);
    const store = await cookies();
    if (v.theme) {
      if (v.theme === "system") store.delete("theme");
      else store.set("theme", v.theme, { path: "/", maxAge: 31_536_000, sameSite: "lax" });
    }
    if (v.locale) {
      store.set("NEXT_LOCALE", v.locale, { path: "/", maxAge: 31_536_000, sameSite: "lax" });
      const viewer = await getViewer();
      if (viewer) await (await userClient()).from("profiles").update({ locale: v.locale }).eq("id", viewer.id);
    }
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

// ---------- privacy ----------
export async function setConsent(input: { purpose: "email_updates" | "whatsapp" | "push" | "marketing"; granted: boolean }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    const v = z.object({ purpose: z.enum(["email_updates", "whatsapp", "push", "marketing"]), granted: z.boolean() }).parse(input);
    const db = await userClient();
    const { error } = await db.from("consents").insert({ user_id: viewer.id, purpose: v.purpose, granted: v.granted, policy_version: POLICY_VERSION });
    if (error) throw error;
    revalidatePath("/[locale]/(app)/settings/privacy", "page");
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}

/** Right to erasure: hard-delete PII; deals/events/ratings stay with user FKs nulled (anonymised). */
export async function deleteAccount(input: { confirm: string }): Promise<ActionResult> {
  try {
    const viewer = await actionViewer();
    if (input.confirm !== "DELETE") return fail("invalid_input");
    const db = serviceClient();
    const { data: active } = await db.from("deals").select("id").or(`traveller_id.eq.${viewer.id},requester_id.eq.${viewer.id}`)
      .in("status", ["OFFERED", "ACCEPTED", "PURCHASED", "IN_TRANSIT", "LANDED", "DELIVERED", "DISPUTED"]).limit(1);
    if (active?.length) return fail("active_deals");
    await db.from("data_requests").insert({ user_id: viewer.id, kind: "delete", status: "done", completed_at: new Date().toISOString() });
    // Message bodies of the user's finished deals are deleted (LEGAL_TODO #9).
    const { data: deals } = await db.from("deals").select("id").or(`traveller_id.eq.${viewer.id},requester_id.eq.${viewer.id}`);
    const ids = (deals ?? []).map((d) => d.id);
    if (ids.length) {
      const { data: imgs } = await db.from("messages").select("image_path").in("deal_id", ids).not("image_path", "is", null);
      if (imgs?.length) await db.storage.from("chat-images").remove(imgs.map((i) => i.image_path as string));
      await db.from("messages").delete().in("deal_id", ids);
      const { data: pickups } = await db.from("deal_pickups").select("photo_paths").in("deal_id", ids);
      const photos = (pickups ?? []).flatMap((p) => p.photo_paths);
      if (photos.length) await db.storage.from("pickup-photos").remove(photos);
      await db.from("deal_pickups").delete().in("deal_id", ids);
    }
    // Photos of what they asked for, and what they wrote about a deal, go too.
    const { data: asked } = await db.from("requests").select("id").eq("requester_id", viewer.id).limit(1000);
    await deleteRequestPhotos((asked ?? []).map((r) => r.id));
    await db.from("reports").update({ details: null }).eq("reporter_id", viewer.id).eq("target_kind", "deal");
    await db.from("trips").update({ status: "cancelled" }).eq("traveller_id", viewer.id).eq("status", "open");
    await db.from("requests").update({ status: "cancelled" }).eq("requester_id", viewer.id).eq("status", "open");
    // Hand over the circles they run, or close the ones with nobody else in them.
    const { data: circles } = await db.from("circle_members").select("circle_id").eq("user_id", viewer.id).eq("role", "owner");
    for (const c of circles ?? []) await leave(db, c.circle_id, viewer.id);
    const { error } = await db.auth.admin.deleteUser(viewer.id); // cascades profile, contacts, prefs, subs, searches
    if (error) throw error;
    await (await userClient()).auth.signOut({ scope: "local" });
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}
