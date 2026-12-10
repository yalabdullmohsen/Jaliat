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
