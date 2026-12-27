import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getPathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { keepInvite } from "@/lib/return-to";
import { serverEnv } from "@/server/env";

/** Shown only once Google is switched on in Supabase; before that the button would lead to an error page. */
export const googleEnabled = (): boolean => process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED === "true";

/** Remembers an invite while the person is away at Google. A cookie, so the return address stays one fixed, allow-listed URL. */
export const NEXT_COOKIE = "laao_next";

/** Sends the browser to a page of ours, in the language it was using. The address is never taken from the request. */
export async function go(path: string): Promise<NextResponse> {
  const saved = (await cookies()).get("NEXT_LOCALE")?.value;
  const locale: Locale = routing.locales.find((l) => l === saved) ?? routing.defaultLocale;
  const res = NextResponse.redirect(new URL(getPathname({ href: path, locale }), serverEnv().NEXT_PUBLIC_SITE_URL), 303);
  res.headers.set("cache-control", "no-store");
  return res;
}

/** Back to sign-in with an explanation, keeping the invite. */
export function goToSignIn(next: string | undefined, error: "google"): Promise<NextResponse> {
  const path = keepInvite("/sign-in", next);
  return go(`${path}${path.includes("?") ? "&" : "?"}error=${error}`);
}
