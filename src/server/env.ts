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
  LINK_PREVIEW_PROVIDER: z.enum(["mock", "live"]).default("mock"),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default("mailto:dev@laao.local"),
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | null = null;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid server environment: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}. See .env.example.`);
  }
  if (process.env.VERCEL_ENV === "production" && parsed.data.EMAIL_PROVIDER === "mock") {
    throw new Error("EMAIL_PROVIDER=mock is not allowed in production.");
  }
  cached = parsed.data;
  return cached;
}
