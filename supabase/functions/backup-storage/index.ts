// نسخ ملفات Storage لإنجاز إلى منظومة النسخ الخارجي على ماك يوسف.
// مصادقة بمفتاح خاص (x-backup-key) تُقارَن بصمته SHA-256 بالمخزّنة في private.backup_keys عبر public.backup_key_ok (service_role فقط).
// يعيد قائمة الملفات (الحجم وeTag من Storage) مع روابط موقّعة صالحة 120 ثانية؛ لا يكتب ولا يحذف شيئًا.
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const key = req.headers.get("x-backup-key") || "";
  if (key.length < 32) return new Response("forbidden", { status: 403 });
  const h = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
  const { data: ok, error: e0 } = await sb.rpc("backup_key_ok", { p_hash: h });
  if (e0 || ok !== true) return new Response("forbidden", { status: 403 });
  const { data: buckets, error: e1 } = await sb.storage.listBuckets();
  if (e1) return new Response(JSON.stringify({ error: e1.message }), { status: 500 });
  const files: unknown[] = [];
  for (const b of buckets ?? []) {
    const walk = async (prefix: string) => {
      for (let off = 0; ; off += 1000) {
        const { data, error } = await sb.storage.from(b.id).list(prefix, { limit: 1000, offset: off });
        if (error) throw error;
        for (const it of data ?? []) {
          const path = prefix ? `${prefix}/${it.name}` : it.name;
          if (!it.id) { await walk(path); continue; }
          const m = (it.metadata ?? {}) as Record<string, unknown>;
          const { data: s } = await sb.storage.from(b.id).createSignedUrl(path, 120);
          files.push({ bucket: b.id, path, size: m.size ?? null, etag: m.eTag ?? null, mimetype: m.mimetype ?? null, url: s?.signedUrl ?? null });
        }
        if (!data || data.length < 1000) break;
      }
    };
    await walk("");
  }
  return new Response(JSON.stringify({ buckets: (buckets ?? []).map((b) => ({ id: b.id, public: b.public, file_size_limit: b.file_size_limit, allowed_mime_types: b.allowed_mime_types })), files }), { headers: { "content-type": "application/json" } });
});
