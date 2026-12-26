import { bindings, defineConfig, defineWorker, triggers } from "cf/config";
import { SETTINGS } from "./cloudflare.settings.ts";

/**
 * Laao on Cloudflare Workers.
 *   pnpm build:vinext && pnpm start:vinext   run it locally on Cloudflare's runtime (uses .env.local)
 *   pnpm test-site:deploy                    publish the test copy (laao-test) with practice data, using .env.local
 *   pnpm live:deploy                         publish, using .env.live.local
 */
export default defineConfig(({ mode }) => ({
  worker: defineWorker({
    name: mode === "live" ? "laao" : "laao-test",
    entrypoint: "./src/worker.ts",
    compatibilityDate: "2026-12-26",
    // Next to the database (Supabase Mumbai): every page makes several queries, so this matters more than being near the visitor.
    placement: { region: "aws:ap-south-1" },
    // Test site only: records why a request failed. The live site keeps no request logs until the privacy text covers them.
    observability: { enabled: mode !== "live", redactQueryString: true },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*", "!/maps/*", "!/icons/*"],
    },
    // The test site runs no scheduled jobs: they count against the account's limit, and `pnpm cron` covers practice data.
    triggers: mode !== "live" ? [] : ["*/30 * * * *", "0 */3 * * *", "30 3 * * *", "30 20 * * *"].map((schedule) => triggers.scheduled({ schedule })),
    env: { ASSETS: bindings.assets(), ...Object.fromEntries(SETTINGS.filter((name) => mode === "live" || mode === "test-site" || name !== "APP_ENV").map((name) => [name, bindings.secret()])) },
  }),
}));
