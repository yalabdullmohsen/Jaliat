// منطق watheqa-ingest المفصول (v16، B12q؛ v17: userSigOk وreplayBody لجسر 3.0): دوال نقية تعمل في Deno (Edge) وNode 22 (الاختبارات)، بلا وصول للشبكة أو القرص.
//   userNonce: ترويسات الجسر 2.8 (x-ts + x-nonce مع Bearer) ← الرقم الفريد والطابع لتسجيلهما في wqx_nonce عبر wqx_ingest_raw.
//   rawError:  تصنيف خطأ wqx_ingest_raw: غياب B12 (المسار القديم يكمل) / إعادة مرفوضة (409) / غيره (لا يوقف المسار القديم).
//   runPrimary: معالجة فورية في وضع primary بميزانية وقت: دفعات صغيرة من wqx_process حتى تنفد الميزانية أو الطابور، والبقية لـ pg_cron
//               (كل دقيقة). كان v15 يستدعي wqx_process(500) مرة واحدة، والكتاب بمرفق كبير كان يأخذ ~250 مث، فقد تقترب من مهلة Edge.
export const NONCE_RE = /^[A-Za-z0-9_-]{16,80}$/;

export function userNonce(h: { ts?: string | null; nonce?: string | null }): { nonce?: string; ts?: Date } {
  const n = h.nonce && NONCE_RE.test(h.nonce) && h.ts ? h.nonce : undefined;
  if (!n) return {};
  return { nonce: n, ts: new Date(/^\d+$/.test(h.ts!) ? +h.ts! : Date.parse(h.ts!)) };
}

// v17 (جسر 3.0): settings.wqx_cfg.require_user_sig = true يرفض مسار جلسة المستخدم بلا x-ts/x-nonce صالحين (403)،
// فلا يبقى مسار بلا توقيع بعد ترقية كل الأجهزة إلى الجسر 3.0 (الذي لا يرسل بلا توقيع أبدًا). الافتراضي: مقبول كما في v16.
export function userSigOk(cfg: Record<string, unknown> | null | undefined, n: { nonce?: string }): boolean {
  return !(cfg && cfg.require_user_sig === true) || !!n.nonce;
}
// رد 409 يحمل وقت الخادم (ms) فيصحّح الجسر طابعه مرة واحدة برقم فريد جديد بدل الإرسال بلا توقيع
export function replayBody(ref: string, now = Date.now()) { return { ok: false, error: "replay", ref, now }; }

export type RawErr = "no_b12" | "replay" | "other";
export function rawError(e: { code?: string; message?: string }): RawErr {
  if (e.code === "PGRST202" || e.code === "42883") return "no_b12";
  if (e.code === "22023" && /إعادة|nonce|طابع/.test(e.message || "")) return "replay";
  return "other";
}

export const PRIMARY_BATCH = 20;        // ~20 كتابًا ثقيلًا ≈ 1 ث بعد B12q (كان الكتاب الثقيل ~250 مث قبلها)
export const PRIMARY_BUDGET_MS = 15_000; // بعيدًا عن مهلة Edge (150 ث للطلب)؛ ما يتبقى يعالجه pg_cron
export const PRIMARY_MAX_CALLS = 10;

type Run = { taken?: number; done?: number; retry?: number; dead?: number; stale?: number; skipped?: number; busy?: boolean; ms?: number };
// rpc: يستدعي wqx_process(p_limit). now قابل للحقن للاختبار. لا يرمي: الخطأ يُعاد رمزه فقط وتكمل pg_cron.
export async function runPrimary(
  rpc: (limit: number) => Promise<{ data: Run | null; error: { code?: string } | null }>,
  opt: { batch?: number; budgetMs?: number; maxCalls?: number; now?: () => number } = {},
) {
  const batch = opt.batch ?? PRIMARY_BATCH, budget = opt.budgetMs ?? PRIMARY_BUDGET_MS, maxCalls = opt.maxCalls ?? PRIMARY_MAX_CALLS, now = opt.now ?? Date.now;
  const t0 = now(), sum = { calls: 0, taken: 0, done: 0, retry: 0, dead: 0, stale: 0, skipped: 0, busy: false, more: false, error: null as string | null };
  while (sum.calls < maxCalls) {
    const { data, error } = await rpc(batch);
    sum.calls++;
    if (error) { sum.error = error.code || "error"; break; }
    if (!data || data.busy) { sum.busy = !!data?.busy; break; }       // تشغيل آخر (pg_cron) يعالج الطابور الآن
    for (const k of ["taken", "done", "retry", "dead", "stale", "skipped"] as const) sum[k] += +(data[k] || 0);
    if ((data.taken || 0) < batch) { sum.more = false; break; }         // فرغ الطابور
    sum.more = true;
    // الدفعة التالية فقط إن اتسعت لها الميزانية بتقدير مدة الدفعة السابقة
    const el = now() - t0, last = typeof data.ms === "number" ? data.ms : el / sum.calls;
    if (el + last > budget) break;
  }
  return sum;
}

