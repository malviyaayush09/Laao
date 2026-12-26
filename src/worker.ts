/** Cloudflare Worker entry: serves the app, and runs the scheduled jobs through the same protected /api/cron routes. */
import handler from "vinext/server/fetch-handler";

/** Cron expression → jobs. Must match `triggers` in cloudflare.config.ts. Times are UTC. */
export const SCHEDULE: Record<string, string[]> = {
  "*/30 * * * *": ["sweep-deals"],
  "0 */3 * * *": ["saved-searches"],
  "30 3 * * *": ["fx-refresh", "purchase-reminders"], // 09:00 IST
  "30 20 * * *": ["rematch", "erase-pickup-details"], // 02:00 IST
};

type Env = Record<string, unknown> & { APP_ENV?: string; CRON_SECRET?: string; NEXT_PUBLIC_SITE_URL?: string };
type Ctx = Parameters<typeof handler.fetch>[2];

const worker = {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    const pending = Promise.resolve(handler.fetch(request, env as never, ctx));
    // Cloudflare drops a request when the visitor leaves. Someone who taps "Submit" and closes the app still meant it, so let it finish.
    if (request.method === "POST") ctx?.waitUntil(pending.then(() => undefined, () => undefined));
    const res = await pending;
    if (env.APP_ENV === "live") return res;
    // Test copies stay out of search results.
    const copy = new Response(res.body, res);
    copy.headers.set("x-robots-tag", "noindex, nofollow");
    return copy;
  },
  async scheduled(event: { cron: string }, env: Env, ctx: Ctx): Promise<void> {
    for (const job of SCHEDULE[event.cron] ?? []) {
      const url = new URL(`/api/cron/${job}`, env.NEXT_PUBLIC_SITE_URL ?? "http://localhost");
      const res = await handler.fetch(new Request(url, { headers: { authorization: `Bearer ${env.CRON_SECRET ?? ""}` } }), env as never, ctx);
      console.log(`[cron] ${job} ${res.status} ${await res.text()}`);
    }
  },
};
export default worker;
