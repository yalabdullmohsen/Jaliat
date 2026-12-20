// portal-upload: رابط رفع موقَّع لمرفقات بوابة المنسقين في bucket «requests» (portal/<الحساب>/<uuid>.<امتداد>).
// المصدر كما نُشر (الإصدار 4) مع إضافة JL-SREPORT-PHOTOS: مقاطع الفيديو mp4/mov من الجوال.
// الحدود: الصورة وPDF 10 م.ب، والصوت والفيديو 50 م.ب = حد الملف الواحد في خطة Supabase المجانية (الأعلى منه يرفضه التخزين أصلًا).
// الرمز token يصلح أيضًا للرفع القابل للاستئناف (TUS، الترويسة x-signature).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const DOC: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "application/pdf": "pdf" };
const AUD: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac", "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/wav": "wav", "audio/x-wav": "wav" };
const VID: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov" };
const MB = 1024 * 1024;
const unavailable = () => J({ ok: false, msg: "خدمة الرفع غير متاحة مؤقتًا، حاول مرة أخرى" }, 503);
const own = (m: Record<string, string>, k: string): string | undefined =>
  Object.prototype.hasOwnProperty.call(m, k) ? m[k] : undefined;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, msg: "طريقة الطلب غير مدعومة" }), {
      status: 405, headers: { ...CORS, "Content-Type": "application/json", Allow: "POST, OPTIONS" }
    });
  }
  let body: unknown;
  try { body = await req.json(); } catch { return J({ ok: false, msg: "طلب غير صالح" }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return J({ ok: false, msg: "طلب غير صالح" }, 400);
  const { s, type, size } = body as Record<string, unknown>;
  try {
    if (!s || typeof s !== "string") return J({ ok: false, msg: "انتهت الجلسة" }, 401);
    const t = typeof type === "string" ? type.split(";")[0].trim().toLowerCase() : "";
    const audio = own(AUD, t), video = own(VID, t);
    const big = !!(audio || video); const ext = own(DOC, t) || audio || video;
    if (!ext) return J({ ok: false, msg: "المسموح صور أو ملفات PDF أو تسجيلات صوتية أو مقاطع فيديو" }, 400);
    const max = (big ? 50 : 10) * MB;
    if (typeof size !== "number" || !Number.isSafeInteger(size) || size <= 0) {
      return J({ ok: false, msg: "حجم الملف غير صالح" }, 400);
    }
    if (size > max) return J({ ok: false, msg: `حجم الملف أكبر من ${big ? 50 : 10} ميغابايت` }, 400);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: ses, error: sesError } = await sb.from("portal_sessions").select("account_id, expires").eq("token", s).maybeSingle();
    if (sesError) return unavailable();
    const expires = ses?.expires == null ? NaN : Date.parse(ses.expires);
    if (!ses || !Number.isFinite(expires) || expires <= Date.now()) return J({ ok: false, msg: "انتهت الجلسة، سجّل الدخول من جديد" }, 401);
    const { data: acc, error: accError } = await sb.from("portal_accounts").select("id, active, role").eq("id", ses.account_id).maybeSingle();
    if (accError) return unavailable();
    if (!acc?.active) return J({ ok: false, msg: "الحساب موقوف" }, 403);
    /* v392: حساب التسجيل المفتوح يرفع صوتًا فقط، وبحد يومي */
    if (acc.role === "مسجّل") {
      if (!audio) return J({ ok: false, msg: "هذا الحساب لتسجيل الصوت فقط" }, 403);
      const { data: stop, error: gateError } = await sb.rpc("rec_upload_gate", { p_acc: acc.id });
      if (gateError || (stop !== null && (typeof stop !== "string" || !stop.trim()))) return unavailable();
      if (stop) return J({ ok: false, msg: stop }, 429);
    }
    const path = `portal/${acc.id}/${crypto.randomUUID()}.${ext}`;
    const { data, error } = await sb.storage.from("requests").createSignedUploadUrl(path);
    if (error || !data?.signedUrl || !data?.token) return unavailable();
    return J({ ok: true, path, url: data.signedUrl, token: data.token });
  } catch { return unavailable(); }
});
