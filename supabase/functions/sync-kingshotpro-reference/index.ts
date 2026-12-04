import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const FILES = [
  ["kingshotpro_heroes", "heroes.json", "Heroes"],
  ["kingshotpro_gear", "gear.json", "Governor Gear"],
  ["kingshotpro_pets", "pets.json", "Pets"],
  ["kingshotpro_buildings", "buildings.json", "Buildings"],
  ["kingshotpro_masters", "masters.json", "Masters"],
  ["kingshotpro_troops", "troops.json", "Troops"],
  ["kingshotpro_truegold", "truegold.json", "Truegold"],
  ["kingshotpro_war_academy", "war-academy.json", "War Academy"],
  ["kingshotpro_vip", "vip.json", "VIP"],
  ["kingshotpro_charms", "charm.json", "Governor Charms"],
  ["kingshotpro_hero_xp", "hero-xp.json", "Hero XP"],
  ["kingshotpro_shards", "shards.json", "Hero Shards"],
  ["kingshotpro_kvk", "kvk.json", "KvK Scoring"],
  ["kingshotpro_events", "events.json", "Events"],
] as const;

function recordCount(value: any) {
  if (Number.isInteger(value?._meta?.count)) return value._meta.count;
  const arrays = Object.entries(value || {}).filter(([, item]) => Array.isArray(item)) as Array<[string, unknown[]]>;
  return arrays.length ? arrays.reduce((sum, [, rows]) => sum + rows.length, 0) : null;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization") || "";
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return json({ ok: false, error: "unauthorized" }, 401);
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { data: source, error: sourceError } = await admin.from("game_reference_sources").upsert({
      source_key: "kingshotpro", source_name: "KingshotPro", base_url: "https://kingshotpro.com/data/",
      source_type: "community_database", authority_rank: 2,
      notes: "Open CC-BY-4.0 JSON datasets. Attribute KingshotPro (kingshotpro.com); preserve per-dataset provenance and verification dates. Independent community source, not affiliated with Century Games.",
      is_active: true,
    }, { onConflict: "source_key" }).select("id").single();
    if (sourceError || !source) throw sourceError || new Error("source_registration_failed");

    const results: Array<{ key: string; status: string; count?: number; error?: string }> = [];
    for (const [key, file, label] of FILES) {
      try {
        const response = await fetch("https://kingshotpro.com/data/" + file, { headers: { "Accept": "application/json" } });
        if (!response.ok) throw new Error("source_http_" + response.status);
        const data = await response.json();
        if (!data || typeof data !== "object" || !data._meta) throw new Error("invalid_dataset_metadata");
        const meta = data._meta;
        const confidence = String(meta?.provenance?.confidence || "").toLowerCase();
        const verified = confidence === "verified";
        const count = recordCount(data);
        const row = {
          dataset_key: key,
          display_name: "KingshotPro · " + label,
          domain: key.replace("kingshotpro_", ""),
          source_id: source.id,
          status: verified ? "verified" : "partial",
          confidence: verified ? "cross_checked" : "provisional",
          source_version: String(meta.updated || meta.verified || "undated"),
          source_url: "https://kingshotpro.com/data/" + file,
          retrieved_at: new Date().toISOString(),
          verified_at: meta.updated ? new Date(String(meta.updated)).toISOString() : null,
          record_count: count,
          data,
          notes: "CC-BY-4.0. Attribute KingshotPro (kingshotpro.com). Dataset confidence: " + String(meta?.provenance?.confidence || "unspecified") + ". Treat unverified/null fields as unknown; verify material upgrades in-game.",
        };
        const { error } = await admin.from("game_reference_datasets").upsert(row, { onConflict: "dataset_key" });
        if (error) throw error;
        results.push({ key, status: "updated", count: count ?? undefined });
      } catch (error) {
        results.push({ key, status: "failed", error: error instanceof Error ? error.message : "fetch_failed" });
      }
    }
    const updated = results.filter(item => item.status === "updated").length;
    return json({ ok: updated > 0, updated, total: FILES.length, results, attribution: "KingshotPro (kingshotpro.com) · CC-BY-4.0" }, updated > 0 ? 200 : 502);
  } catch (error) {
    console.error("sync-kingshotpro-reference", error);
    return json({ ok: false, error: error instanceof Error ? error.message : "unexpected_error" }, 500);
  }
});