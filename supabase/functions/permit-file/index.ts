// permit-file (29/12/2026، أمر يوسف): ملف التصريح الرسمي (بتوقيعه وختمه) لصفحة الباركود verify.html.
// {id, code}: يطابقهما permit_pdf_code، ولتصريح ساري وحده. الرابط خمس دقائق، ولا يُسجَّل اسم ولا محتوى. البناء في permit-pdf.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return J({ ok: false }, 405);
  const { id, code } = (await req.json().catch(() => null)) || {};
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id) || typeof code !== "string" || !/^[0-9a-z]{6,16}$/i.test(code)) return J({ ok: false, why: "bad" }, 400);
  const { data, error } = await sb.rpc("permit_pdf_code", { p_id: id, p_code: code });
  if (error) { console.error("permit_pdf_code", error.code); return J({ ok: false, why: "error" }, 502); }
  if (!data?.ok) return J({ ok: false, why: data?.why }, data?.why === "denied" ? 403 : 200);
  const { data: u, error: e2 } = await sb.storage.from("permits").createSignedUrl(data.path, 300, { download: data.name });
  return e2 || !u ? J({ ok: false, why: "pending" }) : J({ ok: true, url: u.signedUrl, name: data.name });
});
