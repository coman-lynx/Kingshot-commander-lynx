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
const API = "https://api.kingshotcommand.com";
const REDIRECT_URI = "https://coman-lynx.github.io/Kingshot-commander-lynx/oauth/kingshotcommand/callback";
const PROTOCOL = "2025-11-25";

function b64url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function randomToken(bytes = 32) {
  const value = new Uint8Array(bytes);
  crypto.getRandomValues(value);
  return b64url(value);
}
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return b64url(new Uint8Array(digest));
}
async function fetchJson(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  const body = await response.text();
  let parsed: any = null;
  try { parsed = body ? JSON.parse(body) : null; } catch { parsed = { raw: body.slice(0, 1000) }; }
  if (!response.ok) throw new Error(parsed?.error_description || parsed?.message || parsed?.error || `upstream_http_${response.status}`);
  return parsed;
}
function parseToolResult(result: any) {
  const content = result?.result?.content ?? result?.content ?? [];
  const text = Array.isArray(content) ? content.find((part: any) => part?.type === "text")?.text : null;
  if (typeof text === "string") {
    try { return JSON.parse(text); } catch { return { text }; }
  }
  return result?.result ?? result;
}
async function initializeAccountMcp(accessToken: string) {
  const headers = {
    "Authorization": `Bearer ${accessToken}`,
    "Content-Type": "application/json",
    "Accept": "application/json, text/event-stream",
    "MCP-Protocol-Version": PROTOCOL,
  };
  const initialized = await fetch(API + "/mcp/account", {
    method: "POST", headers,
    body: JSON.stringify({
      jsonrpc: "2.0", id: 0, method: "initialize",
      params: { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: "Kingshot Commander Lynx", version: "1.0.0" } },
    }),
  });
  const initBody = await initialized.json();
  if (!initialized.ok || initBody?.error) throw new Error(initBody?.error?.message || "mcp_initialize_failed");
  await fetch(API + "/mcp/account", {
    method: "POST", headers,
    body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
  });
  const listed = await fetch(API + "/mcp/account", {
    method: "POST", headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  const listBody = await listed.json();
  if (!listed.ok || listBody?.error) throw new Error(listBody?.error?.message || "mcp_tools_list_failed");
  const names = new Set((listBody?.result?.tools ?? []).map((tool: any) => tool.name));
  for (const name of ["get_my_profile", "get_my_goals", "get_my_inventory"]) {
    if (!names.has(name)) throw new Error("kingshotcommand_tool_unavailable:" + name);
  }
}
async function callAccountTool(accessToken: string, name: string) {
  const response = await fetch(API + "/mcp/account", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "Accept": "application/json, text/event-stream",
      "MCP-Protocol-Version": PROTOCOL,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: name, method: "tools/call", params: { name, arguments: {} } }),
  });
  const body = await response.text();
  let parsed: any;
  try { parsed = JSON.parse(body); } catch { throw new Error("mcp_invalid_response"); }
  if (response.status === 401) throw new Error("kingshotcommand_token_expired");
  if (!response.ok || parsed?.error || parsed?.result?.isError) {
    throw new Error(parsed?.error?.message || parseToolResult(parsed)?.message || "kingshotcommand_tool_failed");
  }
  return parseToolResult(parsed);
}
async function syncProfile(supabase: any, accountId: string, accessToken: string) {
  // The account endpoint is stateless, but MCP still requires initialization before tool calls.
  await initializeAccountMcp(accessToken);
  const names = ["get_my_profile", "get_my_goals", "get_my_inventory"] as const;
  const records: Array<{ account_id: string; category: string; record_name: string; data: Record<string, unknown> }> = [];
  for (const name of names) {
    const result = await callAccountTool(accessToken, name);
    const label = name === "get_my_profile" ? "Profile" : name === "get_my_goals" ? "Goals" : "Inventory";
    records.push({
      account_id: accountId,
      category: "game_sync",
      record_name: "KingshotCommand " + label,
      data: { provider: "KingshotCommand", synced_at: new Date().toISOString(), read_only: true, data: result && typeof result === "object" ? result : { value: result } },
    });
  }
  const { error } = await supabase.from("account_records").upsert(records, { onConflict: "account_id,category,record_name" });
  if (error) throw error;
  await supabase.from("external_oauth_connections").update({ last_synced_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("account_id", accountId).eq("provider", "kingshotcommand");
  return { records_received: records.length };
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
    const user = authData.user;
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const body = await req.json();
    const action = String(body.action || "");
    const accountId = String(body.account_id || "");
    if (!accountId) return json({ ok: false, error: "account_id_required" }, 400);
    const { data: account, error: accountError } = await admin.from("player_accounts").select("id,owner_id").eq("id", accountId).eq("owner_id", user.id).maybeSingle();
    if (accountError || !account) return json({ ok: false, error: "account_not_found" }, 404);

    if (action === "start") {
      const metadata = await fetchJson(API + "/.well-known/oauth-authorization-server");
      const registrationEndpoint = metadata.registration_endpoint;
      const authorizationEndpoint = metadata.authorization_endpoint;
      const tokenEndpoint = metadata.token_endpoint;
      if (!registrationEndpoint || !authorizationEndpoint || !tokenEndpoint) throw new Error("oauth_discovery_incomplete");
      if (!Array.isArray(metadata.code_challenge_methods_supported) ||
          !metadata.code_challenge_methods_supported.includes("S256")) {
        throw new Error("oauth_pkce_s256_not_supported");
      }
      const client = await fetchJson(registrationEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          client_name: "Kingshot Commander Lynx",
          redirect_uris: [REDIRECT_URI],
          grant_types: ["authorization_code", "refresh_token"],
          response_types: ["code"],
          token_endpoint_auth_method: "none",
        }),
      });
      if (!client.client_id) throw new Error("oauth_client_registration_failed");
      const state = randomToken(32);
      const verifier = randomToken(48);
      const challenge = await sha256(verifier);
      const stateHash = await sha256(state);
      const { error: pendingError } = await admin.from("oauth_pending_authorizations").insert({
        state_hash: stateHash, owner_id: user.id, account_id: accountId, provider: "kingshotcommand",
        client_id: client.client_id, redirect_uri: REDIRECT_URI, expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      });
      if (pendingError) throw pendingError;
      const url = new URL(authorizationEndpoint);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("client_id", client.client_id);
      url.searchParams.set("redirect_uri", REDIRECT_URI);
      url.searchParams.set("scope", "openid offline_access");
      url.searchParams.set("state", state);
      url.searchParams.set("code_challenge", challenge);
      url.searchParams.set("code_challenge_method", "S256");
      url.searchParams.set("resource", API + "/mcp/account");
      return json({ ok: true, authorization_url: url.toString(), state, verifier, account_id: accountId });
    }

    if (action === "exchange") {
      const code = String(body.code || "");
      const state = String(body.state || "");
      const verifier = String(body.code_verifier || "");
      if (!code || !state || !verifier) return json({ ok: false, error: "oauth_callback_missing_parameters" }, 400);
      const stateHash = await sha256(state);
      const { data: pending, error: pendingError } = await admin.from("oauth_pending_authorizations").select("*")
        .eq("state_hash", stateHash).eq("owner_id", user.id).eq("account_id", accountId).eq("provider", "kingshotcommand").maybeSingle();
      if (pendingError || !pending || Date.parse(pending.expires_at) < Date.now()) return json({ ok: false, error: "oauth_state_invalid_or_expired" }, 400);
      const metadata = await fetchJson(API + "/.well-known/oauth-authorization-server");
      const token = await fetchJson(metadata.token_endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
        body: new URLSearchParams({
          grant_type: "authorization_code", code, redirect_uri: pending.redirect_uri,
          client_id: pending.client_id, code_verifier: verifier,
        }),
      });
      if (!token.access_token) throw new Error("oauth_token_exchange_failed");
      const tokens = { ...token, expires_at: token.expires_in ? Date.now() + Number(token.expires_in) * 1000 : null, client_id: pending.client_id };
      const { error: storeError } = await admin.rpc("store_kingshotcommand_tokens", {
        p_owner_id: user.id, p_account_id: accountId, p_tokens: tokens,
        p_provider_subject: null, p_scopes: String(token.scope || "openid offline_access").split(" "),
      });
      if (storeError) throw storeError;
      await admin.from("oauth_pending_authorizations").delete().eq("state_hash", stateHash);
      const synced = await syncProfile(admin, accountId, token.access_token);
      return json({ ok: true, connected: true, ...synced });
    }

    if (action === "sync") {
      const { data: tokens, error: tokenError } = await admin.rpc("get_kingshotcommand_tokens", { p_owner_id: user.id, p_account_id: accountId });
      if (tokenError) throw tokenError;
      if (!tokens?.access_token) return json({ ok: false, error: "not_connected" }, 409);
      let current = tokens;
      if (current.expires_at && Number(current.expires_at) <= Date.now() + 60_000) {
        if (!current.refresh_token) return json({ ok: false, error: "reauthorization_required" }, 409);
        const metadata = await fetchJson(API + "/.well-known/oauth-authorization-server");
        const refreshed = await fetchJson(metadata.token_endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
          body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: current.refresh_token, client_id: current.client_id }),
        });
        current = { ...current, ...refreshed, refresh_token: refreshed.refresh_token || current.refresh_token,
          expires_at: refreshed.expires_in ? Date.now() + Number(refreshed.expires_in) * 1000 : null };
        const { error: storeError } = await admin.rpc("store_kingshotcommand_tokens", {
          p_owner_id: user.id, p_account_id: accountId, p_tokens: current,
          p_provider_subject: null, p_scopes: String(current.scope || "openid offline_access").split(" "),
        });
        if (storeError) throw storeError;
      }
      const synced = await syncProfile(admin, accountId, current.access_token);
      return json({ ok: true, ...synced });
    }

    if (action === "disconnect") {
      const { error } = await admin.rpc("delete_kingshotcommand_connection", { p_owner_id: user.id, p_account_id: accountId });
      if (error) throw error;
      await admin.from("account_records").delete().eq("account_id", accountId).eq("category", "game_sync").in("record_name", [
        "KingshotCommand Profile", "KingshotCommand Goals", "KingshotCommand Inventory",
      ]);
      return json({ ok: true, disconnected: true });
    }
    return json({ ok: false, error: "unknown_action" }, 400);
  } catch (error) {
    console.error("kingshotcommand-oauth", error);
    return json({ ok: false, error: error instanceof Error ? error.message : "unexpected_error" }, 500);
  }
});