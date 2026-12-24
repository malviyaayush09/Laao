"use server";
import { z } from "zod";
import { serviceClient } from "@/server/db/clients";
import { getViewer } from "@/server/auth";
import { POLICY_VERSION } from "@/server/reference";
import { recomputeTrust } from "@/server/trust/recompute";
import { type ActionResult, fail, ok, toFailure } from "./result";

const schema = z.object({
  displayName: z.string().trim().min(2).max(60),
  homeCityId: z.string().regex(/^[a-z0-9-]+$/),
  locale: z.enum(["en", "hi"]),
  consentAccount: z.literal(true),
  consentEmail: z.boolean(),
  consentWhatsapp: z.boolean(),
});

export async function completeOnboarding(input: z.input<typeof schema>, userAgent: string): Promise<ActionResult> {
  try {
    const viewer = await getViewer();
    if (!viewer) return fail("unauthorised");
    const v = schema.parse(input);
    const db = serviceClient();
    const { data: city } = await db.from("cities").select("id").eq("id", v.homeCityId).eq("country_code", "IN").maybeSingle();
    if (!city) return fail("invalid_input", { homeCityId: "invalid" });

    const { error } = await db.from("profiles").update({
      display_name: v.displayName, home_city_id: v.homeCityId, locale: v.locale, onboarded_at: new Date().toISOString(),
    }).eq("id", viewer.id);
    if (error) throw error;

    const ua = userAgent.slice(0, 200);
    await db.from("consents").insert([
      { user_id: viewer.id, purpose: "account", granted: true, policy_version: POLICY_VERSION, user_agent: ua },
      { user_id: viewer.id, purpose: "email_updates", granted: v.consentEmail, policy_version: POLICY_VERSION, user_agent: ua },
      { user_id: viewer.id, purpose: "whatsapp", granted: v.consentWhatsapp, policy_version: POLICY_VERSION, user_agent: ua },
    ]);
    if (!v.consentEmail) {
      await db.from("notification_prefs").upsert(
        ["new_match", "offer", "deal_update", "message", "reminder", "saved_search"].map((event) => ({ user_id: viewer.id, event, channel: "email", enabled: false })),
      );
    }
    await recomputeTrust(viewer.id);
    return ok(null);
  } catch (e) {
    return toFailure(e);
  }
}