// ---------- v18 (B17): تحويل كتب الجسر إلى صفوف wq_docs_merge (نقي، بلا مرشّح صلة: الحكم لـ wq_is_jaliyat في القاعدة) ----------
// الحقل الفارغ يُرسل فارغًا والدالة لا تمسح به قيمة سابقة؛ att_meta فقط إن أرسل الجسر قائمة (الجسر 3.0.1 لا يرسلها: المرفقات من الطابور).
export const WQ_OK = /لا\s*مانع|لا يوجد تعارض|نفيدكم بالموافقة|تمت الموافقة|نوافق على|الموافقة على/;
export const WQ_ACT_OK = /لا\s*مانع|لا يوجد (?:أي |اي )?تعارض|تمت الموافق[ةه]|تم الموافق[ةه]|نوافق|موافق مبدئياً?|مع الموافق[ةه]/;
export const WQ_NO = /عدم الموافقة|نعتذر|يتعذر|نأسف|لا نوافق|لم يتم الموافق[ةه]/;
const TO_CODES: Record<string, string> = { "#28105": "مدير اداره مساجد محافظه حولي" };
export const fixTo = (t: string) => Object.entries(TO_CODES).reduce((x, [c, n]) => x.replace(c, n), t);
// deno-lint-ignore no-explicit-any
export function toMergeRows(all: any[]): Record<string, unknown>[] {
  const s = (v: unknown, n = 300) => String(v ?? "").trim().slice(0, n);
  return all.filter((d) => d && /^\d{1,12}$/.test(String(d.id))).map((d) => {
    const body = s(d.body, 8000), actions = s(d.actions, 4000);
    const links = Array.isArray(d.links) ? [...new Set(d.links.map((x: unknown) => String(x)).filter((x: string) => /^\d{4,}$/.test(x) && x !== String(d.id)))].slice(0, 30) : [];
    let row = Array.isArray(d.row) ? d.row.map((x: unknown) => s(x, 300)) : null;
    if (row && /^\d{4}\/\d{2}\/\d{2}/.test(row[5] || "")) row = null;
    const r: Record<string, unknown> = { id: String(d.id), no: s(d.no, 20), doc_date: s(d.date, 20), to_whom: fixTo(s(d.to)), subj: s(d.subj, 500), body, signer: s(d.signer) };
    if (row) Object.assign(r, { status: row[4] || "", action_state: row[1] || "", created: row[6] || "", last_action: row[7] || "", sender: row[5] || "" });
    if (body) {
      r.refs = [...new Set((body.match(/\d{4}\s*-\s*\d{4}/g) || []).map((x) => x.replace(/\s+/g, "")).map((x) => { const [a, b] = x.split("-"); return +a < +b && b.startsWith("26") ? `${b}-${a}` : x; }))].slice(0, 20);
      // v19: لا تُرسل approval؛ المشغّل wq_classify هو المصدر الوحيد لها (إرسالها يجعل الدمج يرى فرقًا وهميًا في كل مزامنة لـ98 كتابًا)
    }
    if (actions) { r.actions = actions; r.act_ok = WQ_ACT_OK.test(actions) && !WQ_NO.test(actions); }
    if (links.length) r.links = links;
    if (Array.isArray(d.att)) {
      r.att_meta = d.att.filter((a: { path?: unknown }) => a && /^\d+\/[\w.-]{1,120}$/.test(String(a.path || "")) && String(a.path).startsWith(String(d.id) + "/"))
        .slice(0, 10).map((a: { path: string; name?: unknown; type?: unknown; size?: unknown }) => ({ path: a.path, name: s(a.name, 200), type: s(a.type, 80), size: +(a.size as number) || 0 }));
    }
    return r;
  });
}
// رقم طلب «مزامنة الآن» من الجسم: عدد صحيح موجب فقط، وإلا null
export const reqIdOf = (v: unknown): number | null => { const n = typeof v === "number" ? v : /^\d{1,12}$/.test(String(v ?? "")) ? +String(v) : NaN; return Number.isSafeInteger(n) && n > 0 ? n : null; };
