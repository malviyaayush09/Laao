/**
 * Where to go after signing in. Only an invite link may ask for this: accepting any address would let a crafted sign-in link
 * send people to another site.
 */
export function inviteCode(next: string | string[] | undefined | null): string | null {
  return typeof next === "string" ? (/^\/join\/([a-f0-9]{16})$/.exec(next)?.[1] ?? null) : null;
}

export const returnTo = (next: string | string[] | undefined | null): string => {
  const code = inviteCode(next);
  return code ? `/join/${code}` : "/";
};

/** Adds the invite to a sign-in step's address, so it survives until the person has an account. */
export const keepInvite = (path: "/sign-in" | "/onboarding", next: string | string[] | undefined | null): string => {
  const code = inviteCode(next);
  return code ? `${path}?next=${encodeURIComponent(`/join/${code}`)}` : path;
};
