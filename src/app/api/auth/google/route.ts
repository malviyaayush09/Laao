import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { inviteCode, returnTo } from "@/lib/return-to";
import { userClient } from "@/server/db/clients";
import { serverEnv } from "@/server/env";
import { goToSignIn, googleEnabled, NEXT_COOKIE } from "@/server/google";

/** Starts "Continue with Google". A plain link leads here, so it works before the page's JavaScript has loaded. */
export async function GET(request: Request): Promise<NextResponse> {
  const next = new URL(request.url).searchParams.get("next") ?? undefined;
  if (!googleEnabled()) return goToSignIn(next, "google");
  const site = serverEnv().NEXT_PUBLIC_SITE_URL;
  // The client also stores a one-time secret in a cookie; only this browser can finish the sign-in (PKCE).
  const { data, error } = await (await userClient()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: new URL("/api/auth/callback", site).toString(), skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) {
    console.error("[google] start", error?.message);
    return goToSignIn(next, "google");
  }
  const store = await cookies();
  if (inviteCode(next)) store.set(NEXT_COOKIE, returnTo(next), { httpOnly: true, sameSite: "lax", secure: site.startsWith("https:"), path: "/api/auth", maxAge: 600 });
  else store.delete({ name: NEXT_COOKIE, path: "/api/auth" });
  const res = NextResponse.redirect(data.url, 303);
  res.headers.set("cache-control", "no-store");
  return res;
}
