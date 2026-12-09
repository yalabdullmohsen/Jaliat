// Web Push to every device of a community's portal accounts. Called only by the database (x-hook).
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
let keys: Record<string, string> | null = null;
async function secrets() {
  if (keys) return keys;
  const { data, error } = await sb.from("app_secrets").select("k,v"); if (error) throw error;
  keys = Object.fromEntries((data || []).map((r: { k: string; v: string }) => [r.k, r.v]));
  webpush.setVapidDetails("https://yalabdullmohsen.github.io/Jaliat/", keys.vapid_public, keys.vapid_private);
  return keys;
}
Deno.serve(async (req) => {
  try {
    const k = await secrets();
    if (req.headers.get("x-hook") !== k.hook) return new Response("forbidden", { status: 403 });
    const n = await req.json();
    const { data: accs } = await sb.from("portal_accounts").select("id").eq("comm", n.comm).eq("active", true);
    const ids = (accs || []).map((a: { id: string }) => a.id); if (!ids.length) return new Response(JSON.stringify({ sent: 0 }));
    const { data: subs } = await sb.from("portal_push").select("*").in("account_id", ids);
    const payload = JSON.stringify({ title: n.title, body: n.body || "", link: "portal.html", tag: "portal-" + Date.now() });
    let sent = 0;
    await Promise.all((subs || []).map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: "high" }); sent++; }
      catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await sb.from("portal_push").delete().eq("endpoint", s.endpoint); else console.error("push failed", code); }
    }));
    return new Response(JSON.stringify({ sent }), { headers: { "Content-Type": "application/json" } });
  } catch (e) { console.error(e); return new Response(String(e), { status: 500 }); }
});
