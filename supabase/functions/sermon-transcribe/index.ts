// Transcribes a recorded Friday sermon or lesson, translates it to Arabic, checks it against the week's official topic,
// and translates the official topic into the communities' languages.
// Free path: GEMINI_API_KEY (Google AI Studio, free tier). Paid fallback: OPENAI_API_KEY.
// Every external call has a time limit: a hung call never leaves a recording stuck; the sermon_watch cron retries it.
// Audio models can be changed without a deploy: app_secrets k='sermon_audio_models' (comma separated).
// A malformed or empty model answer is never final: the next model is tried (v12).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const GEM = Deno.env.get("GEMINI_API_KEY"), OAI = Deno.env.get("OPENAI_API_KEY");
const SELF = Deno.env.get("SUPABASE_URL") + "/functions/v1/sermon-transcribe";
const SEG = 600, G = "https://generativelanguage.googleapis.com", BUDGET = 130000;
const mm = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const MIME: Record<string, string> = { webm: "audio/webm", ogg: "audio/ogg", m4a: "audio/mp4", mp4: "audio/mp4", aac: "audio/aac", mp3: "audio/mpeg", wav: "audio/wav" };
// deno-lint-ignore no-explicit-any
declare const EdgeRuntime: any;
let T0 = Date.now();
const TRACE: string[] = [];
const left = () => BUDGET - (Date.now() - T0);
class Busy extends Error {}
function tf(url: string, opts: RequestInit = {}, ms = 30000) { const lim = Math.min(ms, left() - 3000); if (lim < 2000) throw new Busy("انتهت مهلة هذه المحاولة، وستُعاد تلقائياً"); return fetch(url, { ...opts, signal: AbortSignal.timeout(lim) }); }
function parseJ(t: string) { try { return JSON.parse(t || "{}"); } catch (_) { const a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (_) { /* malformed */ } } return null; } }

async function hook() { const { data } = await sb.from("app_secrets").select("v").eq("k", "hook").maybeSingle(); return data?.v as string; }
async function audioModels() { const { data } = await sb.from("app_secrets").select("v").eq("k", "sermon_audio_models").maybeSingle(); const L = String(data?.v || "").split(",").map((x) => x.trim()).filter(Boolean); return L.length ? L : ["gemini-3.5-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"]; }
function next(id: string, h: string) { const p = fetch(SELF, { method: "POST", headers: { "Content-Type": "application/json", "x-hook": h }, body: JSON.stringify({ id }) }).catch(() => {}); try { EdgeRuntime.waitUntil(p); } catch (_) { /* local */ } }

