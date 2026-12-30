// copilot-api: واجهة قراءة فقط لوكيل «مساعد إنجاز» في Microsoft 365 Copilot (قرار يوسف 12/12/2026).
// مقفلة افتراضيًا (settings.copilot_api.enabled=false) حتى اعتماد الدعم الفني في الوزارة.
// الأمان:
//  - يُقبل فقط رمز Microsoft Entra صادر من مستأجر الوزارة المسجّل، وموقّع ومطابق للجمهور (audience).
//  - المستخدم يُربط صراحة بحساب إنجاز (copilot_identity)؛ لا ربط تلقائي.
//  - كل استعلام يعمل بصلاحيات حساب الموظف نفسه (role authenticated + RLS + القسم)، لا بصلاحية الخادم.
//  - قراءة فقط (لا كتابة سوى سجل التدقيق الذي تكتبه الدوال نفسها): لا اعتماد ولا رفض ولا إلغاء ولا كتابة؛ والدوال نفسها تسجّل في سجل تدقيق المساعد.
//  - تُحذف من الرد أرقام الهواتف والهويات والحسابات البنكية والبريد قبل خروجه.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.10.0";
import postgres from "npm:postgres@3.4.12";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 2, prepare: false, idle_timeout: 20 });

// المسار ← [الدالة، المعاملات المسموحة]
const TOOLS: Record<string, [string, (q: URLSearchParams) => unknown[]]> = {
  "month-stats": ["assistant_month_stats", (q) => [month(q.get("month"))]],
  "late-permits": ["assistant_permits_late", () => []],
  "renewals": ["assistant_renew", (q) => [days(q.get("days"), 14)]],
  "conflicts": ["assistant_conflicts", () => []],
  "communities": ["assistant_comm_dist", () => []],
  "khatib-rank": ["assistant_khatib_rank", (q) => [month(q.get("month"))]],
  "missing-data": ["assistant_missing_data", () => []],
  "pending-head": ["assistant_head_wait", () => []],
  "watheqa-overdue": ["wqx_q_overdue", () => []],
  "watheqa-unanswered": ["wqx_q_unanswered", (q) => [days(q.get("days"), 7)]],
  "watheqa-today": ["wqx_q_today", () => []],
  "watheqa-expiring": ["wqx_q_expiring", (q) => [days(q.get("days"), 14)]],
  "watheqa-incomplete": ["wqx_q_needs_completion", () => []],
};
function month(v: string | null) { if (v == null || v === "") return null; if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) throw bad("month بصيغة YYYY-MM"); return v; }
function days(v: string | null, d: number) { const n = v == null || v === "" ? d : Number(v); if (!Number.isInteger(n) || n < 1 || n > 90) throw bad("days بين 1 و90"); return n; }
function bad(m: string) { return Object.assign(new Error(m), { status: 400 }); }

// إخفاء البيانات الشخصية الحساسة قبل الخروج إلى Copilot
const SENSITIVE_KEY = /(phone|mobile|tel|whats|civil|cid|passport|iban|account|bank|email|mail|هاتف|جوال|مدني|جواز|ايبان|آيبان|حساب)/i;
export function mask(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(mask);
  if (v && typeof v === "object") { const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v)) o[k] = SENSITIVE_KEY.test(k) ? "•••" : mask(x); return o; }
  // الأرقام العربية تُوحَّد أولًا، ثم المدني (12) والهاتف المحلي أو الدولي. أرقام الكتب (2612-7947) والتصاريح (JL-20270101-019) لا تُحجب
  if (typeof v === "string") return v.replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) % 16)).replace(/\bKW\d{2}[A-Z]{4}[0-9A-Z]{22}\b/gi, "•••").replace(/(?<!\d)[1-3]\d{11}(?!\d)/g, "•••").replace(/(?:\+|00)?965[\s-]?[24569]\d{3}[\s-]?\d{4}(?!\d)/g, "•••").replace(/(?<![\dA-Za-z-])(?!\d{4}-2[5-9](?:0[1-9]|1[0-2])(?!\d)|20\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(?!\d))(?:[4569]\d{3}[\s-]?\d{4}|2\d{7})(?![\d-])/g, "•••").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "•••");
  return v;
}

let jwks: { tid: string; set: ReturnType<typeof createRemoteJWKSet> } | null = null;
const H = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: H });

Deno.serve(async (req) => {
  try {
    if (req.method !== "GET") return out(405, { error: "قراءة فقط" });
    const { data: cfg } = await sb.rpc("copilot_cfg");
    if (!cfg?.enabled || !cfg.tenant || !cfg.audience) return out(503, { error: "الربط مع Copilot غير مفعّل بعد" });
    const tok = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!tok) return out(401, { error: "يلزم تسجيل الدخول بحساب الوزارة" });
    if (!jwks || jwks.tid !== cfg.tenant) jwks = { tid: cfg.tenant, set: createRemoteJWKSet(new URL(`https://login.microsoftonline.com/${cfg.tenant}/discovery/v2.0/keys`)) };
    let claims;
    try {
      ({ payload: claims } = await jwtVerify(tok, jwks.set, { audience: cfg.audience, issuer: `https://login.microsoftonline.com/${cfg.tenant}/v2.0`, clockTolerance: 60 }));
    } catch { return out(401, { error: "رمز الدخول غير صالح" }); }
    const upn = String(claims.preferred_username || claims.upn || "").toLowerCase();
    const { data: uid, error: re } = await sb.rpc("copilot_resolve", { p_tid: String(claims.tid || ""), p_upn: upn });
    if (re || !uid) return out(403, { error: "حسابك في الوزارة غير مربوط بحساب في إنجاز" });

    const route = new URL(req.url).pathname.split("/").filter(Boolean).pop() || "";
    const t = TOOLS[route]; if (!t) return out(404, { error: "أداة غير معروفة", tools: Object.keys(TOOLS) });
    const args = t[1](new URL(req.url).searchParams);
    const ph = args.map((_, i) => `$${i + 1}`).join(", ");
    const rows = await sql.begin(async (tx) => {
      await tx`set local role authenticated`;
      await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: uid, role: "authenticated", aud: "authenticated", via: "copilot" })}, true)`;
      return await tx.unsafe(`select public.${t[0]}(${ph}) as r`, args as never[]);
    });
    return out(200, { source: "إنجاز", tool: route, data: mask(rows[0]?.r ?? null) });
  } catch (e) {
    const st = (e as { status?: number }).status;
    return out(st || 500, { error: st ? (e as Error).message : "تعذّر تنفيذ الطلب" });
  }
});
