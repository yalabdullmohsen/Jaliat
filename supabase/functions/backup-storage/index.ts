// نسخ ملفات Storage لإنجاز إلى منظومة النسخ الخارجي على ماك يوسف.
// مصادقة بمفتاح خاص (x-backup-key) تُقارَن بصمته SHA-256 بالمخزّنة في private.backup_keys عبر public.backup_key_ok (service_role فقط).
// يعيد قائمة الملفات الدائمة (الحجم وeTag من Storage) مع روابط موقّعة صالحة 15 دقيقة؛ لا يكتب ولا يحذف شيئًا.
// v3 (B26، 15/12/2026): كان يوقّع كل ملف بطلب مستقل (694 ملفًا ← توقف عند 150 ثانية، وفشل النسخ منذ 11/12). الآن التوقيع دفعات والجرد متوازٍ،
//   ومخزن wq-att المؤقت خارج النسخ (أصله في وثيقة وبياناته في القاعدة) ويُذكر في skipped.
//   جسم اختياري للنسخ التفاضلي: { known: [{ bucket, path, etag }] } ← لا رابط لما لم يتغيّر (unchanged: true). { transient: true } يضم المؤقت.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { inventory } from "../_shared/backup_storage.ts";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const key = req.headers.get("x-backup-key") || "";
  if (key.length < 32) return new Response("forbidden", { status: 403 });
  const h = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
  const { data: ok, error: e0 } = await sb.rpc("backup_key_ok", { p_hash: h });
  if (e0 || ok !== true) return new Response("forbidden", { status: 403 });
  try {
    const body = await req.json().catch(() => ({})) || {};
    const { data: buckets, error } = await sb.storage.listBuckets();
    if (error) throw error;
    const k = await sb.rpc("rec_audio_kept"); // تعذّره = لا استثناء، فتُنسخ كل الملفات
    const t0 = Date.now(), r = await inventory(sb.storage, buckets ?? [], { known: body.known, transient: body.transient === true, kept: k.error ? [] : (k.data as string[]) });
    console.log("backup-storage", r.files.length, "files", Date.now() - t0, "ms");
    return json({ buckets: (buckets ?? []).map((b) => ({ id: b.id, public: b.public, file_size_limit: b.file_size_limit, allowed_mime_types: b.allowed_mime_types })), files: r.files, skipped: r.skipped });
  } catch (e) { console.error("backup-storage", (e as Error).message); return json({ error: "storage" }, 500); }
});
