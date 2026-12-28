import { safeEq } from "../_shared/safe_eq.ts";
// Only the database hook can request push. Circulars derive their audience from the published database row.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
let keys: Record<string, string> | null = null;
async function secrets() {
  if (keys) return keys;
  const { data, error } = await sb.from("app_secrets").select("k,v").in("k", ["hook", "vapid_public", "vapid_private"]); if (error) throw error;
  keys = Object.fromEntries((data || []).map((r: { k: string; v: string }) => [r.k, r.v]));
  webpush.setVapidDetails("https://yalabdullmohsen.github.io/Jaliat/", keys.vapid_public, keys.vapid_private);
  return keys;
}
type Sub = { endpoint: string; account_id: string; p256dh: string; auth: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LINK = /^portal\.html#(permits|n\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const PAGE = 200;
const json = (n: number) => Response.json({ sent: n });
async function deliver(subs: Sub[], body: string) {
  let sent = 0;
  for (let i = 0; i < subs.length; i += 20) {
    await Promise.all(subs.slice(i, i + 20).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 86400, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          // A device may have changed accounts since targeting. Do not remove another account's subscription.
          await sb.from("portal_push").delete().eq("endpoint", s.endpoint).eq("account_id", s.account_id);
        } else console.error("portal push send failed", typeof code === "number" ? code : "unknown");
      }
    }));
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
  try {
    const k = await secrets();
    if (!(await safeEq(req.headers.get("x-hook"), k.hook))) return new Response("forbidden", { status: 403 });
    let n;
    try { n = await req.json(); } catch { return new Response("invalid payload", { status: 400 }); }
    if (!n || typeof n !== "object" || Array.isArray(n)) return new Response("invalid payload", { status: 400 });

    if (n.mode === "circular") {
      if (typeof n.circular_id !== "string" || !UUID.test(n.circular_id)) return new Response("invalid circular", { status: 400 });
      const { data: d, error: de } = await sb.from("decisions").select("id,dept,kind,aud,cancelled").eq("id", n.circular_id).maybeSingle();
      if (de) throw de;
      if (!d || !d.dept || d.cancelled === true || !["تعميم", "توجيه"].includes(d.kind) || !["portal", "all"].includes(d.aud)) return json(0);
      const payload = JSON.stringify({ title: "تعميم جديد من القسم", body: "افتح بوابة إنجاز لقراءة التعميم.", link: "portal.html#msg/circ", tag: "portal-circ-" + d.id });
      let sent = 0, after = "";
      // Keyset paging remains correct even when expired subscriptions are deleted during delivery.
      for (;;) {
        let query = sb.from("portal_push").select("endpoint,account_id,p256dh,auth,portal_accounts!inner(id)")
          .eq("dept", d.dept).eq("portal_accounts.dept", d.dept).eq("portal_accounts.active", true)
          .in("portal_accounts.role", ["منسق", "نائب"]).order("endpoint", { ascending: true }).limit(PAGE);
        if (after) query = query.gt("endpoint", after);
        const { data, error } = await query;
        if (error) throw error;
        const rows = data || [];
        if (!rows.length) break;
        sent += await deliver(rows, payload);
        if (rows.length < PAGE) break;
        after = rows[rows.length - 1].endpoint;
      }
      return json(sent);
    }

    if (n.mode !== undefined || typeof n.comm !== "string" || !n.comm || typeof n.title !== "string")
      return new Response("invalid payload", { status: 400 });
    // Existing community notices (non-circulars) retain their recipient selection and format.
    // v788: the database names the exact recipients. Without that list, only coordinators and deputies: a khatib never receives community notices.
    const only = Array.isArray(n.accounts) ? new Set(n.accounts.filter((x: unknown) => typeof x === "string" && UUID.test(x))) : null;
    let aq = sb.from("portal_accounts").select("id").eq("comm", n.comm).eq("active", true);
    if (!only) aq = aq.in("role", ["منسق", "نائب"]);
    const { data: accs, error: ae } = await aq;
    if (ae) throw ae;
    const ids = (accs || []).map((a: { id: string }) => a.id).filter((x: string) => !only || only.has(x));
    if (!ids.length) return json(0);
    const { data: subs, error: se } = await sb.from("portal_push").select("endpoint,account_id,p256dh,auth").in("account_id", ids);
    if (se) throw se;
    return json(await deliver(subs || [], JSON.stringify({ title: n.title, body: n.body || "", link: typeof n.link === "string" && LINK.test(n.link) ? n.link : "portal.html", tag: "portal-" + Date.now() })));
  } catch {
    // Never return database credentials, subscription details, endpoint URLs, or recipient lists.
    console.error("portal push dispatch failed");
    return new Response("push dispatch failed", { status: 500 });
  }
});
