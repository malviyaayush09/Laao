import "server-only";
import { z } from "zod";

/** Server environment, validated once. Only names that Phase 1 code reads. */
const schema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  CRON_SECRET: z.string().min(16).default("dev-cron-secret-change-me"),
  HANDOVER_CODE_SECRET: z.string().min(32).default("dev-handover-secret-change-me-0123456789"),
  EMAIL_PROVIDER: z.enum(["mock", "smtp"]).default("mock"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default("Laao <no-reply@laao.local>"),
  FX_PROVIDER: z.enum(["mock", "frankfurter"]).default("mock"),
  FX_API_URL: z.string().url().default("https://api.frankfurter.dev/v1"),
  WHATSAPP_PROVIDER: z.enum(["mock"]).default("mock"),
  /** Pick up and bring. Off until a lawyer has answered LEGAL_TODO #13. */
  PICKUPS_ENABLED: z.enum(["true", "false"]).default("false"),
  LINK_PREVIEW_PROVIDER: z.enum(["mock", "live"]).default("mock"),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default("mailto:dev@laao.local"),
});

export type ServerEnv = z.infer<typeof schema>;

/**
 * What a live site (APP_ENV=live) may not do: run on the secrets published in this repository, or on mock providers
 * that would drop sign-in codes and show made-up exchange rates.
 */
export function liveProblems(env: Record<string, string | undefined>): string[] {
  const problems: string[] = [];
  const secret = (name: string) => {
    const v = env[name] ?? "";
    if (v.length < 32 || v.startsWith("dev-")) problems.push(`${name} must be a random value of 32+ characters`);
  };
  secret("CRON_SECRET");
  secret("HANDOVER_CODE_SECRET");
  if (env.EMAIL_PROVIDER !== "smtp" || !env.SMTP_HOST || !env.SMTP_PASS) problems.push("EMAIL_PROVIDER must be smtp, with SMTP_HOST and SMTP_PASS");
  if (!env.EMAIL_FROM || /laao\.local|resend\.dev/.test(env.EMAIL_FROM)) problems.push("EMAIL_FROM must be an address on your own verified domain");
  if (env.FX_PROVIDER !== "frankfurter") problems.push("FX_PROVIDER must be frankfurter");
  if (!/^https:\/\//.test(env.NEXT_PUBLIC_SITE_URL ?? "")) problems.push("NEXT_PUBLIC_SITE_URL must start with https://");
  return problems;
}

let cached: ServerEnv | null = null;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid server environment: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}. See .env.example.`);
  }
  if (process.env.APP_ENV === "live") {
    const problems = liveProblems(process.env);
    if (problems.length) throw new Error(`Refusing to run live: ${problems.join("; ")}.`);
  }
  cached = parsed.data;
  return cached;
}
