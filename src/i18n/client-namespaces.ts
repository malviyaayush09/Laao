/** The groups of text sent to the browser, for components marked "use client". Everything else stays on the server. */
export const CLIENT_NAMESPACES = [
  "common", "auth", "onboarding", "trip", "request", "restricted", "offer", "deal", "chat", "explore",
  "profile", "circles", "notifications", "settings", "privacy", "admin", "pwa", "pickup", "photos", "problem", "report",
] as const;
