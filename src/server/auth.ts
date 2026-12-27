import "server-only";
import { cache } from "react";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { keepInvite } from "@/lib/return-to";
import { userClient } from "@/server/db/clients";
import type { Tables } from "@/server/db/types";

export interface Viewer {
  id: string;
  email: string | null;
  phone: string | null;
  profile: Tables<"profiles">;
  isAdmin: boolean;
  isModerator: boolean;
}

/** The signed-in user (verified with Supabase Auth), or null. Cached per request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const db = await userClient();
  // getClaims() verifies the JWT signature (locally with the project's JWKS, or via Auth for legacy secrets).
  const { data, error } = await db.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  const userId = claims.sub;
  const [{ data: profile }, { data: roles }] = await Promise.all([
    db.from("profiles").select("*").eq("id", userId).maybeSingle(),
    db.from("user_roles").select("role").eq("user_id", userId),
  ]);
  if (!profile) return null;
  const roleSet = new Set((roles ?? []).map((r) => r.role));
  return {
    id: userId,
    email: typeof claims.email === "string" && claims.email ? claims.email : null,
    phone: typeof claims.phone === "string" && claims.phone ? claims.phone : null,
    profile,
    isAdmin: roleSet.has("admin"),
    isModerator: roleSet.has("admin") || roleSet.has("moderator"),
  };
});

/** For pages: signed in and onboarded, else redirect. `invite` is an invite page to come back to afterwards. */
export async function requireViewer(opts: { allowNotOnboarded?: boolean; invite?: string } = {}): Promise<Viewer> {
  const viewer = await getViewer();
  const locale = await getLocale();
  if (!viewer) return redirect({ href: keepInvite("/sign-in", opts.invite), locale });
  if (!opts.allowNotOnboarded && !viewer.profile.onboarded_at) return redirect({ href: keepInvite("/onboarding", opts.invite), locale });
  return viewer;
}

export async function requireAdmin(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.isModerator) {
    const locale = await getLocale();
    return redirect({ href: "/", locale });
  }
  return viewer;
}

/** For server actions: returns the viewer or throws (actions return typed errors to the UI). */
export async function actionViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer || !viewer.profile.onboarded_at) throw new ActionError("unauthorised");
  return viewer;
}

export class ActionError extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}
