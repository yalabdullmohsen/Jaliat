// Reads an attached official letter (PDF or image) with Gemini and returns the fields needed to issue a lesson permit.
// Staff only (valid session of an active profile). Free path: GEMINI_API_KEY.
// v4: fast model first (2.5-flash, no thinking); first model gets 75s (a scanned PDF can legitimately take long), later ones 35s; global deadline 135s (< worker limit 150s); timings logged.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const GEM = Deno.env.get("GEMINI_API_KEY"), G = "https://generativelanguage.googleapis.com";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
let MODELS: string[] = [];
const ver = (n: string) => parseFloat(n.match(/gemini-([\d.]+)/)?.[1] || "0");
const rank = (n: string) => /gemini-2\.5-flash$/.test(n) ? 0 : /gemini-2\.5-flash-lite$/.test(n) ? 1 : /gemini-2\.0-flash$/.test(n) ? 2 : 3;
async function models() {
  if (MODELS.length) return MODELS;
  const L = await fetch(`${G}/v1beta/models?key=${GEM}&pageSize=200`, { signal: AbortSignal.timeout(8000) }).then((r) => r.json());
  const ok = (L.models || []).filter((m: { name: string; supportedGenerationMethods?: string[] }) => (m.supportedGenerationMethods || []).includes("generateContent") && /^models\/gemini-[\d.]+-flash(-lite)?$/.test(m.name));
  ok.sort((a: { name: string }, b: { name: string }) => rank(a.name.replace("models/", "")) - rank(b.name.replace("models/", "")) || ver(b.name) - ver(a.name));
  MODELS = ok.slice(0, 4).map((m: { name: string }) => m.name.replace("models/", "")); if (!MODELS.length) MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite"]; console.log("models", MODELS.join(",")); return MODELS;
}
async function call(m: string, parts: unknown[], think: boolean, ms: number) {
  const cfg: Record<string, unknown> = { temperature: 0.1, maxOutputTokens: 4096, responseMimeType: "application/json" };
  if (think) cfg.thinkingConfig = ver(m) >= 3 ? { thinkingLevel: "low" } : { thinkingBudget: 0 };
  try {
    return await fetch(`${G}/v1beta/models/${m}:generateContent?key=${GEM}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: cfg }), signal: AbortSignal.timeout(ms) }).then((x) => x.json());
  } catch (_e) { return { error: { status: "DEADLINE_EXCEEDED", code: 504, message: "النموذج بطيء", slow: true } }; }
}
async function gem(parts: unknown[]) {
  let last = ""; const t0 = Date.now(), ms = await models();
  for (let i = 0; i < ms.length; i++) { const m = ms[i]; for (let k = 0; k < 2; k++) {
    const left = 135000 - (Date.now() - t0); if (left < 8000) throw new Error(last || "القراءة بطيئة الآن، أعد المحاولة بعد قليل");
    const lim = Math.min(i === 0 ? 75000 : 35000, left);
    let r = await call(m, parts, ver(m) >= 2.5, lim);
    if (r.error && /thinking/i.test(r.error.message || "") && !r.error.slow) r = await call(m, parts, false, Math.min(lim, 135000 - (Date.now() - t0)));
    console.log(JSON.stringify({ m, k, t: Date.now() - t0, err: r.error ? (r.error.status || r.error.code) : null, msg: r.error ? String(r.error.message || "").slice(0, 160) : null }));
    if (r.error) { last = r.error.status === "RESOURCE_EXHAUSTED" ? "تجاوز الحد المجاني المؤقت، أعد المحاولة بعد دقيقة" : (r.error.message || "خطأ في خدمة القراءة");
      if (r.error.slow) break;
      if (["UNAVAILABLE", "RESOURCE_EXHAUSTED", "INTERNAL", "DEADLINE_EXCEEDED"].includes(r.error.status) || r.error.code >= 500) { await new Promise((z) => setTimeout(z, 800 * (k + 1))); continue; } if (r.error.code === 404) break; throw new Error(last); }
    const t = r.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "{}";
    return JSON.parse(t.replace(/^```json\s*|```$/g, ""));
  } }
  throw new Error(last || "خدمة القراءة مشغولة، أعد المحاولة");
}
const PROMPT = (today: string) => `أنت تقرأ كتاباً رسمياً من وزارة الشؤون الإسلامية في الكويت (غالباً موافقة إدارة المساجد أو طلب إقامة دروس دينية للجاليات).
استخرج بيانات إصدار «تصريح إلقاء درس» لكل درس مذكور في الكتاب (قد يحتوي الكتاب جدولاً بعدة دروس، فأعد كل صف عنصراً مستقلاً).
تاريخ اليوم ${today}. أعد JSON فقط بهذا الشكل:
{"no":"رقم الكتاب مثل 2610-0775 أو فارغ","letter_date":"YYYY-MM-DD أو فارغ","comm":"الجالية أو الجهة الطالبة","approved":true/false (هل الكتاب يتضمن موافقة أو لا مانع),
 "items":[{"sheikh":"اسم الشيخ/المحاضر كما ورد","mosque":"اسم المسجد كما ورد بدون كلمة مسجد","area":"المنطقة","gov":"المحافظة","topic":"عنوان أو نوع الدرس","lang":"لغة الدرس",
   "days":"أيام الدرس كما وردت (مثل: السبت والثلاثاء)","date":"YYYY-MM-DD أول تاريخ للدرس بعد اليوم إن عُرفت الأيام، وإلا تاريخ البداية","from":"HH:MM بنظام 24 ساعة","to":"HH:MM","prayer":"الصلاة المرتبطة إن ذُكرت مثل بعد صلاة المغرب",
   "start":"YYYY-MM-DD بداية مدة الموافقة إن ذُكرت","end":"YYYY-MM-DD نهاية المدة إن ذُكرت"}],
 "note":"ملاحظة قصيرة بالعربية عن أي شرط مهم في الكتاب"}
إذا ذُكر وقت مرتبط بصلاة دون ساعة فقدّر الوقت المعتاد في الكويت (المغرب 17:30 تقريباً شتاءً، العشاء 18:45) واذكر ذلك في prayer. لا تخترع اسماً غير موجود؛ اترك الحقل فارغاً.`;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const [{ data: u }] = await Promise.all([sb.auth.getUser(tok), GEM ? models().catch(() => []) : Promise.resolve([])]);
    if (!u?.user) return J({ error: "سجّل دخولك" }, 401);
    const { data: p } = await sb.from("profiles").select("active").eq("id", u.user.id).maybeSingle(); if (!p?.active) return J({ error: "للموظفين فقط" }, 403);
    if (!GEM) return J({ error: "خدمة القراءة غير مفعّلة" }, 500);
    const { b64, mime, text } = await req.json();
    const today = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
    const parts: unknown[] = [{ text: PROMPT(today) }];
    if (b64) { if (b64.length > 14_000_000) return J({ error: "الملف كبير، الحد 10 ميغا" }, 400); parts.push({ inline_data: { mime_type: mime || "application/pdf", data: b64 } }); }
    else if (text) parts.push({ text: "نص الكتاب:\n" + String(text).slice(0, 30000) });
    else return J({ error: "أرفق الكتاب" }, 400);
    return J(await gem(parts));
  } catch (e) { console.error("doc-read", String((e as Error)?.message || e)); return J({ error: String((e as Error)?.message || e) }, 500); }
});
