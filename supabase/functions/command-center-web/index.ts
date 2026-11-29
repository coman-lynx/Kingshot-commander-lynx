import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json; charset=utf-8",
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; base-uri 'self'; object-src 'none'; frame-ancestors 'none'",
};

function contentType(path: string): string {
  const dot = path.lastIndexOf(".");
  const extension = dot >= 0 ? path.slice(dot).toLowerCase() : "";
  return MIME_TYPES[extension] ?? "application/octet-stream";
}

async function readPublicFile(path: string): Promise<Uint8Array | null> {
  try {
    return await Deno.readFile(new URL(`./public/${path}`, import.meta.url));
  } catch {
    return null;
  }
}

Deno.serve(async (request: Request) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { ...SECURITY_HEADERS, Allow: "GET, HEAD" },
    });
  }

  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(request.url).pathname);
  } catch {
    return new Response("Bad Request", { status: 400, headers: SECURITY_HEADERS });
  }

  const functionPrefix = "/functions/v1/command-center-web";
  const relativePath = pathname.startsWith(functionPrefix)
    ? pathname.slice(functionPrefix.length).replace(/^\/+/, "")
    : pathname.replace(/^\/+/, "");

  const segments = relativePath.split("/");
  if (segments.some((segment) => segment === "." || segment === ".." || segment.includes("\\"))) {
    return new Response("Bad Request", { status: 400, headers: SECURITY_HEADERS });
  }

  const requestedPath = relativePath || "index.html";
  let file = await readPublicFile(requestedPath);
  let servedPath = requestedPath;

  // Client-side routes (for example /heroes) receive the SPA entry point.
  if (!file && !requestedPath.includes(".")) {
    file = await readPublicFile("index.html");
    servedPath = "index.html";
  }

  if (!file) {
    return new Response("Not Found", { status: 404, headers: SECURITY_HEADERS });
  }

  const isHtml = servedPath === "index.html";
  const headers = {
    ...SECURITY_HEADERS,
    "Content-Type": contentType(servedPath),
    "Cache-Control": isHtml ? "no-store" : "public, max-age=31536000, immutable",
  };

  return new Response(request.method === "HEAD" ? null : file, {
    status: 200,
    headers,
  });
});
