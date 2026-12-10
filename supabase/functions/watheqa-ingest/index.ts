// watheqa-ingest — يستقبل كتب وثيقة (من جسر إنجاز أو المزامنة المساعدة) ويحفظها لـ«إنجاز».
// v8..v13: انظر سجل المستودع (الإجراءات، الروابط، الأقسام، المرفقات). v14 (منشورة): الرمزان (watheqa_ingest/_next) بمقارنة ثابتة الزمن.
// v15 (B12-watheqa، 10/12/2026): الجسر صار مسؤولًا عن خطوة واحدة فقط (جلب الخام وإرساله)، وكل ما عداه على الخادم:
//   * كل دفعة تُنسخ أولًا إلى السجل الخام wqx_ingest_raw (بصمة SHA-256، منع التكرار، لا ملفات ولا عيّنات HTML). إن لم تُطبَّق B12 بعد
//     (الدالة غير موجودة) يكمل المسار القديم كما هو بلا انقطاع.
//   * وضع wqx_cfg.mode: «shadow» (الافتراضي) = المسار القديم يكتب كما في v14 والجديد يقارن فقط؛ «primary» = لا كتابة قديمة، ويُشغَّل
//     wqx_process فورًا فيصل الكتاب في ثوانٍ بدل انتظار الدقيقة.
//   * توقيع اختياري للمسار بالرمز: x-ts + x-nonce + x-sig = HMAC-SHA256(الرمز، ts.nonce.sha256(body)) فلا يُرسل الرمز ويُرفض المكرر.
//     settings.wqx_cfg.require_sig = true يرفض x-key بلا توقيع (بعد تحديث المرسل). nonce يُقبل في المسار بجلسة المستخدم أيضًا.
//   * عيّنة المرفق المجهول (att_probe) تُنظَّف من كل نص ظاهر قبل حفظها (بنية الوسوم والأصناف والروابط فقط).
//   * الأخطاء ترد برمز عام ومعرّف قصير بلا نص قاعدة البيانات، ولا يُسجَّل محتوى أي كتاب.
// v16 (B12q، 10/12/2026): primary يعالج بدفعات صغيرة بميزانية وقت (runPrimary) بدل wqx_process(500) مرة واحدة، والبقية لـ pg_cron؛
//   منطق ترويسات الجسر 2.8 وتصنيف خطأ السجل الخام مفصولان في _shared/wq_ingest.ts ومختبران في Node.
// v17 (جسر 3.0، 10/12/2026): رد 409 يحمل وقت الخادم (now) فيعيد الجسر مرة واحدة بطابع مصحَّح ورقم فريد جديد (لا إعادة بلا توقيع)،
//   وsettings.wqx_cfg.require_user_sig = true يرفض مسار الجلسة بلا x-ts/x-nonce (يُفعَّل بعد ترقية كل الأجهزة إلى 3.0).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { verifySig, sha256Hex } from "../_shared/wq_sig.ts";
import { sanitizeProbe } from "../_shared/wq_text.ts";
import { userNonce, userSigOk, replayBody, rawError, runPrimary } from "../_shared/wq_ingest.ts";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, x-key, x-ts, x-nonce, x-sig, authorization, apikey", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const REL = /جالي|البنغال|الارد|الأرد|الاوردو|الأوردو|الفلبين|الهند|كيرل|مهتد|بعوث|علمني|البلاغ|النيبال|سيريلانك|الأفغان|الافغان|الصين|اندونيس|الاندونيس|الباكستان|التاميل|المالايالام|الفارسي|وافد|تحويل خطبة|غير الناطقين|ترجمة خطبة|خطبة الجمعة|حجز قاعة|حلقة|دروس|درس |التعريف بالإسلام|الإسلامي الكويتي|فصول/;
const REL_W = /التعريف بالإسلام|نسائ|نساء|مهتديات|داعيات|جالي/;
const JL_SECS = ["com_m", "daw_w"];
const OK = /لا\s*مانع|لا يوجد تعارض|نفيدكم بالموافقة|تمت الموافقة|نوافق على|الموافقة على/;
const ACT_OK = /لا\s*مانع|لا يوجد (?:أي |اي )?تعارض|تمت الموافق[ةه]|تم الموافق[ةه]|نوافق|موافق مبدئياً?|مع الموافق[ةه]/;
const NO = /عدم الموافقة|نعتذر|يتعذر|نأسف|لا نوافق|لم يتم الموافق[ةه]/;
const TO_CODES: Record<string, string> = { "#28105": "مدير اداره مساجد محافظه حولي" };
const fixTo = (t: string) => Object.entries(TO_CODES).reduce((x, [c, n]) => x.replace(c, n), t);
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (status: number, code: string) => json({ ok: false, error: code, ref: crypto.randomUUID().slice(0, 8) }, status);

