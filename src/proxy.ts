import { createServerClient } from "@supabase/ssr";
import createIntlMiddleware from "next-intl/middleware";
import { type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";

const intl = createIntlMiddleware(routing);

/** Locale routing (next-intl) + Supabase session cookie refresh on every page request. */
export async function proxy(request: NextRequest) {
  const response = intl(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  // Refreshes the session cookie if needed; verifies the JWT locally (no Auth round trip) for asymmetric-key projects.
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|sw.js|manifest.webmanifest|offline.html|icons|.*\\..*).*)"],
};
