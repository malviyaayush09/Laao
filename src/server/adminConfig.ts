import { z } from "zod";

const url = z.string().trim().url().max(500);

/** Editable config tables and the fields an admin may change (validated per table). */
export const CONFIG_TABLES = {
  customs_rules: { fields: ["description", "value_paise", "source_url", "needs_verification"], schema: z.object({ description: z.string().trim().min(3).max(500), value_paise: z.coerce.number().int().min(0).nullable(), source_url: url, needs_verification: z.boolean() }) },
  duty_rates: { fields: ["description", "rate_bp", "cess_bp", "source_url", "needs_verification"], schema: z.object({ description: z.string().trim().min(3).max(500), rate_bp: z.coerce.number().int().min(0).max(20000), cess_bp: z.coerce.number().int().min(0).max(20000), source_url: url, needs_verification: z.boolean() }) },
  restricted_items: { fields: ["pattern", "level", "reason_key", "source_url", "needs_verification"], schema: z.object({ pattern: z.string().trim().min(2).max(300), level: z.enum(["prohibited", "restricted"]), reason_key: z.string().regex(/^[a-z_]+$/), source_url: url, needs_verification: z.boolean() }) },
  city_aliases: { fields: ["alias", "city_id"], schema: z.object({ alias: z.string().trim().toLowerCase().min(2).max(60), city_id: z.string().regex(/^[a-z0-9-]+$/) }) },
  fees_config: { fields: ["fee_pct_bp", "fee_min_paise", "applies_in_phase1"], schema: z.object({ fee_pct_bp: z.coerce.number().int().min(0).max(10000), fee_min_paise: z.coerce.number().int().min(0), applies_in_phase1: z.boolean() }) },
} as const;
export type ConfigTable = keyof typeof CONFIG_TABLES;

