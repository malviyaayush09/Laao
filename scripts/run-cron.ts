/** Local stand-in for Vercel Cron: calls every job once against the running app (pnpm dev / pnpm start). */
import "./env";

const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const secret = process.env.CRON_SECRET ?? "dev-cron-secret-change-me";
const jobs = process.argv.slice(2).length ? process.argv.slice(2) : ["sweep-deals", "purchase-reminders", "rematch", "saved-searches", "fx-refresh", "erase-pickup-details"];

for (const job of jobs) {
  const res = await fetch(`${base}/api/cron/${job}`, { headers: { authorization: `Bearer ${secret}` } });
  console.log(job, res.status, await res.text());
}
