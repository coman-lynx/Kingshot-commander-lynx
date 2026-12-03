import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  // Support the configured secret name and the conventional env name.
  // Prefer the exact secret name the user configured; fall back to the conventional name only if absent.
  const rawMightPulseKey = Deno.env.get("Command-Lynx") ?? Deno.env.get("MIGHTPULSE_API_KEY");
  const mightPulseKey = rawMightPulseKey
    ?.normalize("NFKC")
    .replace(/[\p{Cf}\p{White_Space}\uFEFF]/gu, "")
    .replace(/^(["'“”‘’])(.*)\1$/, "$2");

  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "server_not_configured" }, 500);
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

    let received = 1;
    for (const hero of heroes) {
      const heroName = typeof hero?.name === "string" ? hero.name : "";
      if (!heroName) continue;
      const { error } = await admin.from("account_records").upsert({
        account_id: account.id, category: "provider_heroes", record_name: heroName,
        data: { ...hero, provider: "MightPulse", synced_at: profileData.synced_at },
      }, { onConflict: "account_id,category,record_name" });
      if (error) throw new Error("Could not save provider hero data.");
      received++;
    }
    const sections = { base: hasBase, heroes: heroes.length > 0, ranks: !!ranks, governor_gear: !!governorGear };
    const complete = Object.values(sections).every(Boolean);
    await finish(complete ? "success" : "partial", null, null, {
      provider: "MightPulse", sections, fresh: payload?.fresh ?? null,
      cached_at: payload?.cached_at ?? null, age_seconds: payload?.age_seconds ?? null,
      refresh: payload?.refresh ?? null, heroes_received: heroes.length,
      governor_gear_hidden: governorGear?.hidden === true,
    }, received);
    return json({ ok: true, status: complete ? "success" : "partial", sections, heroes_received: heroes.length, fresh: payload?.fresh ?? null, cached_at: payload?.cached_at ?? null, age_seconds: payload?.age_seconds ?? null, refresh: payload?.refresh ?? null, records_received: received });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected sync error.";
    await finish("failed", "sync_failed", message, { provider: "MightPulse" });
    return json({ error: "sync_failed", message }, 500);
  }
});
