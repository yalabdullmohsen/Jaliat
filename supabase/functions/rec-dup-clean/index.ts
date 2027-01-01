// rec-dup-clean (1/1/2027، موافقة يوسف): إزالة النسخ الصوتية المكررة من مخزن requests، مع بقاء نسخة كاملة من كل تسجيل.
// القائمة ثابتة في private.rec_dup، والقاعدة وحدها تختار (rec_dup_due). لا مدخلات من المستدعي، وبلا جدولة.
// كل زوج يُنزَّل ويُقارن محتواه كاملًا (SHA-256). لا إزالة في أول مرور: المرور الأول يثبت التطابق، والثاني يزيل ما ثبت بعد إعادة المقارنة.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const hex = async (b: BufferSource) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha = (s: string) => hex(new TextEncoder().encode(s));
const OK = /^portal\/[a-z0-9-]{36}\/[a-z0-9-]{36}\.(m4a|webm|ogg|aac|mp3|wav)$/;
const sum = async (p: string) => { const { data, error } = await sb.storage.from("requests").download(p); if (error || !data) return null; const b = await data.arrayBuffer(); return { n: b.byteLength, h: await hex(b) }; };
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const { data: s } = await sb.from("app_secrets").select("v").eq("k", "wq_att_cron").maybeSingle();
  if (typeof s?.v !== "string" || s.v.length < 32 || (await sha(s.v)) !== (await sha(req.headers.get("x-cron-key") || ""))) return new Response("forbidden", { status: 403 });
  const { data, error } = await sb.rpc("rec_dup_due", { p_limit: 4 });
  if (error) { console.error("due", error.code); return json({ ok: false, error: "due" }, 500); }
  let same = 0, removed = 0, bad = 0;
  for (const r of (data || []) as { path: string; keep: string; bytes: number; remove: boolean }[]) {
    if (!OK.test(r.path) || !OK.test(r.keep) || r.path === r.keep) { bad++; await sb.rpc("rec_dup_mark", { p_path: r.path, p_sha: null, p_removed: false }); continue; }
    const k = await sum(r.keep), d = await sum(r.path), eq = !!k && !!d && k.n === Number(r.bytes) && d.n === k.n && d.h === k.h;
    if (eq && r.remove) {
      /* إعادة فحص الشروط قبل الإزالة مباشرة: ربما رُبطت النسخة بتسجيل أثناء المقارنة */
      const { data: again } = await sb.rpc("rec_dup_due", { p_limit: 10 }); if (!((again || []) as { path: string; remove: boolean }[]).some((x) => x.path === r.path && x.remove)) { bad++; continue; }
      const { data: gone, error: e2 } = await sb.storage.from("requests").remove([r.path]); if (e2 || (gone || []).length !== 1) { console.error("remove", e2?.message || "empty"); bad++; continue; } removed++; } else if (eq) same++; else bad++;
    const { error: e3 } = await sb.rpc("rec_dup_mark", { p_path: r.path, p_sha: eq ? k!.h : null, p_removed: eq && r.remove }); if (e3) { console.error("mark", e3.code); return json({ ok: false, error: "mark" }, 500); }
  }
  return json({ ok: !bad, same, removed, bad });
});
