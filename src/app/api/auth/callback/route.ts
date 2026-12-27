import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { keepInvite, returnTo } from "@/lib/return-to";
import { serviceClient, userClient } from "@/server/db/clients";
import { go, goToSignIn, googleEnabled, NEXT_COOKIE } from "@/server/google";

/** Google sends people back here, through Supabase, with a one-time code (or an error if they pressed Cancel). */
export async function GET(request: Request): Promise<NextResponse> {
  const store = await cookies();
  const next = store.get(NEXT_COOKIE)?.value;
  store.delete({ name: NEXT_COOKIE, path: "/api/auth" });
  const code = new URL(request.url).searchParams.get("code");
  if (!googleEnabled() || !code) return goToSignIn(next, "google");
  const { data, error } = await (await userClient()).auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    console.error("[google] callback", error?.message);
    return goToSignIn(next, "google");
  }
  const db = serviceClient();
  const { data: profile } = await db.from("profiles").select("onboarded_at, display_name").eq("id", data.user.id).maybeSingle();
  if (profile?.onboarded_at) return go(returnTo(next));
  // Fill in the name Google gave; the first onboarding step lets them change it.
  const name: unknown = data.user.user_metadata.name ?? data.user.user_metadata.full_name;
  if (profile && !profile.display_name && typeof name === "string") {
    await db.from("profiles").update({ display_name: name.trim().slice(0, 60) }).eq("id", data.user.id);
  }
  return go(keepInvite("/onboarding", next));
}
