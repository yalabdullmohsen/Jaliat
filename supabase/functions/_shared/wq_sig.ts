// توقيع طلبات وثيقة ← إنجاز (B12): HMAC-SHA256 على «الطابع.الرقم-الفريد.بصمة-الجسم» بالرمز المشترك نفسه (لا يُرسل الرمز).
// المقارنة ثابتة الزمن على بصمات بطول ثابت، وتُفحص كل الرموز (التدوير المزدوج: watheqa_ingest وwatheqa_ingest_next).
// دوال نقية تعمل في Deno (Edge) وNode 22 (الاختبارات) بـ Web Crypto.
const enc = new TextEncoder();
export const MAX_SKEW_MS = 300_000;
export const NONCE_RE = /^[A-Za-z0-9_-]{16,80}$/;

export function hex(b: ArrayBuffer | Uint8Array): string {
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", (typeof data === "string" ? enc.encode(data) : data) as BufferSource));
}
export async function hmacHex(key: string, msg: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}
export function sameHex(a: string, b: string): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i % (b.length || 1)) || 0);
  return d === 0;
}
// الرسالة الموقّعة: ts.nonce.sha256(body)
export async function signBody(key: string, ts: string, nonce: string, body: string): Promise<string> {
  return hmacHex(key, `${ts}.${nonce}.${await sha256Hex(body)}`);
}
export type SigCheck = { ok: true; ts: Date; nonce: string } | { ok: false; why: "missing" | "skew" | "nonce" | "sig" };
// يتحقق من التوقيع مقابل كل الرموز المقبولة (بلا خروج مبكر). now قابل للحقن للاختبار.
export async function verifySig(keys: string[], h: { ts?: string | null; nonce?: string | null; sig?: string | null }, body: string, now = Date.now()): Promise<SigCheck> {
  if (!h.ts || !h.nonce || !h.sig) return { ok: false, why: "missing" };
  const t = /^\d{10,13}$/.test(h.ts) ? Number(h.ts.length === 10 ? +h.ts * 1000 : +h.ts) : Date.parse(h.ts);
  if (!Number.isFinite(t) || Math.abs(now - t) > MAX_SKEW_MS) return { ok: false, why: "skew" };
  if (!NONCE_RE.test(h.nonce)) return { ok: false, why: "nonce" };
  const want = h.sig.toLowerCase();
  let ok = false;
  for (const k of keys) ok = sameHex(await signBody(k, h.ts, h.nonce, body), want) || ok;
  return ok && keys.length > 0 ? { ok: true, ts: new Date(t), nonce: h.nonce } : { ok: false, why: "sig" };
}
