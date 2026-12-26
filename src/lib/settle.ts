/**
 * A server action can fail before it runs: no signal, or the site is overloaded. Unhandled, that swaps the whole page for the
 * error screen and loses what was typed. This turns it into an ordinary failure the form already knows how to show.
 */
export function settle<R extends { ok: boolean }>(action: Promise<R>): Promise<R | { ok: false; error: string; fields?: Record<string, string> }> {
  return action.catch(() => ({ ok: false as const, error: "network" }));
}
