// wq-att-clean (B26، 15/12/2026): حذف النسخ المؤقتة من مرفقات وثيقة بعد اكتمال معالجتها.
// لا تقرر هذه الدالة شيئًا: القاعدة تختار (wq_att_purge_next: مكرر له نسخة مطابقة باقية، أو ملف استُخرجت بياناته وتُحقق من أصله في وثيقة)،
// والدالة تحذف عبر Storage API من مخزن wq-att وحده، ثم تؤكد القاعدة الغياب (wq_att_purge_done). لا مدخلات من المستدعي.
// المصادقة: x-cron-key = app_secrets «wq_att_cron» (مولَّد داخل القاعدة، يرسله private.wq_att_tick). لا يُسجَّل اسم ملف ولا محتوى.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const ck = req.headers.get("x-cron-key") || "";
  const { data: s } = await sb.from("app_secrets").select("v").eq("k", "wq_att_cron").maybeSingle();
  if (typeof s?.v !== "string" || s.v.length < 32 || (await sha(s.v)) !== (await sha(ck))) return new Response("forbidden", { status: 403 });
  const { data, error } = await sb.rpc("wq_att_purge_next", { p_limit: 100 });
  if (error) { console.error("purge_next", error.code); return json({ ok: false, error: "next" }, 500); }
  const paths = ((data || []) as { path: string }[]).map((r) => r.path).filter((p) => /^\d{1,12}\/[A-Za-z0-9_.-]{1,120}$/.test(p));
  if (!paths.length) return json({ ok: true, removed: 0 });
  const { error: e2 } = await sb.storage.from("wq-att").remove(paths);
  if (e2) console.error("remove", e2.message);
  const { data: n, error: e3 } = await sb.rpc("wq_att_purge_done", { p_paths: paths });
  if (e3) { console.error("purge_done", e3.code); return json({ ok: false, error: "done" }, 500); }
  return json({ ok: !e2, asked: paths.length, removed: n });
});