// ---------- الرموز: من app_secrets فقط، تُحفظ في الذاكرة 60 ثانية (حذف الرمز القديم يسري خلال دقيقة) ----------
const KEY_MIN = 16, KEY_TTL_MS = 60_000, DB_KEYS = ["watheqa_ingest", "watheqa_ingest_next"];
let keys: string[] = [], keysAt = 0;
async function loadKeys(): Promise<string[]> {
  if (keys.length && Date.now() - keysAt < KEY_TTL_MS) return keys;
  const { data, error } = await sb.from("app_secrets").select("k,v").in("k", DB_KEYS);
  if (error) return keys;
  keys = [...new Set((data || []).map((r: { v: unknown }) => r.v).filter((v): v is string => typeof v === "string" && v.length >= KEY_MIN))]; keysAt = Date.now();
  return keys;
}
async function keyOk(xk: string): Promise<boolean> {
  const ks = await loadKeys(), h = await sha256Hex(xk);
  let ok = false;
  for (const k of ks) { const kh = await sha256Hex(k); let d = 0; for (let i = 0; i < 64; i++) d |= h.charCodeAt(i) ^ kh.charCodeAt(i); ok = d === 0 || ok; }
  return ok && xk.length >= KEY_MIN && ks.length > 0;
}
let cfg: Record<string, unknown> = {}, cfgAt = 0;
async function wqxCfg() {
  if (Date.now() - cfgAt < 30_000) return cfg;
  const { data } = await sb.from("settings").select("value").eq("key", "wqx_cfg").maybeSingle();
  cfg = (data?.value as Record<string, unknown>) || {}; cfgAt = Date.now(); return cfg;
}

type Who = { via: "key" | "user"; user?: string; dept: string; nonce?: string; ts?: Date };
async function caller(req: Request, body: string): Promise<Who | null> {
  const h = { ts: req.headers.get("x-ts"), nonce: req.headers.get("x-nonce"), sig: req.headers.get("x-sig") };
  if (h.sig) { // مسار بالرمز موقّع: لا يُرسل الرمز نفسه
    const v = await verifySig(await loadKeys(), h, body);
    return v.ok ? { via: "key", dept: "com_m", nonce: v.nonce, ts: v.ts } : null;
  }
  const xk = req.headers.get("x-key");
  if (xk) {
    if ((await wqxCfg()).require_sig === true) return null;
    return (await keyOk(xk)) ? { via: "key", dept: "com_m" } : null;
  }
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data: u } = await sb.auth.getUser(jwt);
  if (!u?.user) return null;
  const { data: p } = await sb.from("profiles").select("role,active,dept").eq("id", u.user.id).maybeSingle();
  const dept = JL_SECS.includes(p?.dept) ? p.dept : "com_m";
  if (!(p?.active && ["admin", "editor"].includes(p.role))) return null;
  const n = userNonce(h);
  if (!userSigOk(await wqxCfg(), n)) return null; // v17: مسار الجلسة بلا توقيع مرفوض متى فُعّل require_user_sig
  return { via: "user", user: u.user.id, dept, ...n };
}

