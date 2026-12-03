import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SITE_ROOT = "https://coman-lynx.github.io/Kingshot-commander-lynx/";
const FUNCTION_PREFIX = "/functions/v1/command-center-web";

const HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
};

Deno.serve((request: Request) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { ...HEADERS, Allow: "GET, HEAD" },
    });
  }

  const incoming = new URL(request.url);
  let relativePath: string;
  if (incoming.pathname === FUNCTION_PREFIX) relativePath = "";
  else if (incoming.pathname.startsWith(FUNCTION_PREFIX + "/")) relativePath = incoming.pathname.slice(FUNCTION_PREFIX.length);
  else return new Response("Not Found", { status: 404, headers: HEADERS });

  try {
    relativePath = decodeURIComponent(relativePath);
  } catch {
    return new Response("Bad Request", { status: 400, headers: HEADERS });
  }

  const segments = relativePath.split("/").filter(Boolean);
  if (segments.some((segment) => segment === "." || segment === ".." || segment.includes("\\"))) {
    return new Response("Bad Request", { status: 400, headers: HEADERS });
  }

  const target = new URL(segments.map(encodeURIComponent).join("/"), SITE_ROOT);
  target.search = incoming.search;

  return new Response(null, {
    status: 302,
    headers: { ...HEADERS, Location: target.toString() },
  });
});
