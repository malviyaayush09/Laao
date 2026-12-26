import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3000);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    actionTimeout: 45_000, // a click that can never land should say so, not hang
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${port}`,
    viewport: { width: 390, height: 844 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "mobile-chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }],
  // E2E_BASE_URL runs the tests against a deployed test site instead of a local server.
  webServer: process.env.E2E_BASE_URL ? undefined : {
    command: process.env.E2E_SERVER_COMMAND ?? "pnpm start",
    port,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
