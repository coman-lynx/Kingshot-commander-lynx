import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { page } from "./template.ts";
Deno.serve((req: Request) => {
 const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin","Content-Security-Policy":"default-src 'self' https://esm.sh https://*.supabase.co; script-src 'self' 'unsafe-inline' https://esm.sh; style-src 'self' 'unsafe-inline'; connect-src 'self' https://*.supabase.co https://esm.sh; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'"};
 if(req.method==="OPTIONS")return new Response("ok",{headers:{...headers,"Access-Control-Allow-Origin":"*"}});
 if(req.method!=="GET")return new Response("Method Not Allowed",{status:405,headers});
 return new Response(page,{status:200,headers});
});