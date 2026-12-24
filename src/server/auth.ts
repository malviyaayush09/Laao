import "server-only";
import { cache } from "react";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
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
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) return null;
  const [{ data: profile }, { data: roles }] = await Promise.all([
    db.from("profiles").select("*").eq("id", data.user.id).maybeSingle(),
    db.from("user_roles").select("role").eq("user_id", data.user.id),
  ]);
  if (!profile) return null;
  const roleSet = new Set((roles ?? []).map((r) => r.role));
  return {
    id: data.user.id,
    email: data.user.email ?? null,
    phone: data.user.phone ?? null,
    profile,
    isAdmin: roleSet.has("admin"),
    isModerator: roleSet.has("admin") || roleSet.has("moderator"),
  };
});

/** For pages: signed in and onboarded, else redirect. */
export async function requireViewer(opts: { allowNotOnboarded?: boolean } = {}): Promise<Viewer> {
  const viewer = await getViewer();
  const locale = await getLocale();
  if (!viewer) return redirect({ href: "/sign-in", locale });
  if (!opts.allowNotOnboarded && !viewer.profile.onboarded_at) return redirect({ href: "/onboarding", locale });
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
