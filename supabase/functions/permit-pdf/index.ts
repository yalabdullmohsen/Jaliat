// permit-pdf (22/12/2026، أمر يوسف): يبني ملف التصريح على الخادم ويحفظه في المخزن الخاص permits، ويسلّم صاحبه في البوابة رابطًا مؤقتًا.
// x-cron-key = app_secrets «permit_pdf_cron» (يرسله private.permit_pdf_tick): القاعدة تختار التصاريح، ولا مدخلات من المستدعي.
// {s, id}: جلسة بوابة. الملكية والحداثة تقررهما permit_pdf_for، والرابط خمس دقائق. لا يُسجَّل اسم ولا محتوى.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { PDFDocument } from "npm:pdf-lib@1.17.1";
import * as fontkit from "npm:fontkit@2.0.4";
import qrcode from "npm:qrcode-generator@1.4.4";
import { makePaper } from "./paper.mjs";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const hex = async (b: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha = (s: string) => hex(new TextEncoder().encode(s));
const SITE = "https://injazkwt.com/";
// الخط والشعاران من موقعنا ببصمة ثابتة: ملف مختلف يوقف البناء
const ASSETS: Record<string, [string, string]> = {
  regular: ["brand/fonts/permit-regular.ttf", "3b68de7f39cb3dfc47b787ce634b0d9568786c94c21d83654aeba5e899527d8c"],
  bold: ["brand/fonts/permit-bold.ttf", "677cdb532bd99a2c26fff58cb9741f6d00b6147e53f888d5d87c4237450dba9b"],
  logo: ["brand/permit-logo-kw.jpg", "8156adb9190e8eb0bd725944c2126b61a3d35dbf4b2d47824dce141fb91dcf53"],
  logo2: ["brand/permit-logo-new.jpg", "c357ecaf05d1f0a683997e51244354547b9207ae07f4c8fc079b0a70e01b76b6"],
};
// deno-lint-ignore no-explicit-any
let paperP: Promise<any> | null = null;
const paper = () => paperP ??= (async () => {
  const a = Object.fromEntries(await Promise.all(Object.entries(ASSETS).map(async ([k, [p, h]]) => {
    const r = await fetch(SITE + p, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error("asset " + k + " " + r.status);
    const b = new Uint8Array(await r.arrayBuffer()); if ((await hex(b)) !== h) throw new Error("asset hash " + k); return [k, b];
  })));
  return makePaper({ PDFDocument, fontkit, qrcode }, a);
})().catch((e) => { paperP = null; throw e; });
const png = (u: unknown) => { const m = /^data:image\/(?:png|jpeg);base64,(.+)$/.exec(String(u || "")); return m ? Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)) : null; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return J({ ok: false }, 405);
  const ck = req.headers.get("x-cron-key");
  if (ck === null) {
    const { s, id } = await req.json().catch(() => ({}));
    if (typeof s !== "string" || !s || !/^[0-9a-f-]{36}$/i.test(String(id || ""))) return J({ ok: false, msg: "طلب غير صالح" }, 400);
    const { data, error } = await sb.rpc("permit_pdf_for", { p_s: s, p_id: id });
    if (error) return J({ ok: false, msg: "انتهت الجلسة، سجّل الدخول من جديد" }, 401);
    if (!data?.ok) return J({ ok: false, why: data?.why }, data?.why === "denied" ? 403 : 200);
    const { data: u, error: e2 } = await sb.storage.from("permits").createSignedUrl(data.path, 300, { download: data.name });
    return e2 || !u ? J({ ok: false, why: "pending" }) : J({ ok: true, url: u.signedUrl, name: data.name });
  }
  const { data: sec } = await sb.from("app_secrets").select("v").eq("k", "permit_pdf_cron").maybeSingle();
  if (typeof sec?.v !== "string" || sec.v.length < 32 || (await sha(sec.v)) !== (await sha(ck))) return J({ ok: false }, 403);
  // الأصول قبل الحجز: تعذّر الموقع لا يستهلك محاولات التصاريح
  let make; try { make = await paper(); } catch (e) { console.error("assets", String((e as Error).message)); return J({ ok: false, error: "assets" }, 502); }
  // التوقيع والختم قبل الحجز: تعذّر قراءتهما يوقف الدورة، ولا يُبنى تصريح بلا توقيع
  const { data: st, error: e0 } = await sb.from("settings").select("value").eq("key", "permit_assets").maybeSingle();
  if (e0) { console.error("permit_assets", e0.code); return J({ ok: false, error: "settings" }, 502); }
  const { data: list, error } = await sb.rpc("permit_pdf_next", { p_limit: 2 });
  if (error) { console.error("next", error.code); return J({ ok: false, error: "next" }, 500); }
  let made = 0;
  for (const p of list || []) {
    const done = (path: string | null, h: string | null, n: number, err: string | null) => sb.rpc("permit_pdf_done", { p_id: p.id, p_key: p.key, p_path: path, p_sha: h, p_bytes: n, p_err: err });
    try {
      const b: Uint8Array = await make(p, `${SITE}verify.html#${p.id}.${p.code}`, { sig: png(st?.value?.sig), stamp: png(st?.value?.stamp) });
      const path = `${p.dept}/${p.id}/${p.key.slice(0, 12)}.pdf`, { error: e } = await sb.storage.from("permits").upload(path, b, { contentType: "application/pdf", upsert: true });
      if (e) throw new Error("upload " + e.message); const { data: ok } = await done(path, await hex(b), b.length, null); if (ok) made++;
    } catch (e) { await done(null, null, 0, String((e as Error).message || e)); }
  }
  return J({ ok: true, asked: (list || []).length, made });
});
