import { z } from "zod";

export const accountSchema = z.object({
  account_name: z.string().trim().min(1, "Account name is required").max(80),
  player_name: z.string().trim().max(80).nullable(),
  kingdom: z.number().int().positive().nullable(),
  total_power: z.number().int().nonnegative().nullable(),
  external_player_id: z.string().trim().max(100).nullable(),
  notes: z.string().max(2000),
  primary: z.boolean(),
});

const skillLevels = z.object({
  skill_1: z.number().int().min(0).max(5).nullable().optional(),
  skill_2: z.number().int().min(0).max(5).nullable().optional(),
  skill_3: z.number().int().min(0).max(5).nullable().optional(),
  skill_4: z.number().int().min(0).max(5).nullable().optional(),
});

export const heroSchema = z.object({
  hero_name: z.string().trim().min(1, "Hero name is required").max(80),
  troop_type: z.enum(["infantry", "cavalry", "archers"]).nullable().optional(),
  generation: z.number().int().positive().nullable().optional(),
  rarity: z.string().trim().max(40).nullable().optional(),
  stars: z.number().int().min(0).max(5).nullable().optional(),
  level: z.number().int().min(0).nullable().optional(),
  skills: skillLevels.optional(),
  exclusive_weapon_level: z.number().int().min(0).nullable().optional(),
  notes: z.string().max(2000).optional(),
}).passthrough();

export type AccountInput = z.infer<typeof accountSchema>;
export type HeroInput = z.infer<typeof heroSchema>;

export function optionalNumber(value: FormDataEntryValue | null, integer = true): number | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || (integer && !Number.isInteger(n))) return NaN;
  return n;
}