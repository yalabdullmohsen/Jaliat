// rec-audio-clean (v723a، قرار يوسف 26/12/2026): حذف صوت الخطب والدروس بعد 14 يومًا وبإثبات حفظه خارجيًا لكل ملف، ويبقى السجل والترجمة.
// القاعدة وحدها تختار (rec_audio_due)، وتؤكد الغياب (rec_audio_done). لا مدخلات من المستدعي، ولا يُسجَّل اسم ملف.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const { data: s } = await sb.from("app_secrets").select("v").eq("k", "wq_att_cron").maybeSingle();
  if (typeof s?.v !== "string" || s.v.length < 32 || (await sha(s.v)) !== (await sha(req.headers.get("x-cron-key") || ""))) return new Response("forbidden", { status: 403 });
  const { data, error } = await sb.rpc("rec_audio_due", { p_limit: 100 });
  if (error) { console.error("due", error.code); return json({ ok: false, error: "due" }, 500); }
  const paths = ((data || []) as { path: string }[]).map((r) => r.path).filter((p) => /^portal\/[a-z0-9-]{36}\/[a-z0-9-]{36}\.(m4a|webm|ogg|aac|mp3|wav)$/.test(p));
  if (!paths.length) return json({ ok: true, removed: 0 });
  const { error: e2 } = await sb.storage.from("requests").remove(paths);
  if (e2) console.error("remove", e2.message);
  const { data: n, error: e3 } = await sb.rpc("rec_audio_done", { p_paths: paths });
  if (e3) { console.error("done", e3.code); return json({ ok: false, error: "done" }, 500); }
  return json({ ok: !e2, asked: paths.length, removed: n });
});
