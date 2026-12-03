import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "text/plain; charset=utf-8",
};

Deno.serve((request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  return new Response(
    "This temporary HTML test endpoint has been retired. Use the official Kingshot Command Center at https://coman-lynx.github.io/Kingshot-commander-lynx/.",
    { status: 410, headers },
  );
});
