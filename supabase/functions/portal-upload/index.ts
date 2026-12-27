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
const MB = 1024 * 1024, DAY_N = 60, DAY_MB = 200;
/* تعذّرت القراءة: ليس «جلسة منتهية» ولا «حسابًا موقوفًا»، فالبوابة تحفظ التسجيل وتعيد الرفع */
const BUSY = () => J({ ok: false, msg: "الخادم مشغول، أعد المحاولة بعد قليل" }, 503);
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const { s, type, size } = await req.json();
    if (!s || typeof s !== "string") return J({ ok: false, msg: "انتهت الجلسة" }, 401);
    const t = String(type || "").split(";")[0].trim();
    const big = !!(AUD[t] || VID[t]); const ext = DOC[t] || AUD[t] || VID[t];
    if (!ext) return J({ ok: false, msg: "المسموح صور أو ملفات PDF أو تسجيلات صوتية أو مقاطع فيديو" }, 400);
    const max = (big ? 50 : 10) * MB;
    if (!size || size > max) return J({ ok: false, msg: `حجم الملف أكبر من ${big ? 50 : 10} ميغابايت` }, 400);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    /* الجلسات محفوظة ببصمتها (v714a) */
    const key = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const { data: ses, error: e1 } = await sb.from("portal_sessions").select("account_id, expires").in("token", s.length === 48 ? [key, s] : [key]).maybeSingle();
    if (e1) return BUSY();
    if (!ses || new Date(ses.expires) < new Date()) return J({ ok: false, msg: "انتهت الجلسة، سجّل الدخول من جديد" }, 401);
    const { data: acc, error: e2 } = await sb.from("portal_accounts").select("id, active, role").eq("id", ses.account_id).maybeSingle();
    if (e2) return BUSY();
    if (!acc?.active) return J({ ok: false, msg: "الحساب موقوف" }, 403);
    /* v392: حساب التسجيل المفتوح يرفع صوتًا فقط، وبحد يومي */
    if (acc.role === "مسجّل") {
      if (!AUD[t]) return J({ ok: false, msg: "هذا الحساب لتسجيل الصوت فقط" }, 403);
      const { data: stop } = await sb.rpc("rec_upload_gate", { p_acc: acc.id });
      if (stop) return J({ ok: false, msg: stop }, 429);
    }
    /* حد لكل حساب في 24 ساعة (الأعلى فعليًا حتى اليوم 9 ملفات و25 م.ب): يحمي المساحة من حساب واحد. 429 يُبقي التسجيل على الجوال ويُعاد وحده */
    else {
      const { data: L } = await sb.storage.from("requests").list(`portal/${acc.id}`, { limit: DAY_N, sortBy: { column: "created_at", order: "desc" } });
      const day = (L || []).filter((f) => Date.now() - Date.parse(f.created_at || "") < 864e5);
      if (day.length >= DAY_N || day.reduce((n, f) => n + (Number(f.metadata?.size) || 0), 0) + Number(size) > DAY_MB * MB) return J({ ok: false, msg: "بلغت الحد اليومي للملفات، أعد المحاولة غدًا" }, 429);
    }
    const path = `portal/${acc.id}/${crypto.randomUUID()}.${ext}`;
    const { data, error } = await sb.storage.from("requests").createSignedUploadUrl(path);
    if (error) return J({ ok: false, msg: "تعذّر تجهيز الرفع" }, 500);
    return J({ ok: true, path, url: data.signedUrl, token: data.token });
  } catch (_) { return J({ ok: false, msg: "طلب غير صالح" }, 400); }
});
