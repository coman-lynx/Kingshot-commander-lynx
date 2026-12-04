import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });


function finiteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function heroKey(value: unknown): string {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normalizedGearSlot(value: unknown): string | null {
  const slot = String(value ?? "").toLowerCase();
  if (slot.includes("helmet") || slot.includes("helm")) return "Helmet";
  if (slot.includes("glove")) return "Gloves";
  if (slot.includes("chest") || slot.includes("armor") || slot.includes("armour")) return "Chest";
  if (slot.includes("boot")) return "Boots";
  return null;
}

function normalizedGearQuality(value: unknown, red: unknown): string | null {
  if (red === true) return "Red";
  const quality = String(value ?? "").toLowerCase();
  const known: Record<string, string> = {
    grey: "Grey", gray: "Grey", green: "Green", blue: "Blue",
    purple: "Purple", gold: "Gold", mythic: "Gold", legendary: "Gold", mythic_red: "Red", red: "Red",
  };
  return known[quality] ?? null;
}

const HERO_CATALOG: Record<string, { generation: number; troop_type: "infantry" | "cavalry" | "archers"; rarity: string }> = Object.fromEntries([
  ["Amadeus",1,"infantry","Mythic"],["Helga",1,"infantry","Mythic"],["Jabel",1,"cavalry","Mythic"],["Saul",1,"archers","Mythic"],
  ["Howard",1,"infantry","Epic"],["Gordon",1,"cavalry","Epic"],["Chenko",1,"cavalry","Epic"],["Fahd",1,"cavalry","Epic"],["Quinn",1,"archers","Epic"],["Diana",1,"archers","Epic"],["Amane",1,"archers","Epic"],["Yeonwoo",1,"archers","Epic"],
  ["Forrest",1,"infantry","Rare"],["Seth",1,"infantry","Rare"],["Edwin",1,"cavalry","Rare"],["Olive",1,"archers","Rare"],
  ["Zoe",2,"infantry"],["Hilde",2,"cavalry"],["Marlin",2,"archers"],
  ["Eric",3,"infantry"],["Petra",3,"cavalry"],["Jaeger",3,"archers"],
  ["Alcar",4,"infantry"],["Margot",4,"cavalry"],["Rosa",4,"archers"],
  ["Long Fei",5,"infantry"],["Thrud",5,"cavalry"],["Vivian",5,"archers"],
  ["Triton",6,"infantry"],["Sophia",6,"cavalry"],["Yang",6,"archers"],
  ["Charles",7,"infantry"],["Ava",7,"cavalry"],["Wee & Woo",7,"archers"],
  ["Diego",8,"infantry"],["Liz",8,"cavalry"],["Luna",8,"archers"],
  ["Lotte",9,"infantry"],["Bayar",9,"cavalry"],["Theia",9,"archers"],
].map(([name, generation, troop, rarity = "Mythic"]) => [heroKey(name), {
  generation: Number(generation),
  troop_type: troop as "infantry" | "cavalry" | "archers",
  rarity: String(rarity),
}]));

function normalizedTroopType(value: unknown): "infantry" | "cavalry" | "archers" | null {
  const raw = String(value ?? "").toLowerCase();
  if (raw.includes("infantry")) return "infantry";
  if (raw.includes("cavalry")) return "cavalry";
  if (raw.includes("archer")) return "archers";
  const code = finiteNumber(value);
  if (code === 1) return "infantry";
  if (code === 2) return "cavalry";
  if (code === 3) return "archers";
  return null;
}

function createArenaHeroData(providerHero: Record<string, any>, syncedAt: string, displayOrder: number) {
  const name = String(providerHero.name ?? "").trim();
  const catalog = HERO_CATALOG[heroKey(name)];
  const firstGear = Array.isArray(providerHero.gear) ? providerHero.gear[0] : null;
  const troopType = normalizedTroopType(
    providerHero.troop_type ?? providerHero.troop_label ?? providerHero.troop ??
    firstGear?.troop_label ?? firstGear?.troop
  ) ?? catalog?.troop_type ?? null;
  const generationValue = finiteNumber(providerHero.generation);
  const generation = generationValue !== null && Number.isInteger(generationValue) && generationValue > 0
    ? generationValue : catalog?.generation ?? null;
  const starsValue = finiteNumber(providerHero.stars);
  const starValue = finiteNumber(providerHero.star);
  const stars = starsValue !== null && Number.isInteger(starsValue) && starsValue >= 0 && starsValue <= 5
    ? starsValue
    : starValue !== null && Number.isInteger(starValue) && starValue >= 0 && starValue <= 5 ? starValue : null;
  const levelValue = finiteNumber(providerHero.level);
  const level = levelValue !== null && Number.isInteger(levelValue) && levelValue >= 0 && levelValue <= 80 ? levelValue : null;
  const weaponValue = finiteNumber(providerHero.exclusive_gear_level ?? providerHero.exclusive_gear?.level);
  const weaponLevel = weaponValue !== null && Number.isInteger(weaponValue) && weaponValue >= 0 && weaponValue <= 10 ? weaponValue : null;
  const skillValues = [0, 1, 2, 3].map((index) => {
    const value = finiteNumber(providerHero.skill_levels?.[index]?.level);
    return value !== null && Number.isInteger(value) && value >= 1 && value <= 5 ? value : null;
  });
  const base: Record<string, any> = {
    hero_name: name,
    troop_type: troopType,
    generation,
    rarity: typeof providerHero.rarity === "string" ? providerHero.rarity : catalog?.rarity ?? null,
    stars,
    level,
    hero_level: level,
    star_stage: starValue !== null && Number.isInteger(starValue) && starValue >= 0 && starValue <= 30
      ? starValue : stars === null ? null : stars * 6,
    skills: {
      skill_1: skillValues[0], skill_2: skillValues[1],
      skill_3: skillValues[2], skill_4: skillValues[3],
    },
    exclusive_weapon_level: weaponLevel,
    weapon_level: weaponLevel,
    notes: "",
    display_order: displayOrder,
    gear: [],
    stats: { attack: null, health: null, defense: null, lethality: null },
    provider_hero_id: providerHero.id ?? null,
  };
  return mergeArenaHeroData(base, providerHero, syncedAt);
}

function mergeArenaHeroData(existingValue: unknown, providerHero: Record<string, any>, syncedAt: string) {
  const existing = existingValue && typeof existingValue === "object" ? existingValue as Record<string, any> : {};
  const next: Record<string, any> = { ...existing };
  const level = finiteNumber(providerHero.level);
  const stars = finiteNumber(providerHero.stars ?? providerHero.star);
  const weaponLevel = finiteNumber(providerHero.exclusive_gear_level ?? providerHero.exclusive_gear?.level);

  if (level !== null && Number.isInteger(level) && level >= 0 && level <= 80) {
    next.hero_level = level;
    next.level = level;
  }
  if (stars !== null && Number.isInteger(stars) && stars >= 0 && stars <= 5) {
    const existingStage = finiteNumber(existing.star_stage);
    if (existingStage === null || existingStage % 6 === 0) {
      next.stars = stars;
      next.star_stage = stars * 6;
    } else {
      // MightPulse reports whole stars, not the six in-star ascension tiers.
      // Keep a manually recorded partial tier rather than silently erasing it.
      next.provider_stars = stars;
    }
  }
  if (weaponLevel !== null && Number.isInteger(weaponLevel) && weaponLevel >= 0 && weaponLevel <= 10) {
    next.weapon_level = weaponLevel;
    next.exclusive_weapon_level = weaponLevel;
  }

  if (Array.isArray(providerHero.skill_levels) && providerHero.skill_levels.length > 0) {
    const oldSkills = Array.isArray(existing.skills)
      ? existing.skills
      : [existing.skills?.skill_1, existing.skills?.skill_2, existing.skills?.skill_3, existing.skills?.skill_4];
    const skillValues = [0, 1, 2, 3].map((index) => {
      const providerLevel = finiteNumber(providerHero.skill_levels[index]?.level);
      return providerLevel !== null && Number.isInteger(providerLevel) && providerLevel >= 1 && providerLevel <= 5
        ? providerLevel : (oldSkills[index] ?? null);
    });
    next.skills = {
      skill_1: skillValues[0], skill_2: skillValues[1],
      skill_3: skillValues[2], skill_4: skillValues[3],
    };
  }

  if (Array.isArray(providerHero.gear) && providerHero.gear.length > 0) {
    const currentGear = Array.isArray(existing.gear) ? [...existing.gear] : [];
    for (const providerPiece of providerHero.gear) {
      const slot = normalizedGearSlot(providerPiece?.slot || providerPiece?.name);
      if (!slot) continue;
      const index = currentGear.findIndex((piece: any) => normalizedGearSlot(piece?.slot) === slot);
      const oldPiece = index >= 0 ? currentGear[index] : {};
      const rawEnhancement = finiteNumber(providerPiece?.enhancement_level ?? providerPiece?.gear_level);
      const rawMastery = finiteNumber(providerPiece?.refine_level ?? providerPiece?.mastery_level ?? providerPiece?.mastery);
      const enhancement = rawEnhancement !== null && Number.isInteger(rawEnhancement) && rawEnhancement >= 0 && rawEnhancement <= 200 ? rawEnhancement : null;
      const mastery = rawMastery !== null && Number.isInteger(rawMastery) && rawMastery >= 0 && rawMastery <= 20 ? rawMastery : null;
      const quality = normalizedGearQuality(providerPiece?.quality_key ?? providerPiece?.quality_label, providerPiece?.red);
      if (enhancement === null && mastery === null && quality === null) continue;
      const mergedPiece = {
        ...oldPiece,
        slot,
        ...(enhancement !== null ? { enhancement } : {}),
        ...(mastery !== null ? { mastery } : {}),
        ...(quality !== null ? { rarity: quality } : {}),
        provider_gear_name: providerPiece?.name ?? oldPiece.provider_gear_name ?? null,
      };
      if (index >= 0) currentGear[index] = mergedPiece;
      else currentGear.push(mergedPiece);
    }
    next.gear = currentGear;
  }

  next.synced_from_arena = {
    provider: "MightPulse",
    synced_at: syncedAt,
  };
  return next;
}


const GOVERNOR_GEAR_PLAN_SLOTS: Record<string, string> = {
  helmet: "cap", hood: "cap", cap: "cap",
  charm: "watch", charmstone: "watch", watch: "watch",
  chest: "coat", cloak: "coat", coat: "coat",
  legs: "pants", breeches: "pants", pants: "pants",
  accessory: "belt", ring: "belt", belt: "belt",
  weapon: "weapon", staff: "weapon",
};
const GOVERNOR_CHARM_TROOP_CODES: Record<string, number> = {
  cap: 2, watch: 2, coat: 1, pants: 1, belt: 3, weapon: 3,
};
// The planner uses charm-family keys, not Governor Gear slot keys.
const GOVERNOR_CHARM_PLAN_KEYS: Record<string, string> = {
  cap: "hood", watch: "charmstone",
  coat: "cloak", pants: "breeches",
  belt: "ring", weapon: "staff",
};

function governorCharmStepFromProviderId(value: unknown, expectedTroopCode: number): number | null {
  const match = String(value ?? "").trim().match(/^([123])(\d{2})([1-4])?$/);
  if (!match || Number(match[1]) !== expectedTroopCode) return null;
  const level = Number(match[2]);
  const status = Number(match[3] ?? 0);
  if (!Number.isInteger(level) || level < 1 || level > 22) return null;
  const step = level <= 5 ? level : 5 + (level - 5) * 5 + status;
  return step >= 1 && step <= 90 ? step : null;
}

async function applyGovernorGearAndCharms(
  admin: ReturnType<typeof createClient>,
  accountId: string,
  governorGear: Record<string, any>,
  syncedAt: string,
) {
  const items = Array.isArray(governorGear?.items) ? governorGear.items : [];
  if (governorGear?.hidden === true || items.length === 0) {
    return { applied: false, gear_pieces_updated: 0, charms_updated: 0, charms_unmapped: 0 };
  }

  const { data: gearRecord, error: gearReadError } = await admin.from("account_records")
    .select("id,data").eq("account_id", accountId).eq("category", "governor_gear")
    .eq("record_name", "Governor Gear Plan").maybeSingle();
  if (gearReadError) throw new Error("Could not load the Governor Gear plan.");
  const { data: charmRecord, error: charmReadError } = await admin.from("account_records")
    .select("id,data").eq("account_id", accountId).eq("category", "charms")
    .eq("record_name", "Governor Charms Plan").maybeSingle();
  if (charmReadError) throw new Error("Could not load the Governor Charms plan.");

  const gearData = gearRecord?.data && typeof gearRecord.data === "object" ? gearRecord.data as Record<string, any> : {};
  const gearPieces = { ...(gearData.pieces ?? {}) };
  let gearUpdated = 0;
  let charmsUpdated = 0;
  let charmsUnmapped = 0;

  const charmData = charmRecord?.data && typeof charmRecord.data === "object" ? charmRecord.data as Record<string, any> : {};
  const charmPieces = { ...(charmData.pieces ?? {}) };
  // Remove legacy keys written by the previous incorrect slot mapping.
  let legacyCharmKeysRemoved = 0;
  for (const prefix of ["cap", "watch", "coat", "pants", "belt", "weapon"]) {
    for (let slot = 1; slot <= 3; slot++) {
      const legacyKey = prefix + "_" + slot;
      if (Object.prototype.hasOwnProperty.call(charmPieces, legacyKey)) {
        delete charmPieces[legacyKey];
        legacyCharmKeysRemoved++;
      }
    }
  }

  for (const item of items) {
    const rawSlot = String(item?.slot ?? "").trim().toLowerCase();
    const slotKey = GOVERNOR_GEAR_PLAN_SLOTS[rawSlot];
    if (!slotKey) continue;

    const strengthLevel = finiteNumber(item?.strength_level);
    if (strengthLevel !== null && Number.isInteger(strengthLevel) && strengthLevel >= 0 && strengthLevel <= 186) {
      const previous = gearPieces[slotKey] && typeof gearPieces[slotKey] === "object" ? gearPieces[slotKey] : {};
      const current = strengthLevel;
      const target = Math.max(current, Math.min(186, finiteNumber(previous.target) ?? current));
      if (previous.current !== current || previous.target !== target) gearUpdated++;
      gearPieces[slotKey] = { ...previous, current, target };
    }

    const gems = Array.isArray(item?.gems) ? item.gems : [];
    for (const gem of gems) {
      const gemSlot = finiteNumber(gem?.slot);
      if (gemSlot === null || !Number.isInteger(gemSlot) || gemSlot < 1 || gemSlot > 3) {
        charmsUnmapped++;
        continue;
      }
      const current = governorCharmStepFromProviderId(gem?.id, GOVERNOR_CHARM_TROOP_CODES[slotKey]);
      if (current === null) {
        charmsUnmapped++;
        continue;
      }
      const charmFamily = GOVERNOR_CHARM_PLAN_KEYS[slotKey];
      if (!charmFamily) {
        charmsUnmapped++;
        continue;
      }
      const key = charmFamily + "_" + gemSlot;
      const previous = charmPieces[key] && typeof charmPieces[key] === "object" ? charmPieces[key] : {};
      const target = Math.max(current, Math.min(90, finiteNumber(previous.target) ?? current));
      if (previous.current !== current || previous.target !== target) charmsUpdated++;
      charmPieces[key] = { ...previous, current, target };
    }
  }

  if (gearUpdated > 0) {
    const nextData = { ...gearData, pieces: gearPieces, updated_at: syncedAt };
    const { error } = await admin.from("account_records").upsert({
      account_id: accountId, category: "governor_gear", record_name: "Governor Gear Plan", data: nextData,
    }, { onConflict: "account_id,category,record_name" });
    if (error) throw new Error("Could not apply MightPulse Governor Gear to its planner.");
  }
  if (charmsUpdated > 0 || legacyCharmKeysRemoved > 0) {
    const nextData = { ...charmData, pieces: charmPieces, updated_at: syncedAt };
    const { error } = await admin.from("account_records").upsert({
      account_id: accountId, category: "charms", record_name: "Governor Charms Plan", data: nextData,
    }, { onConflict: "account_id,category,record_name" });
    if (error) throw new Error("Could not apply MightPulse Governor Charms to their planner.");
  }

  return {
    applied: gearUpdated > 0 || charmsUpdated > 0 || legacyCharmKeysRemoved > 0,
    gear_pieces_updated: gearUpdated,
    charms_updated: charmsUpdated,
    charms_legacy_keys_removed: legacyCharmKeysRemoved,
    charms_unmapped: charmsUnmapped,
  };
}


const MYSTIC_TRIAL_RANKS = [
  { key: "colosseum", rankType: 21, names: ["coliseum", "colosseum"] },
  { key: "forest", rankType: 22, names: ["forestoflife", "forest"] },
  { key: "crystal", rankType: 23, names: ["crystalcave", "crystal"] },
  { key: "knowledge", rankType: 24, names: ["knowledgenexus", "knowledgecenter", "knowledge"] },
  { key: "molten", rankType: 25, names: ["moltenfort", "moltenfortress", "molten"] },
  { key: "radiation", rankType: 26, names: ["radiantspire", "radiationtower", "radiation"] },
];

async function applyMysticTrialsProgress(
  admin: ReturnType<typeof createClient>,
  accountId: string,
  ranks: any,
  syncedAt: string,
) {
  const leaderboards = Array.isArray(ranks?.leaderboards) ? ranks.leaderboards
    : Array.isArray(ranks?.boards) ? ranks.boards
    : Array.isArray(ranks?.data?.leaderboards) ? ranks.data.leaderboards : [];
  if (!leaderboards.length) return { applied: false, floors_updated: 0, status: "no_leaderboards" };

  const { data: existing, error: readError } = await admin.from("account_records")
    .select("id,data").eq("account_id", accountId).eq("category", "mystery_trials")
    .eq("record_name", "Mystic Trials Progress").maybeSingle();
  if (readError) throw new Error("Could not load Mystic Trials progress.");
  const previous = existing?.data && typeof existing.data === "object" ? existing.data as Record<string, any> : {};
  const floors = { ...(previous.floors ?? {}) };
  let updated = 0;
  const appliedStages: Record<string, string> = {};

  for (const spec of MYSTIC_TRIAL_RANKS) {
    const row = leaderboards.find((item: any) => {
      const rankType = finiteNumber(item?.rank_type ?? item?.type_id);
      const name = String(item?.name ?? item?.label ?? item?.title ?? "").toLowerCase().replace(/[^a-z]/g, "");
      return rankType === spec.rankType || spec.names.includes(name);
    });
    const stage = String(row?.value_label ?? row?.stage_label ?? row?.best_stage ?? "").trim();
    if (!/^\d{1,3}-\d{1,2}$/.test(stage)) continue;
    const oldFloor = floors[spec.key] && typeof floors[spec.key] === "object" ? floors[spec.key] : {};
    if (oldFloor.best_stage !== stage || oldFloor.best_stage_source !== "MightPulse") updated++;
    floors[spec.key] = { ...oldFloor, best_stage: stage, best_stage_source: "MightPulse", best_stage_synced_at: syncedAt };
    appliedStages[spec.key] = stage;
  }

  if (updated > 0) {
    const nextData = { ...previous, floors, updated_at: syncedAt, synced_from: "MightPulse" };
    const { error } = await admin.from("account_records").upsert({
      account_id: accountId, category: "mystery_trials", record_name: "Mystic Trials Progress", data: nextData,
    }, { onConflict: "account_id,category,record_name" });
    if (error) throw new Error("Could not apply synced Mystic Trials stages.");
  }
  return { applied: updated > 0, floors_updated: updated, stages: appliedStages, status: Object.keys(appliedStages).length ? "synced" : "no_stage_labels" };
}

async function applyProviderPets(
  admin: ReturnType<typeof createClient>,
  accountId: string,
  providerPets: unknown,
  syncedAt: string,
) {
  const rows = Array.isArray(providerPets) ? providerPets
    : providerPets && typeof providerPets === "object" ? [providerPets as Record<string, any>] : [];
  if (!rows.length) return { status: "not_provided", updated: 0, unmatched: 0 };

  const { data: savedPets, error } = await admin.from("account_records")
    .select("id,record_name,data").eq("account_id", accountId).eq("category", "pets");
  if (error) throw new Error("Could not load saved pet records.");
  const catalog: Record<string, { generation: number; maxLevel: number }> = {
    graywolf:{generation:1,maxLevel:50}, lynx:{generation:1,maxLevel:60},
    bison:{generation:1,maxLevel:60}, cheetah:{generation:2,maxLevel:70},
    moose:{generation:2,maxLevel:70}, lion:{generation:3,maxLevel:80},
    grizzlybear:{generation:3,maxLevel:80}, giantrhino:{generation:4,maxLevel:100},
    mightybison:{generation:4,maxLevel:100}, alphablackpanther:{generation:5,maxLevel:100},
    greatmoose:{generation:5,maxLevel:100}, regalwhitelion:{generation:6,maxLevel:100},
    ironcladwarelephant:{generation:6,maxLevel:100}, ironcladwarbear:{generation:7,maxLevel:100},
  };
  const keyOf = (value: unknown) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const byName = new Map((savedPets ?? []).map((record: any) => [keyOf(record.record_name), record]));
  let updated = 0, unmatched = 0;
  for (const row of rows) {
    const name = String(row?.name ?? row?.pet_name ?? "").trim();
    const key = keyOf(name);
    const spec = catalog[key];
    if (!spec) { unmatched++; continue; }
    const old = byName.get(key) as any;
    const previous = old?.data && typeof old.data === "object" ? old.data : {};
    const next: Record<string, any> = {
      ...previous, pet_name: name, generation: spec.generation, max_level: spec.maxLevel,
      auto_sync_source: "MightPulse", auto_synced_at: syncedAt,
    };
    const level = finiteNumber(row.level ?? row.lv);
    if (level !== null && Number.isInteger(level) && level >= 0 && level <= spec.maxLevel) next.level = level;
    const breakthrough = finiteNumber(row.breakthrough_level ?? row.break_lv);
    if (breakthrough !== null && Number.isInteger(breakthrough) && breakthrough >= 0 && breakthrough <= 10) next.breakthrough_level = breakthrough;
    const skill = finiteNumber(row.skill_level ?? row.use_skill_lv ?? row.use_skill_info?.use_skill_lv);
    if (skill !== null && Number.isInteger(skill) && skill >= 0 && skill <= 10) next.skill_level = skill;
    if (typeof row.is_unlock === "boolean") { next.unlocked = row.is_unlock; next.owned = row.is_unlock; }
    else if (typeof row.unlocked === "boolean") { next.unlocked = row.unlocked; next.owned = row.unlocked; }
    if (row.attr !== undefined) next.attributes = row.attr;
    if (row.wash_attr !== undefined) next.refined_attributes = row.wash_attr;
    if (row.pet_domestication_info !== undefined) next.domestication_info = row.pet_domestication_info;
    if (row.use_skill_info !== undefined) next.skill_info = row.use_skill_info;
    const payload = { account_id: accountId, category: "pets", record_name: name, data: next };
    const result = old
      ? await admin.from("account_records").update({ record_name: name, data: next }).eq("id", old.id).eq("account_id", accountId).eq("category", "pets")
      : await admin.from("account_records").insert(payload);
    if (result.error) throw new Error("Could not save automatically synced pet data.");
    updated++;
  }
  return { status: updated ? "synced" : "no_matches", updated, unmatched };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  // Read the exact secret name already configured by the user in Supabase.
  const rawMightPulseKey = Deno.env.get("Command-Lynx");
  const mightPulseKey = rawMightPulseKey
    ?.normalize("NFKC")
    .replace(/[\p{Cf}\p{White_Space}\uFEFF]/gu, "")
    .replace(/^(["'“”‘’])(.*)\1$/, "$2");

  if (!supabaseUrl || !serviceKey) return json({ error: "server_not_configured" }, 500);
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "unauthorized" }, 401);

  // The gateway already verifies the user's JWT (verify_jwt=true). Resolve the user
  // through the service client to avoid anon/publishable-key auth lookup mismatches.
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "unauthorized", detail: authError?.message ?? "User token could not be resolved." }, 401);

  let body: { account_id?: string } = {};
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  if (!body.account_id || typeof body.account_id !== "string") return json({ error: "account_id_required" }, 400);
  const { data: account, error: accountError } = await admin
    .from("player_accounts")
    .select("id,owner_id,account_name,kingdom,player_name,total_power,metadata,external_player_id")
    .eq("id", body.account_id)
    .eq("owner_id", authData.user.id)
    .maybeSingle();
  if (accountError) return json({ error: "account_lookup_failed" }, 500);
  if (!account) return json({ error: "account_not_found" }, 404);
  if (!account.external_player_id) return json({ error: "governor_id_missing" }, 422);

  const startedAt = new Date().toISOString();
  const { data: run, error: runError } = await admin.from("account_sync_runs").insert({
    account_id: account.id, source: "mightpulse", status: "running", started_at: startedAt,
    records_received: 0, details: { provider: "MightPulse", governor_id: account.external_player_id },
  }).select("id").single();
  if (runError || !run) return json({ error: "sync_run_create_failed" }, 500);

  const finish = async (status: "success" | "partial" | "failed", errorCode: string | null, errorMessage: string | null, details: Record<string, unknown>, received = 0) => {
    await admin.from("account_sync_runs").update({
      status, finished_at: new Date().toISOString(), error_code: errorCode,
      error_message: errorMessage, records_received: received, details,
    }).eq("id", run.id).eq("account_id", account.id);
    await admin.from("player_accounts").update({
      sync_status: status, last_sync_error: errorMessage,
      ...(status === "success" || status === "partial" ? { last_synced_at: new Date().toISOString(), data_source: "mightpulse", source_version: "v1" } : {}),
    }).eq("id", account.id).eq("owner_id", authData.user.id);
  };

  if (!mightPulseKey) {
    await finish("failed", "mightpulse_secret_missing", "MIGHTPULSE_API_KEY or command-Lynx is missing from Supabase Edge Function secrets.", { provider: "MightPulse", setup_required: true });
    return json({ error: "mightpulse_secret_missing", message: "MIGHTPULSE_API_KEY or command-Lynx is missing from Supabase Edge Function secrets. Add the key in Supabase > Edge Functions > Secrets, then retry." }, 503);
  }

  // Header values must be ASCII. Log only safe diagnostics, never the key.
  const normalizedMightPulseKey = mightPulseKey;
  const invalidKeyPositions = normalizedMightPulseKey
    ? Array.from(normalizedMightPulseKey).flatMap((char, index) => char.charCodeAt(0) > 0x7e || char.charCodeAt(0) < 0x21 ? [index] : [])
    : [];
  if (normalizedMightPulseKey && invalidKeyPositions.length > 0) {
    await finish("failed", "mightpulse_key_invalid_encoding", "The configured API key contains unsupported characters. Replace the Supabase secret with the raw MightPulse key beginning with kss_, without quotes or extra text.", {
      provider: "MightPulse", key_present: true, key_ascii: false,
      key_length: normalizedMightPulseKey.length, invalid_character_positions: invalidKeyPositions.slice(0, 10),
      expected_prefix: normalizedMightPulseKey.startsWith("kss_"),
    });
    return json({ error: "mightpulse_key_invalid_encoding", message: "The configured API key is not valid for an HTTP header. Replace the Supabase secret with the raw MightPulse key beginning with kss_, without quotes or extra text." }, 422);
  }
  if (normalizedMightPulseKey && !normalizedMightPulseKey.startsWith("kss_")) {
    await finish("failed", "mightpulse_key_format_unexpected", "The configured key does not have the documented MightPulse kss_ prefix.", {
      provider: "MightPulse", key_present: true, key_length: normalizedMightPulseKey.length, expected_prefix: false,
    });
    return json({ error: "mightpulse_key_format_unexpected", message: "The saved value does not look like a MightPulse API key. Use the raw key beginning with kss_." }, 422);
  }

  try {
    const url = new URL("https://api.mightpulse.com/v1/players/" + encodeURIComponent(account.external_player_id));
    url.searchParams.set("include", "base,heroes,ranks,gov_gear");
    url.searchParams.set("wait", "20");
    const response = await fetch(url, {
      headers: { "Authorization": "Bearer " + normalizedMightPulseKey, "Accept": "application/json" },
      signal: AbortSignal.timeout(35000),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.status === 202 || payload?.pending === true) {
      await finish("partial", "provider_pending", "MightPulse is still looking up this player. Try again shortly.", { provider: "MightPulse", pending: true, retry_after: response.headers.get("Retry-After") ?? payload?.retry_after ?? null });
      return json({ ok: false, pending: true, retry_after: response.headers.get("Retry-After") ?? payload?.retry_after ?? null, message: "Player lookup is pending. Try again shortly." }, 202);
    }
    if (!response.ok || payload?.ok === false) {
      const code = typeof payload?.error === "string" ? payload.error : "provider_http_" + response.status;
      const safeMessage = response.status === 401 ? "MightPulse rejected the API key." :
        response.status === 404 ? "Governor ID was not found by MightPulse." :
        response.status === 429 ? "MightPulse rate limit reached. Try again later." :
        "MightPulse request failed (" + response.status + ").";
      await finish("failed", code, safeMessage, { provider: "MightPulse", http_status: response.status });
      return json({ error: code, message: safeMessage }, response.status === 429 ? 429 : 502);
    }

    const player = payload?.player ?? {};
    const heroes = Array.isArray(payload?.heroes) ? payload.heroes : [];
    const ranks = payload?.ranks ?? null;
    const governorGear = payload?.gov_gear ?? null;
    // Per-pet details are not currently part of MightPulse documented sections; consume them only if provider supplies them.
    const providerPets = payload?.pets ?? payload?.pet_info ?? payload?.pet ?? null;
    const hasBase = Object.keys(player).length > 0;
    if (!hasBase && !heroes.length && !ranks && !governorGear) {
      await finish("partial", "empty_provider_payload", "MightPulse returned no player sections.", { provider: "MightPulse", fresh: payload?.fresh ?? null, refresh: payload?.refresh ?? null });
      return json({ ok: false, message: "MightPulse returned no player data for this account." }, 502);
    }

    const metadata = {
      ...(account.metadata && typeof account.metadata === "object" ? account.metadata : {}),
      mightpulse: {
        uid: payload?.uid ?? player?.uid ?? null,
        governor_id: payload?.governor_id ?? player?.governor_id ?? account.external_player_id,
        fresh: payload?.fresh ?? null, cached_at: payload?.cached_at ?? null,
        age_seconds: payload?.age_seconds ?? null, refresh: payload?.refresh ?? null,
        retry_after: payload?.retry_after ?? null, synced_at: new Date().toISOString(),
      },
    };
    const accountUpdate: Record<string, unknown> = { metadata };
    if (player?.nick_name) accountUpdate.player_name = player.nick_name;
    if (Number.isFinite(Number(player?.kid))) accountUpdate.kingdom = Number(player.kid);
    if (Number.isFinite(Number(player?.power))) accountUpdate.total_power = Number(player.power);
    const { error: updateError } = await admin.from("player_accounts").update(accountUpdate).eq("id", account.id).eq("owner_id", authData.user.id);
    if (updateError) throw new Error("Could not update the account profile.");

    const profileData = {
      provider: "MightPulse", synced_at: new Date().toISOString(),
      fresh: payload?.fresh ?? null, cached_at: payload?.cached_at ?? null,
      age_seconds: payload?.age_seconds ?? null, refresh: payload?.refresh ?? null,
      player, heroes, ranks, gov_gear: governorGear,
    };
    const { error: recordError } = await admin.from("account_records").upsert({
      account_id: account.id, category: "game_sync", record_name: "MightPulse Profile", data: profileData,
    }, { onConflict: "account_id,category,record_name" });
    if (recordError) throw new Error("Could not save the provider profile.");

    // Kingdom boards expose aggregate power rankings, not individual progression levels.
    // Fetch all supported boards in one request to avoid multiplying provider API usage per account.
    const petKingdom = finiteNumber(player?.kid ?? account.kingdom);
    const progressionBoardSync: Record<string, any> = {};
    let petPowerSync: Record<string, unknown> = { status: "unavailable" };
    if (petKingdom !== null && Number.isInteger(petKingdom) && petKingdom > 0) {
      try {
        const boardsUrl = new URL("https://api.mightpulse.com/v1/kingdoms/" + petKingdom);
        boardsUrl.searchParams.set("include", "boards");
        boardsUrl.searchParams.set("limit", "100");
        const boardsResponse = await fetch(boardsUrl, {
          headers: { "Authorization": "Bearer " + normalizedMightPulseKey, "Accept": "application/json" },
          signal: AbortSignal.timeout(20000),
        });
        const boardsPayload = await boardsResponse.json().catch(() => ({}));
        const rawBoards = boardsPayload?.boards ?? boardsPayload?.data?.boards ?? boardsPayload?.kingdom?.boards ?? [];
        const boardEntries: Array<[string, any]> = Array.isArray(rawBoards)
          ? rawBoards.map((board: any) => [String(board?.key ?? board?.slug ?? board?.name ?? board?.type ?? ""), board])
          : rawBoards && typeof rawBoards === "object" ? Object.entries(rawBoards) : [];
        const requestedBoards = [
          { key: "pet_power", label: "Pet" },
          { key: "master_power", label: "Master" },
          { key: "building_power", label: "Building" },
          { key: "research_power", label: "Research" },
          { key: "troop_power", label: "Troop" },
        ];
        for (const spec of requestedBoards) {
          const found = boardEntries.find(([key, board]) => {
            const normalized = String(board?.key ?? board?.slug ?? board?.name ?? board?.type ?? key)
              .toLowerCase().replace(/[^a-z]/g, "");
            return normalized === spec.key.replace(/_/g, "");
          });
          const board = found?.[1] ?? null;
          const rows = Array.isArray(board?.rows) ? board.rows
            : Array.isArray(board?.leaderboard?.rows) ? board.leaderboard.rows
            : Array.isArray(board?.data?.rows) ? board.data.rows : [];
          const ownRow = rows.find((row: any) =>
            String(row?.governor_id ?? row?.fid ?? row?.player_id ?? "") === String(account.external_player_id)
          );
          const boardStatus = !boardsResponse.ok || boardsPayload?.ok === false
            ? (boardsResponse.status === 404 ? "board_unavailable" : "provider_error")
            : !board ? "board_unavailable"
            : ownRow ? "ranked" : "not_in_top_100";
          const snapshot = {
            provider: "MightPulse", board: spec.key, kingdom: petKingdom,
            governor_id: account.external_player_id, status: boardStatus,
            score: ownRow ? finiteNumber(ownRow.score ?? ownRow.value) : null,
            rank: ownRow ? finiteNumber(ownRow.rank ?? ownRow.kingdom_rank) : null,
            count: finiteNumber(board?.count ?? board?.total ?? rows.length) ?? rows.length,
            updated_at: board?.updated_at ?? boardsPayload?.updated_at ?? null,
            cached_at: boardsPayload?.cached_at ?? null, synced_at: new Date().toISOString(),
          };
          progressionBoardSync[spec.key] = snapshot;
          const { error: boardSaveError } = await admin.from("account_records").upsert({
            account_id: account.id, category: "game_sync",
            record_name: "MightPulse " + spec.label + " Power", data: snapshot,
          }, { onConflict: "account_id,category,record_name" });
          if (boardSaveError) throw new Error("Could not save the " + spec.label + " Power board snapshot.");
          if (spec.key === "pet_power") petPowerSync = {
            status: snapshot.status, score: snapshot.score, rank: snapshot.rank, kingdom: petKingdom,
          };
        }
        const { error: boardsSaveError } = await admin.from("account_records").upsert({
          account_id: account.id, category: "game_sync", record_name: "MightPulse Progression Boards",
          data: { provider: "MightPulse", kingdom: petKingdom, boards: progressionBoardSync, synced_at: new Date().toISOString() },
        }, { onConflict: "account_id,category,record_name" });
        if (boardsSaveError) throw new Error("Could not save progression board status.");
      } catch (boardError) {
        const message = boardError instanceof Error ? boardError.message : "Kingdom board lookup failed.";
        for (const spec of ["pet_power", "master_power", "building_power", "research_power", "troop_power"]) {
          progressionBoardSync[spec] = { status: "provider_error", message };
        }
        petPowerSync = { status: "provider_error", message };
        await admin.from("account_records").upsert({
          account_id: account.id, category: "game_sync", record_name: "MightPulse Progression Boards",
          data: { provider: "MightPulse", kingdom: petKingdom, boards: progressionBoardSync, synced_at: new Date().toISOString() },
        }, { onConflict: "account_id,category,record_name" });
      }
    }

    let received = 1;
    const canApplyArenaData = payload?.fresh !== false;
    const governorGearSync = canApplyArenaData && governorGear?.hidden !== true && Array.isArray(governorGear?.items)
      ? await applyGovernorGearAndCharms(admin, account.id, governorGear, profileData.synced_at)
      : { applied: false, gear_pieces_updated: 0, charms_updated: 0, charms_unmapped: 0, skipped_stale: !canApplyArenaData, hidden: governorGear?.hidden === true };
    const mysticTrialsSync = canApplyArenaData && ranks
      ? await applyMysticTrialsProgress(admin, account.id, ranks, profileData.synced_at)
      : { applied: false, floors_updated: 0, status: "skipped_stale_or_missing_ranks" };
    const petSync = canApplyArenaData && providerPets !== null
      ? await applyProviderPets(admin, account.id, providerPets, profileData.synced_at)
      : { status: "not_provided_by_provider", updated: 0, unmatched: 0 };
    const { error: petSyncRecordError } = await admin.from("account_records").upsert({
      account_id: account.id, category: "game_sync", record_name: "MightPulse Pet Details",
      data: { provider: "MightPulse", ...petSync, synced_at: profileData.synced_at },
    }, { onConflict: "account_id,category,record_name" });
    if (petSyncRecordError) throw new Error("Could not save automatic pet sync status.");
    const { data: savedHeroes, error: savedHeroesError } = await admin
      .from("account_records")
      .select("id,record_name,data")
      .eq("account_id", account.id)
      .eq("category", "heroes");
    if (savedHeroesError) throw new Error("Could not load saved hero records.");

    const savedHeroesByName = new Map<string, any>();
    for (const record of savedHeroes ?? []) savedHeroesByName.set(heroKey(record.record_name), record);
    let arenaHeroesUpdated = 0;
    let arenaHeroesAdded = 0;
    let arenaHeroesUnmatched = 0;
    let arenaGearPiecesUpdated = 0;
    let arenaMasteryPiecesUpdated = 0;
    let nextDisplayOrder = (savedHeroes ?? []).reduce((max: number, record: any) =>
      Math.max(max, finiteNumber(record.data?.display_order) ?? -1), -1) + 1;

    // The fresh Arena defense lineup is the source of truth for which heroes must exist in My Heroes.
    for (const hero of heroes) {
      const heroName = typeof hero?.name === "string" ? hero.name : "";
      if (!heroName) continue;
      const providerData = {
        ...hero, provider: "MightPulse", synced_at: profileData.synced_at,
        provider_fresh: payload?.fresh ?? null, provider_cached_at: payload?.cached_at ?? null,
      };
      const { error } = await admin.from("account_records").upsert({
        account_id: account.id, category: "provider_heroes", record_name: heroName,
        data: providerData,
      }, { onConflict: "account_id,category,record_name" });
      if (error) throw new Error("Could not save provider hero data.");
      received++;

      if (!canApplyArenaData) continue;
      let savedHero = savedHeroesByName.get(heroKey(heroName)) as any;
      if (!savedHero) {
        const newData = createArenaHeroData(hero, profileData.synced_at, nextDisplayOrder++);
        const { data: insertedHero, error: insertHeroError } = await admin.from("account_records").upsert({
          account_id: account.id,
          category: "heroes",
          record_name: heroName,
          data: newData,
        }, { onConflict: "account_id,category,record_name" })
          .select("id,record_name,data")
          .single();
        if (insertHeroError || !insertedHero) throw new Error("Could not automatically add a new Arena hero to My Heroes.");
        savedHero = insertedHero;
        savedHeroesByName.set(heroKey(heroName), savedHero);
        arenaHeroesAdded++;
        const newSyncedGear = (Array.isArray(newData.gear) ? newData.gear : [])
          .filter((piece: any) => !!normalizedGearSlot(piece?.slot) && !!piece?.provider_gear_name);
        arenaGearPiecesUpdated += newSyncedGear.length;
        arenaMasteryPiecesUpdated += newSyncedGear.filter((piece: any) => finiteNumber(piece?.mastery) !== null).length;
      }

      const previousGear = Array.isArray(savedHero.data?.gear) ? savedHero.data.gear : [];
      const nextData = mergeArenaHeroData(savedHero.data, hero, profileData.synced_at);
      const nextGear = Array.isArray(nextData.gear) ? nextData.gear : [];
      const changedGearSlots = new Set(nextGear
        .filter((piece: any) => {
          const slot = normalizedGearSlot(piece?.slot);
          const before = previousGear.find((oldPiece: any) => normalizedGearSlot(oldPiece?.slot) === slot);
          return !!slot && !!piece?.provider_gear_name &&
            (before?.enhancement !== piece?.enhancement || before?.mastery !== piece?.mastery || before?.rarity !== piece?.rarity);
        })
        .map((piece: any) => normalizedGearSlot(piece.slot)));
      const changedMasterySlots = new Set(nextGear
        .filter((piece: any) => {
          const slot = normalizedGearSlot(piece?.slot);
          const before = previousGear.find((oldPiece: any) => normalizedGearSlot(oldPiece?.slot) === slot);
          return !!slot && !!piece?.provider_gear_name && before?.mastery !== piece?.mastery && finiteNumber(piece?.mastery) !== null;
        })
        .map((piece: any) => normalizedGearSlot(piece.slot)));
      const previousComparable = { ...(savedHero.data ?? {}) };
      const nextComparable = { ...nextData };
      delete previousComparable.synced_from_arena;
      delete nextComparable.synced_from_arena;
      if (JSON.stringify(previousComparable) === JSON.stringify(nextComparable)) continue;

      const { error: heroUpdateError } = await admin.from("account_records")
        .update({ data: nextData })
        .eq("id", savedHero.id)
        .eq("account_id", account.id)
        .eq("category", "heroes");
      if (heroUpdateError) throw new Error("Could not apply synced Arena hero data.");
      arenaHeroesUpdated++;
      arenaGearPiecesUpdated += changedGearSlots.size;
      arenaMasteryPiecesUpdated += changedMasterySlots.size;
    }

    const arenaSync = {
      applied: canApplyArenaData && (arenaHeroesAdded > 0 || arenaHeroesUpdated > 0),
      skipped_stale: !canApplyArenaData,
      heroes_added: arenaHeroesAdded,
      heroes_updated: arenaHeroesUpdated,
      heroes_unmatched: arenaHeroesUnmatched,
      gear_pieces_updated: arenaGearPiecesUpdated,
      mastery_pieces_updated: arenaMasteryPiecesUpdated,
    };
    const sections = {
      base: hasBase, heroes: heroes.length > 0, ranks: !!ranks, governor_gear: !!governorGear,
      pet_power: progressionBoardSync.pet_power?.status === "ranked",
      master_power: progressionBoardSync.master_power?.status === "ranked",
      building_power: progressionBoardSync.building_power?.status === "ranked",
      research_power: progressionBoardSync.research_power?.status === "ranked",
      troop_power: progressionBoardSync.troop_power?.status === "ranked",
    };
    const capabilities = {
      pet_details: providerPets !== null ? "provider_payload_received" : "unsupported_by_provider",
      master_details: "unsupported_by_provider",
      building_levels: "unsupported_by_provider",
      research_levels: "unsupported_by_provider",
      troop_counts: "unsupported_by_provider",
      aggregate_boards: Object.fromEntries(Object.entries(progressionBoardSync).map(([key, value]: [string, any]) => [key, value?.status ?? "unavailable"])),
    };
    const complete = Object.values({ base: hasBase, heroes: heroes.length > 0, ranks: !!ranks, governor_gear: !!governorGear }).every(Boolean) && canApplyArenaData;
    await finish(complete ? "success" : "partial", canApplyArenaData ? null : "provider_stale_cache", canApplyArenaData ? null : "MightPulse returned cached data; Arena hero sync was skipped.", {
      provider: "MightPulse", sections, fresh: payload?.fresh ?? null,
      cached_at: payload?.cached_at ?? null, age_seconds: payload?.age_seconds ?? null,
      refresh: payload?.refresh ?? null, heroes_received: heroes.length,
      arena_sync: arenaSync, governor_gear_sync: governorGearSync, governor_gear_hidden: governorGear?.hidden === true,
      mystic_trials_sync: mysticTrialsSync,
      pet_power_sync: petPowerSync, pet_sync: petSync, progression_boards: progressionBoardSync, capabilities,
    }, received);
    return json({
      ok: true, status: complete ? "success" : "partial", sections,
      heroes_received: heroes.length, arena_sync: arenaSync, governor_gear_sync: governorGearSync, mystic_trials_sync: mysticTrialsSync, pet_power_sync: petPowerSync, pet_sync: petSync,
      progression_boards: progressionBoardSync, capabilities,
      fresh: payload?.fresh ?? null, cached_at: payload?.cached_at ?? null,
      age_seconds: payload?.age_seconds ?? null, refresh: payload?.refresh ?? null,
      records_received: received,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected sync error.";
    await finish("failed", "sync_failed", message, { provider: "MightPulse" });
    return json({ error: "sync_failed", message }, 500);
  }
});
