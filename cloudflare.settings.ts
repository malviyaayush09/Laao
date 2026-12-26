/**
 * Every setting the server reads. All are declared as secrets: values come from .env files locally and from Cloudflare's
 * encrypted store when live, so none is ever written into the config or the build.
 */
export const SETTINGS = [
  "APP_ENV", "NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY",
  "CRON_SECRET", "HANDOVER_CODE_SECRET", "EMAIL_PROVIDER", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "EMAIL_FROM",
  "FX_PROVIDER", "LINK_PREVIEW_PROVIDER", "PICKUPS_ENABLED",
] as const;
