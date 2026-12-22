import { safeEq } from "../_shared/safe_eq.ts";
// WhatsApp Cloud API webhook for «إنجاز»: incoming coordinator messages become requests in «الطلبات الواردة».
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const G = "https://graph.facebook.com/v21.0";
async function secrets() { const { data } = await sb.from("app_secrets").select("k,v").in("k", ["wa_verify", "wa_token", "wa_phone_id", "wa_app_secret"]); const o: Record<string, string> = {}; for (const r of data || []) o[r.k] = r.v; return o; }
async function hmacOk(secret: string, raw: string, sig: string | null) {
  if (!secret || !sig) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  const hex = "sha256=" + [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return await safeEq(hex, sig);
}
const kwToday = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
async function saveMedia(S: Record<string, string>, id: string, mime: string, name: string) {
  try {
    const m = await (await fetch(`${G}/${id}`, { headers: { Authorization: `Bearer ${S.wa_token}` } })).json();
    if (!m.url) return null;
    const bin = new Uint8Array(await (await fetch(m.url, { headers: { Authorization: `Bearer ${S.wa_token}` } })).arrayBuffer());
    const ext = (mime.split("/")[1] || "bin").split(";")[0].replace("jpeg", "jpg");
    const path = `wa/${id}.${ext}`;
    const up = await sb.storage.from("requests").upload(path, bin, { contentType: mime, upsert: true });
    return up.error ? null : { path, mime, name: name || path.split("/").pop() };
  } catch (_) { return null; }
}
async function sendText(S: Record<string, string>, to: string, body: string, reqId: string | null) {
  if (!S.wa_token || !S.wa_phone_id) return;
  const r = await fetch(`${G}/${S.wa_phone_id}/messages`, { method: "POST", headers: { Authorization: `Bearer ${S.wa_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body } }) });
  const j = await r.json().catch(() => ({}));
  await sb.from("wa_messages").insert({ phone: to, dir: "out", kind: "text", body, wa_id: j?.messages?.[0]?.id || null, req_id: reqId, status: r.ok ? "sent" : "failed" });
}
Deno.serve(async (req) => {
  // مفتاح إيقاف: إعداد settings.whatsapp.on (الحالي false). لا يُقرأ سر ولا يُكتب شيء ما دام معطّلًا.
  const { data: cfg } = await sb.from("settings").select("value").eq("key", "whatsapp").maybeSingle();
  if (!(cfg?.value as { on?: boolean } | null)?.on) return new Response("disabled", { status: 503 });
  const S = await secrets();
  const u = new URL(req.url);
  if (req.method === "GET") {
    if (u.searchParams.get("hub.mode") === "subscribe" && await safeEq(u.searchParams.get("hub.verify_token"), S.wa_verify)) return new Response(u.searchParams.get("hub.challenge") || "", { status: 200 });
    return new Response("forbidden", { status: 403 });
  }
  const raw = await req.text();
  if (!S.wa_app_secret) return new Response("not configured");
  if (!(await hmacOk(S.wa_app_secret, raw, req.headers.get("x-hub-signature-256")))) return new Response("bad signature", { status: 401 });
  let p: any = {}; try { p = JSON.parse(raw); } catch (_) { return new Response("ok"); }
  for (const e of p.entry || []) for (const ch of e.changes || []) {
    const v = ch.value || {};
    for (const st of v.statuses || []) await sb.from("wa_messages").update({ status: st.status }).eq("wa_id", st.id);
    const names: Record<string, string> = {}; for (const c of v.contacts || []) names[c.wa_id] = c.profile?.name || "";
    for (const m of v.messages || []) {
      const phone = m.from; const { data: dup } = await sb.from("wa_messages").select("id").eq("wa_id", m.id).maybeSingle(); if (dup) continue;
      let body = "", media: any[] = [];
      if (m.type === "text") body = m.text?.body || "";
      else if (["image", "document", "audio", "video"].includes(m.type)) { const o = m[m.type] || {}; body = o.caption || ""; const f = await saveMedia(S, o.id, o.mime_type || "application/octet-stream", o.filename || ""); if (f) media.push(f); }
      else if (m.type === "button") body = m.button?.text || ""; else if (m.type === "interactive") body = m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || "";
      else body = `[${m.type}]`;
      // one open request per coordinator: messages within 3 days join the same request
      const since = new Date(Date.now() - 72 * 3600e3).toISOString();
      const { data: open } = await sb.from("requests").select("id,no,data,files,status").eq("data->>src", "whatsapp").eq("data->>phone", phone).not("status", "in", "(معتمد,مرفوض)").gte("updated_at", since).order("created_at", { ascending: false }).limit(1);
      let reqRow = open?.[0]; let isNew = false;
      const files = media.filter((x) => /^image\/|pdf/.test(x.mime)).map((x) => x.path);
      if (reqRow) {
        const d = reqRow.data || {}; const notes = [d.notes, body].filter(Boolean).join("\n");
        await sb.from("requests").update({ data: { ...d, notes, subj: d.subj || body.split("\n")[0].slice(0, 120) }, files: [...(reqRow.files || []), ...files], updated_at: new Date().toISOString() }).eq("id", reqRow.id);
      } else {
        const { data: ins } = await sb.from("requests").insert({ status: "جديد", files, data: { src: "whatsapp", phone, coord: names[phone] || "", subj: body.split("\n")[0].slice(0, 120), notes: body, date: kwToday(), acts: [] } }).select("id,no").single();
        reqRow = ins as any; isNew = true;
      }
      await sb.from("wa_messages").insert({ phone, name: names[phone] || "", dir: "in", kind: m.type, body, media, wa_id: m.id, req_id: reqRow?.id || null, status: "received" });
      if (isNew && reqRow) await sendText(S, phone, `السلام عليكم ورحمة الله\nتم استلام طلبكم لدى قسم الجاليات ورعاية المهتدين وطلبة البعوث برقم ط-${reqRow.no}.\nيمكنكم إرسال صور الكتاب والمرفقات هنا، وسنوافيكم بالرد بإذن الله.`, reqRow.id);
    }
  }
  return new Response("ok");
});
