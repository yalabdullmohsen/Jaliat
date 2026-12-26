// منطق backup-storage النقي (يُختبر في Node): جرد المخازن بتوازٍ محدود وتوقيع الروابط دفعات.
// deno-lint-ignore-file no-explicit-any
export const TRANSIENT = ["wq-att"]; // مساحة معالجة مؤقتة (B26): أصلها في وثيقة، ونصها وبياناتها في قاعدة البيانات المنسوخة
export const SIGN_TTL = 900;
type F = { bucket: string; path: string; size: number | null; etag: string | null; mimetype: string | null; url?: string | null; unchanged?: boolean };

export async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}
export async function listBucket(st: any, bucket: string): Promise<F[]> {
  const files: F[] = []; let level = [""];
  while (level.length) {
    const next: string[] = [];
    await pool(level, 12, async (prefix) => {
      for (let off = 0; ; off += 1000) {
        const { data, error } = await st.from(bucket).list(prefix, { limit: 1000, offset: off, sortBy: { column: "name", order: "asc" } });
        if (error) throw error;
        for (const it of data ?? []) {
          const path = prefix ? `${prefix}/${it.name}` : it.name;
          if (!it.id) { next.push(path); continue; }
          const m = it.metadata ?? {}; files.push({ bucket, path, size: m.size ?? null, etag: m.eTag ?? null, mimetype: m.mimetype ?? null });
        }
        if (!data || data.length < 1000) break;
      }
    });
    level = next;
  }
  return files.sort((a, b) => (a.path < b.path ? -1 : 1));
}
// known: ما لدى الماك من قبل ({bucket,path,etag}) ← لا رابط لما لم يتغيّر (نسخ تفاضلي). بلا known = كل الملفات الدائمة.
export async function inventory(st: any, buckets: { id: string }[], opt: { known?: any[]; transient?: boolean; kept?: string[] } = {}) {
  const key = (b: unknown, p: unknown, e: unknown) => JSON.stringify([b, p, e]);
  const known = new Set((Array.isArray(opt.known) ? opt.known : []).map((k) => key(k?.bucket, k?.path, k?.etag)));
  const kept = new Set(opt.kept ?? []);
  const files: F[] = [], skipped: { bucket: string; note: string }[] = [];
  for (const b of buckets) {
    if (TRANSIENT.includes(b.id) && !opt.transient) { skipped.push({ bucket: b.id, note: "transient" }); continue; }
    // صوت ثبت حفظه على جهاز الويندوز (rec_audio_kept): خارج نسخة الماك بقرار المالك 26/12/2026
    const all = await listBucket(st, b.id), L = b.id === "requests" ? all.filter((f) => !kept.has(f.path)) : all, need = L.filter((f) => !f.etag || !known.has(key(f.bucket, f.path, f.etag)));
    L.forEach((f) => { if (!need.includes(f)) f.unchanged = true; });
    for (let i = 0; i < need.length; i += 500) {
      const part = need.slice(i, i + 500), { data, error } = await st.from(b.id).createSignedUrls(part.map((f) => f.path), SIGN_TTL);
      if (error) throw error;
      const by = new Map((data ?? []).map((d: any) => [d.path, d.error ? null : d.signedUrl]));
      // رابط ناقص = فشل صريح: لا تُعلن نسخة مكتملة وفيها ملف بلا رابط
      for (const f of part) { f.url = (by.get(f.path) as string) ?? null; if (!f.url) throw new Error("sign"); }
    }
    if (all.length > L.length) skipped.push({ bucket: b.id, note: `audio ${all.length - L.length}` });
    files.push(...L);
  }
  return { files, skipped };
}