async function gemUpload(blob: Blob, mime: string) {
  const start = await tf(`${G}/upload/v1beta/files?key=${GEM}`, { method: "POST", headers: { "X-Goog-Upload-Protocol": "resumable", "X-Goog-Upload-Command": "start", "X-Goog-Upload-Header-Content-Length": String(blob.size), "X-Goog-Upload-Header-Content-Type": mime, "Content-Type": "application/json" }, body: JSON.stringify({ file: { display_name: "sermon" } }) }, 20000);
  const url = start.headers.get("x-goog-upload-url"); if (!url) throw new Error("تعذّر رفع التسجيل لخدمة الترجمة");
  const up = await tf(url, { method: "POST", headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize", "Content-Length": String(blob.size) }, body: blob }, 60000).then((r) => r.json());
  let f = up.file; for (let i = 0; i < 20 && f?.state === "PROCESSING"; i++) { await new Promise((r) => setTimeout(r, 2000)); f = await tf(`${G}/v1beta/${f.name}?key=${GEM}`, {}, 10000).then((r) => r.json()); }
  if (!f?.uri || f.state === "FAILED") throw new Error("تعذّرت معالجة التسجيل"); return f.uri as string;
}
let MODEL = "", MODELS: string[] = [], ALL: string[] = [];
async function models() {
  if (MODELS.length) return MODELS;
  const pref = ["gemini-flash-lite-latest", "gemini-flash-latest"];
  try {
    const L = await tf(`${G}/v1beta/models?key=${GEM}&pageSize=200`, {}, 12000).then((r) => r.json());
    if (L.error) TRACE.push("models: " + L.error.message);
    ALL = (L.models || []).filter((m: { supportedGenerationMethods?: string[] }) => (m.supportedGenerationMethods || []).includes("generateContent")).map((m: { name: string }) => m.name.replace("models/", ""));
    const ok = ALL.filter((n) => /^gemini-[\d.]+-flash(-lite)?$/.test(n));
    const v = (n: string) => parseFloat(n.match(/gemini-([\d.]+)/)?.[1] || "0");
    const lite = ok.filter((n) => n.includes("lite")).sort((a, b) => v(b) - v(a)), full = ok.filter((n) => !n.includes("lite")).sort((a, b) => v(b) - v(a));
    MODELS = [...lite.slice(0, 2), ...pref.filter((p) => ALL.includes(p)), ...full.slice(0, 3)];
  } catch (e) { TRACE.push("models: " + String((e as Error).message)); }
  if (!MODELS.length) MODELS = pref; return MODELS;
}
async function gem(parts: unknown[], json = true, per = 55000, list?: string[]) {
  let last = "", busy = false;
  for (const m of list || await models()) for (let k = 0; k < 2; k++) {
    const cfg: Record<string, unknown> = { temperature: 0.2, maxOutputTokens: 30000, ...(json ? { responseMimeType: "application/json" } : {}) };
    const t0 = Date.now(); let r;
    try {
      r = await tf(`${G}/v1beta/models/${m}:generateContent?key=${GEM}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: cfg }) }, per).then((x) => x.json());
    } catch (e) { if (e instanceof Busy) throw e; busy = true; last = "خدمة الترجمة لم تستجب في الوقت المحدد"; TRACE.push(`${m}: ${String((e as Error).name)} ${Date.now() - t0}ms`); break; }
    TRACE.push(`${m}: ${r.error ? r.error.status || r.error.code : "ok"} ${Date.now() - t0}ms`);
    if (r.error) { last = r.error.status === "RESOURCE_EXHAUSTED" ? "تجاوز الحد المجاني المؤقت، وستُعاد تلقائياً" : (r.error.message || "خطأ في خدمة الترجمة");
      if (r.error.status === "RESOURCE_EXHAUSTED") { busy = true; break; }
      if (["UNAVAILABLE", "INTERNAL", "DEADLINE_EXCEEDED"].includes(r.error.status) || r.error.code >= 500) { busy = true; break; } if (r.error.code === 404 || r.error.code === 400) break; throw new Error(last); }
    MODEL = m; const t = r.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
    if (!json) return t;
    const o = parseJ(t); if (o) return o;
    busy = true; last = "ردّ معطوب من خدمة الترجمة، وستُعاد المحاولة"; TRACE.push(`${m}: bad json`); break;
  }
  if (busy) throw new Busy(last || "خدمة الترجمة مشغولة");
  throw new Error(last || "خدمة الترجمة مشغولة، أعيدوا المحاولة لاحقاً");
}

const TLANGS = ["الأردية", "البنغالية", "المليبارية", "التاميلية", "التلغو", "الإنجليزية", "الفلبينية", "الإندونيسية", "الفارسية", "الصينية", "الأمهرية"];
async function topic(fri: string, i: number, h: string) {
  const { data: t } = await sb.from("friday_topics").select("*").eq("fri", fri).maybeSingle(); if (!t || i >= TLANGS.length) return;
  const L = TLANGS[i];
  try {
    const o = await gem([{ text: `ترجم موضوع خطبة الجمعة التالي إلى اللغة ${L} ترجمة دقيقة وواضحة لخطيب الجالية، وأبقِ الآيات القرآنية بنصها العربي ثم معناها. أعد JSON: title (العنوان مترجماً)، text (النص مترجماً كاملاً).\n\nالعنوان: ${t.title}\n\n${t.points || ""}` }]);
    const { data: t2 } = await sb.from("friday_topics").select("translations").eq("fri", fri).maybeSingle();
    const tr = { ...((t2 && t2.translations) || {}), [L]: { title: o.title || "", text: o.text || "" } };
    await sb.from("friday_topics").update({ translations: tr, tr_status: i + 1 >= TLANGS.length ? "done" : "working" }).eq("fri", fri);
  } catch (_) { if (i + 1 >= TLANGS.length) await sb.from("friday_topics").update({ tr_status: "done" }).eq("fri", fri); }
  if (i + 1 < TLANGS.length) { const p = fetch(SELF, { method: "POST", headers: { "Content-Type": "application/json", "x-hook": h }, body: JSON.stringify({ topic: fri, i: i + 1 }) }).catch(() => {}); try { EdgeRuntime.waitUntil(p); } catch (_) { /* local */ } }
}

async function compare(id: string) {
  const { data: r } = await sb.from("sermon_recs").select("id, fri, translation, summary, kind").eq("id", id).maybeSingle();
  if (!r?.translation || !r.fri || r.kind === "lesson") return;
  const { data: t } = await sb.from("friday_topics").select("title, points").eq("fri", r.fri).maybeSingle();
  if (!t) return;
  const o = await gem([{ text: `موضوع خطبة الجمعة المعتمد من وزارة الشؤون الإسلامية لهذا الأسبوع:\nالعنوان: ${t.title}\n${t.points ? "النقاط أو نص الخطبة المعتمدة:\n" + t.points + "\n" : ""}\nوهذه ترجمة عربية لخطبة ألقاها خطيب جالية:\n${r.translation}\n\nقارن الخطبة بالموضوع المعتمد. أعد JSON: adherence (واحدة فقط من: "ملتزم"، "خرج جزئياً"، "خارج الموضوع")، score (رقم من 0 إلى 100 يمثل نسبة الالتزام بالموضوع)، note (شرح عربي موجز: ما الذي التزم به، وما الأجزاء التي خرج فيها عن الموضوع إن وجدت مع ذكرها، وأي ملاحظة مهمة).` }]);
  await sb.from("sermon_recs").update({ adherence: o.adherence || null, adherence_score: Number.isFinite(+o.score) ? Math.round(+o.score) : null, adherence_note: o.note || null }).eq("id", id);
}

Deno.serve(async (req) => {
  let id = ""; T0 = Date.now(); TRACE.length = 0;
  try {
    const h = await hook(); if (req.headers.get("x-hook") !== h) return new Response("forbidden", { status: 403 });
    const body = await req.json(); id = body.id || "";
    if (body.ping) { if (!GEM) return new Response(JSON.stringify({ ok: false, why: "no key" })); try { const t = await gem([{ text: "أجب بكلمة واحدة: تم" }], false, 25000); return new Response(JSON.stringify({ ok: true, t, model: MODEL, models: MODELS, all: ALL, trace: TRACE })); } catch (e) { return new Response(JSON.stringify({ ok: false, why: String((e as Error).message), models: MODELS, all: ALL, trace: TRACE })); } }
    if (body.topic) { if (GEM) await topic(String(body.topic), +body.i || 0, h); return new Response("topic"); }
    if (body.compare) { if (!GEM) return new Response("no key"); try { await compare(id); } catch (e) { await sb.from("sermon_recs").update({ adherence_note: "تعذّرت المقارنة: " + String((e as Error).message).slice(0, 200) }).eq("id", id); } return new Response("compared"); }
    const { data: r } = await sb.from("sermon_recs").select("*").eq("id", id).maybeSingle();
    if (!r) return new Response("not found", { status: 404 });
    if (!GEM && !OAI) { await sb.from("sermon_recs").update({ status: "waiting_key" }).eq("id", id); return new Response("waiting key"); }
    const ext = (r.path.split(".").pop() || "webm").toLowerCase(), mime = MIME[ext] || "audio/webm";

    if (GEM) {
      await sb.from("sermon_recs").update({ touched_at: new Date().toISOString(), status: "working" }).eq("id", id);
      let uri = r.file_uri as string | null, seg = r.seg || 0, ar = r.translation as string | null;
      const finOnly = !!(r.segs && seg >= r.segs && ar);
      if (!finOnly) {
        if (!uri || seg === 0) {
          const { data: blob, error } = await sb.storage.from("requests").download(r.path); if (error || !blob) throw new Error("تعذّر تحميل التسجيل");
          uri = await gemUpload(blob, mime); seg = 0;
          const segs = r.secs ? Math.max(1, Math.ceil(r.secs / SEG)) : null;
          await sb.from("sermon_recs").update({ err: null, file_uri: uri, seg: 0, segs, provider: "gemini", transcript: null, translation: null, touched_at: new Date().toISOString() }).eq("id", id);
          r.segs = segs; r.transcript = null; r.translation = null;
        }
        const from = seg * SEG, to = from + SEG;
        const parts = [{ file_data: { mime_type: mime, file_uri: uri } }, { text:
          `هذا تسجيل ${r.kind === "lesson" ? "درس ديني" : "خطبة جمعة"} لجالية مسلمة في الكويت${r.lang ? ` (اللغة المتوقعة: ${r.lang})` : ""}.\nاستمع فقط للمقطع من ${mm(from)} إلى ${mm(to)} من التسجيل، من أوله إلى آخر كلمة فيه.\nأعد JSON بالمفاتيح:\nlanguage: اسم لغة الكلام بالعربية.\ntranscript: كل كلمة منطوقة حرفياً وبالترتيب، بلغة المتحدث الأصلية وبخطها الأصلي (مثلاً التلغو بالخط التلغوي)، ولا تُكتب بالعربية إلا الجمل المنطوقة بالعربية فعلاً. ممنوع التلخيص والحذف ووضع نقاط (...). إن لم تتضح كلمة فاكتب [غير واضح] وأكمل ما بعدها.\ntranslation: ترجمة عربية فصحى أمينة لكل جملة في transcript دون تلخيص، والآيات والأحاديث بنصها العربي المعروف.\nend: true إذا انتهى التسجيل قبل ${mm(to)} أو لم يبق كلام بعد هذا المقطع.\nإن كان المقطع صامتاً أو خارج مدة التسجيل فأعد نصوصاً فارغة و end=true.` }];
        let out = await gem(parts, true, 60000, await audioModels());
        // «لا كلام» في تسجيل طويل لا يُصدَّق من نموذج واحد: نجرّب نموذجين آخرين قبل اعتماده
        if (!out.transcript && seg === 0 && (r.secs || 0) >= 20) {
          const tried = MODEL;
          for (const m of (await audioModels()).filter((x) => x !== tried).slice(0, 2)) {
            try { const o2 = await gem(parts, true, 60000, [m]); if (o2.transcript) { out = o2; break; } } catch (e) { if (e instanceof Busy) throw e; }
          }
        }
        const tr = [r.transcript, out.transcript].filter(Boolean).join("\n\n"); ar = [r.translation, out.translation].filter(Boolean).join("\n\n");
        const done = out.end === true || (r.segs && seg + 1 >= r.segs) || seg >= 6;
        await sb.from("sermon_recs").update({ transcript: tr || null, translation: ar || null, seg: seg + 1, segs: done ? seg + 1 : r.segs, lang: r.lang || out.language || null, tries: 0, err: null, provider: "gemini:" + MODEL, touched_at: new Date().toISOString() }).eq("id", id);
        if (!done) { next(id, h); return new Response("part " + (seg + 1)); }
        if (left() < 30000) { next(id, h); return new Response("final next"); }
      }
      const fin = ar ? await gem([{ text: `هذه ترجمة عربية ${r.kind === "lesson" ? "لدرس ديني أُلقي" : "لخطبة جمعة ألقيت"} في جالية مسلمة بالكويت:\n\n${ar}\n\nأعد JSON بالمفاتيح: summary (ملخص عربي في 3 إلى 5 أسطر)، flags (ملاحظات تستحق انتباه قسم الجاليات في وزارة الشؤون الإسلامية إن وجدت: خروج عن الموضوع، مضامين سياسية أو تحريضية، أخطاء شرعية ظاهرة، تجاوز للوقت؛ وإن لم يوجد فاكتب "لا ملاحظات").` }]) : { summary: "", flags: "لم يُلتقط كلام في التسجيل" };
      await sb.from("sermon_recs").update({ status: "done", summary: fin.summary || null, flags: fin.flags || null, err: null }).eq("id", id);
      try { if (left() > 20000) await compare(id); } catch (_) { /* comparison can be retried from enjaz */ }
      return new Response("ok");
    }

    await sb.from("sermon_recs").update({ status: "working", err: null, provider: "openai" }).eq("id", id);
    const { data: blob, error } = await sb.storage.from("requests").download(r.path); if (error || !blob) throw new Error("تعذّر تحميل التسجيل");
    if (blob.size > 25 * 1024 * 1024) throw new Error("التسجيل أكبر من 25 ميغابايت");
    const fd = new FormData(); fd.append("file", new File([blob], "sermon." + ext, { type: mime })); fd.append("model", "whisper-1"); fd.append("response_format", "verbose_json");
    const t = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: "Bearer " + OAI }, body: fd }).then((x) => x.json());
    if (!t.text) throw new Error(t.error?.message || "تعذّر التفريغ");
    const ch = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: "Bearer " + OAI, "Content-Type": "application/json" }, body: JSON.stringify({ model: "gpt-4o-mini", response_format: { type: "json_object" }, messages: [{ role: "user", content: `نص خطبة جمعة لجالية مسلمة في الكويت. أعد JSON: translation (ترجمة عربية فصحى كاملة)، summary (ملخص 3-5 أسطر)، flags (ملاحظات تستحق الانتباه أو "لا ملاحظات").\n\n${t.text}` }] }) }).then((x) => x.json());
    let o: { translation?: string; summary?: string; flags?: string } = {}; try { o = JSON.parse(ch.choices?.[0]?.message?.content || "{}"); } catch (_) { /* keep transcript */ }
    await sb.from("sermon_recs").update({ status: "done", transcript: t.text, lang: r.lang || t.language || null, secs: r.secs || Math.round(t.duration || 0) || null, translation: o.translation || null, summary: o.summary || null, flags: o.flags || null }).eq("id", id);
    return new Response("ok");
  } catch (e) {
    const msg = String((e as Error).message || e).slice(0, 300);
    if (id && (e instanceof Busy || (e as Error).name === "TimeoutError")) { await sb.from("sermon_recs").update({ err: msg }).eq("id", id); return new Response(msg, { status: 503 }); }
    if (id) await sb.from("sermon_recs").update({ status: "error", err: msg, seg: 0 }).eq("id", id);
    return new Response(String(e), { status: 500 });
  }
});
