import "jsr:@supabase/functions-js/edge-runtime.d.ts";

Deno.serve(async (req: Request) => {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
  };
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405, headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify({
    service: "Kingshot Command Center",
    api_version: "0.1.0",
    status: "foundation_ready",
    modules: {
      account_profiles: "database_ready",
      daily_snapshots: "database_ready",
      sync_audit: "database_ready",
      game_data_provider: "not_connected",
      google_auth: "not_configured",
      scheduled_snapshots: "database_ready",
      scheduled_game_sync: "not_configured"
    },
    note: "No game data is fetched until a verified provider is connected."
  }), {
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
});