// ---------- المسار القديم (v13/v14) كما هو، يعمل في وضع shadow ----------
// deno-lint-ignore no-explicit-any
async function legacy(who: Who, all: any[]) {
  const s = (v: unknown, n = 300) => String(v ?? "").trim().slice(0, n);
  const { data: have } = await sb.from("watheqa_docs").select("id,att_meta").in("id", all.map((d) => String(d.id)));
  const known = new Set((have || []).map((x: { id: string }) => x.id));
  const oldAtt = new Map((have || []).map((x: { id: string; att_meta: unknown }) => [x.id, JSON.stringify(x.att_meta ?? null)]));
  const rel = (t: string) => REL.test(t) || (who.dept !== "com_m" && REL_W.test(t));
  const rows = all.filter((d) => known.has(String(d.id)) || rel([d.subj, d.body, d.to, ...(Array.isArray(d.row) ? d.row : [])].join(" "))).map((d) => {
    const body = s(d.body, 8000), actions = s(d.actions, 4000);
    const links = Array.isArray(d.links) ? [...new Set(d.links.map((x: unknown) => String(x)).filter((x: string) => /^\d{4,}$/.test(x) && x !== String(d.id)))].slice(0, 30) : [];
    let row = Array.isArray(d.row) ? d.row.map((x: unknown) => s(x, 300)) : null;
    if (row && /^\d{4}\/\d{2}\/\d{2}/.test(row[5] || "")) row = null;
    const r: Record<string, unknown> = { id: String(d.id), no: s(d.no, 20), doc_date: s(d.date, 20), to_whom: fixTo(s(d.to)), subj: s(d.subj, 500), body, signer: s(d.signer), synced_at: new Date().toISOString() };
    if (row) { Object.assign(r, { status: row[4] || "", action_state: row[1] || "", created: row[6] || "", last_action: row[7] || "" }); if (!known.has(String(d.id))) r.sender = row[5] || ""; }
    if (body) {
      r.refs = [...new Set((body.match(/\d{4}\s*-\s*\d{4}/g) || []).map((x) => x.replace(/\s+/g, "")).map((x) => { const [a, b] = x.split("-"); return +a < +b && b.startsWith("26") ? `${b}-${a}` : x; }))].slice(0, 20);
      r.approval = OK.test(body) && !NO.test(body);
    }
    if (actions) { r.actions = actions; r.act_ok = ACT_OK.test(actions) && !NO.test(actions); }
    if (links.length) r.links = links;
    if (Array.isArray(d.att)) {
      const att = d.att.filter((a: { path?: unknown }) => a && /^\d+\/[\w.-]{1,120}$/.test(String(a.path || "")) && String(a.path).startsWith(String(d.id) + "/"))
        .slice(0, 10).map((a: { path: string; name?: unknown; type?: unknown; size?: unknown }) => ({ path: a.path, name: s(a.name, 200), type: s(a.type, 80), size: +(a.size as number) || 0 }));
      r.att_meta = att;
      if (oldAtt.get(String(d.id)) !== JSON.stringify(att)) r.att_text = att.length ? null : "";
    }
    if (!known.has(String(d.id))) r.dept = who.dept;
    for (const k of Object.keys(r)) if (r[k] === "" && k !== "id") delete r[k];
    return r;
  });
  const groups = new Map<string, Record<string, unknown>[]>();
  for (const r of rows) { const sig = Object.keys(r).sort().join(","); if (!groups.has(sig)) groups.set(sig, []); groups.get(sig)!.push(r); }
  for (const g of groups.values()) { const { error } = await sb.from("watheqa_docs").upsert(g); if (error) throw error; }
  const { data: linked } = await sb.rpc("wq_link_parents", { p_all: false });
  return { n: rows.length, skipped: all.length - rows.length, linked };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const body = await req.text();
    if (body.length > 40 * 1024 * 1024) return fail(413, "too_large");
    const who = await caller(req, body);
    if (!who) return new Response("forbidden", { status: 403, headers: CORS });
    if (who.via === "key") {
      const { data: flag } = await sb.from("settings").select("value").eq("key", "wq_sync_auto").maybeSingle();
      if (flag?.value?.paused) {
        const { count: open } = await sb.from("watheqa_sync_requests").select("id", { count: "exact", head: true }).in("status", ["pending", "running"]);
        if (!open) return json({ ok: false, paused: true, error: "المزامنة الدورية متوقفة مؤقتًا (settings.wq_sync_auto)" }, 423);
      }
    }
    let parsed: { docs?: unknown };
    try { parsed = JSON.parse(body); } catch { return fail(400, "bad_json"); }
    const docs = parsed?.docs;
    if (!Array.isArray(docs) || docs.length > 500) return fail(400, "bad_batch");
    // deno-lint-ignore no-explicit-any
    const all = (docs as any[]).filter((d) => d && /^\d+$/.test(String(d.id)));

    // 1) السجل الخام (B12). غيابه = B12 لم تُطبَّق بعد؛ رفض الإعادة = 409
    let raw: unknown = null, b12 = true;
    const clean = all.map(({ att_files: _f, att_probe: _p, ...d }) => d);
    const r1 = await sb.rpc("wqx_ingest_raw", { p_docs: clean, p_source: who.via, p_dept: who.dept, p_user: who.user ?? null, p_nonce: who.nonce ?? null, p_ts: who.ts?.toISOString() ?? null });
    if (r1.error) {
      const k = rawError(r1.error);
      if (k === "replay") return json(replayBody(crypto.randomUUID().slice(0, 8)), 409); // v17: بوقت الخادم لتصحيح طابع الجسر
      if (k === "other") console.error("wqx_ingest_raw", r1.error.code); // لا يوقف المسار القديم
      b12 = false;
    } else raw = r1.data;
    const mode = b12 ? String((await wqxCfg()).mode || "shadow") : "legacy";

    // 2) المسار القديم (shadow/legacy) أو معالجة فورية بالطابور (primary)
    let out: Record<string, unknown>;
    if (mode === "primary") {
      // دفعات صغيرة بميزانية وقت؛ ما يتبقى (more) يعالجه pg_cron خلال دقيقة
      const run = await runPrimary(async (l) => await sb.rpc("wqx_process", { p_limit: l }));
      if (run.error) console.error("wqx_process", run.error);
      out = { n: all.length, run };
    } else out = await legacy(who, all);

    // 3) عيّنة مرفق لم يتعرف عليه الجسر: بنية بلا نصوص (ض14)
    // deno-lint-ignore no-explicit-any
    const withProbe = (docs as any[]).filter((d) => d && typeof d.att_probe === "string" && d.att_probe);
    if (withProbe.length) await sb.from("settings").upsert({ key: "wq_att_probe", value: { id: String(withProbe[0].id), at: new Date().toISOString(), n: withProbe.length, html: sanitizeProbe(String(withProbe[0].att_probe)) } });

    const { count } = await sb.from("watheqa_docs").select("id", { count: "exact", head: true });
    // تحديث watheqa_sync يغلق طلبات «مزامنة الآن» المفتوحة (المشغل watheqa_sync_settings_close)
    await sb.from("settings").upsert({ key: "watheqa_sync", value: { last: new Date().toISOString(), count, via: who.via, signed: !!who.nonce } });
    return json({ ok: true, mode, raw, ...out });
  } catch (e) {
    console.error("watheqa-ingest", (e as { code?: string })?.code || "error"); // بلا محتوى
    return fail(500, "server_error");
  }
});
