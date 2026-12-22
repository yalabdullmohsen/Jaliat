// permit-old-clean (23/12/2026، موافقة يوسف): حذف نسخ ملفات التصاريح المستبدلة من مخزن permits وحده.
// القاعدة وحدها تختار (permit_old_due: نسخة في السجل السابق ولها ملف حالي موجود)، ولا مدخلات من المستدعي، وبلا جدولة.
// المصادقة: x-cron-key = app_secrets «permit_pdf_cron». لا يُسجَّل اسم ملف ولا محتوى.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const { data: s } = await sb.from("app_secrets").select("v").eq("k", "permit_pdf_cron").maybeSingle();
  if (typeof s?.v !== "string" || s.v.length < 32 || (await sha(s.v)) !== (await sha(req.headers.get("x-cron-key") || ""))) return new Response("forbidden", { status: 403 });
  const { data, error } = await sb.rpc("permit_old_due", { p_limit: 100 });
  if (error) { console.error("due", error.code); return json({ ok: false, error: "due" }, 500); }
  const paths = ((data || []) as { path: string }[]).map((r) => r.path).filter((p) => /^[a-z_]{2,20}\/[0-9a-f-]{36}\/[0-9a-f]{12}\.pdf$/.test(p));
  if (!paths.length) return json({ ok: true, removed: 0 });
  const { data: gone, error: e2 } = await sb.storage.from("permits").remove(paths);
  if (e2) { console.error("remove", e2.message); return json({ ok: false, error: "remove" }, 500); }
  return json({ ok: true, asked: paths.length, removed: (gone || []).length });
});
