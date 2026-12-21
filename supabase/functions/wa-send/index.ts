// Sends a WhatsApp message from the section's number on behalf of a signed-in «إنجاز» member (editor/admin).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const URL_ = Deno.env.get("SUPABASE_URL")!;
const sb = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const norm = (p: string) => { let d = String(p || "").replace(/[^\d]/g, "").replace(/^00/, ""); if (d.length === 8) d = "965" + d; return d; };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    // مفتاح إيقاف: إعداد settings.whatsapp.on (الحالي false). يُعاد تشغيل الدالة بقلبه إلى true دون إعادة نشر.
    const { data: cfg } = await sb.from("settings").select("value").eq("key", "whatsapp").maybeSingle();
    if (!(cfg?.value as { on?: boolean } | null)?.on) return J({ error: "واتساب القسم معطّل", code: "disabled" }, 503);
    const auth = req.headers.get("Authorization") || "";
    const user = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const { data: u } = await user.auth.getUser(); if (!u?.user) return J({ error: "غير مسجّل دخول" }, 401);
    const { data: role } = await user.rpc("my_role"); if (role !== "admin" && role !== "editor") return J({ error: "لا تملك صلاحية الإرسال" }, 403);
    const b = await req.json(); const to = norm(b.phone); if (to.length < 10) return J({ error: "رقم غير صحيح" }, 400);
    const { data: rows } = await sb.from("app_secrets").select("k,v").in("k", ["wa_token", "wa_phone_id"]); const S: Record<string, string> = {}; for (const r of rows || []) S[r.k] = r.v;
    if (!S.wa_token || !S.wa_phone_id) return J({ error: "واتساب القسم غير مربوط بعد", code: "not_configured" }, 409);
    let payload: Record<string, unknown>; let kind = "text";
    if (b.document?.url) { kind = "document"; payload = { type: "document", document: { link: b.document.url, filename: b.document.filename || "ملف.pdf", caption: b.text || "" } }; }
    else if (b.template?.name) { kind = "template"; payload = { type: "template", template: { name: b.template.name, language: { code: b.template.lang || "ar" }, components: b.template.components || [] } }; }
    else payload = { type: "text", text: { body: String(b.text || "").slice(0, 4000), preview_url: true } };
    const r = await fetch(`https://graph.facebook.com/v21.0/${S.wa_phone_id}/messages`, { method: "POST", headers: { Authorization: `Bearer ${S.wa_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ messaging_product: "whatsapp", to, ...payload }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const c = j?.error?.code; return J({ error: c === 131047 ? "مرّ أكثر من 24 ساعة على آخر رسالة من هذا الرقم — يلزم قالب معتمد" : (j?.error?.message || "تعذّر الإرسال"), code: c || "graph" }, 502); }
    await sb.from("wa_messages").insert({ phone: to, dir: "out", kind, body: b.text || b.document?.filename || b.template?.name || "", media: b.document ? [b.document] : [], wa_id: j?.messages?.[0]?.id || null, req_id: b.req_id || null, status: "sent", sent_by: u.user.id });
    return J({ ok: true });
  } catch (e) { return J({ error: String(e) }, 500); }
});
