/* ================= v249 (مراجعة مستقلة 10/12/2026: M5 وL4) =================
   1) rpcList: جلب دوال القوائم (setof) كاملًا رغم حد max_rows (1000) في الخادم، بعدّ exact وترقيم range.
      الحالة الشائعة (أقل من 1000 صف) نداء واحد بترتيب الدالة نفسه كما كان؛ وإن امتلأت الصفحة يُعاد الجلب بترتيب ثابت (key) صفحةً صفحة.
      إن لم يكتمل الجلب (الصفوف أقل من العدّ) تُعاد { error:{ incomplete:true } } فيرفض المستدعي العرض بدل قائمة ناقصة بصمت (كما في rhGuard).
   2) maskPII: إخفاء مركزي واحد للرقم المدني (12 رقمًا، ولو بفواصل أو شرطات أو مسافات، وبالأرقام العربية والهندية)
      وللآيبان (ولو بمسافات أو شرطات)؛ يُستخدم في البحث والتقارير (sxMask) والمساعد المحلي والملف الشامل ومركز المعاملات. */

/*PII-PURE*/
const PII_D = "[0-9٠-٩۰-۹]";
const PII_SEP = "(?:\\s?[-‐-―.,_/،٫٬]?\\s?)";
/* v342: بلا lookbehind (يكسر iOS أقدم من 16.4): سلسلة الأرقام المتصلة كاملة، وتُخفى إن كانت 12 رقمًا بالضبط */
const PII_CID = new RegExp(`${PII_D}(?:${PII_SEP}${PII_D})*`, "g");
const PII_IBAN = new RegExp(`(^|[^A-Za-z0-9٠-٩۰-۹])[A-Za-z]{2}(?:${PII_SEP}${PII_D}){2}(?:${PII_SEP}[A-Za-z0-9٠-٩۰-۹]){11,30}`, "g");
const piiLat = s => String(s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x0660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x06F0);
function maskPII(v){
  if (v == null) return v; let s = String(v);
  s = s.replace(PII_IBAN, (m0, pre) => { const m = m0.slice(pre.length);
    const cc = m.slice(0, 2).toUpperCase(), max = cc === "KW" ? 30 : 34; let n = 0, cut = m.length;
    for (let i = 0; i < m.length; i++) if (/[A-Za-z0-9٠-٩۰-۹]/.test(m[i]) && ++n === max) { cut = i + 1; break; }
    const head = m.slice(0, cut), rest = m.slice(cut), c = piiLat(head).replace(/[^A-Za-z0-9]/g, "");
    if (c.length < 15) return m0;
    return pre + cc + "•• •••• " + c.slice(-4).toUpperCase() + rest; });
  s = s.replace(PII_CID, m => (m.match(/[0-9٠-٩۰-۹]/g) || []).length === 12 ? "••••••••••••" : m);
  return s;
}
/*PII-END*/

/* ---------- جلب القوائم كاملًا (M5) ---------- */
const RPC_PAGE = 1000;
const RPC_INCOMPLETE = "البيانات لم تكتمل في الجلب؛ لا تُعرض قائمة ناقصة. أعد المحاولة بعد قليل";
async function rpcList(fn, args, key){
  const q0 = () => sb.rpc(fn, args || {}, { count:"exact" });
  const pg = (q, a, b) => q && typeof q.range === "function" ? q.range(a, b) : q;
  const fail = () => ({ data:null, error:{ message:RPC_INCOMPLETE, incomplete:true }, complete:false });
  const first = q0(), ranged = !!first && typeof first.range === "function", r0 = await pg(first, 0, RPC_PAGE - 1);
  if (r0.error) return { data:null, error:r0.error, complete:false };
  const d0 = r0.data, n0 = r0.count;
  if (!Array.isArray(d0) || !ranged) return { data:d0, error:null, complete:true };
  // لا يمكن استنتاج الاكتمال من صغر الصفحة: قد تكون للقاعدة عتبة أقل من 1000.
  if (!Number.isSafeInteger(n0) || n0 < 0 || d0.length > n0 || n0 > 500000) return fail();
  if (d0.length === n0) return { data:d0, error:null, complete:true };
  const keys = [].concat(key || []), out = [], seen = new Set();
  if (!keys.length || !d0.length) return fail();
  const page = Math.min(RPC_PAGE, d0.length);
  for (let from = 0; from < n0; ) {
    let q = q0(); for (const k of keys) { if (typeof q.order !== "function") return fail(); q = q.order(k, { ascending:true }); }
    const r = await pg(q, from, Math.min(n0, from + page) - 1);
    if (r.error) return { data:null, error:r.error, complete:false };
    if (r.count !== n0 || !Array.isArray(r.data) || !r.data.length || from + r.data.length > n0) return fail();
    for (const row of r.data) {
      if (!row || keys.some(k => row[k] == null)) return fail();
      const id = JSON.stringify(keys.map(k => row[k]));
      if (seen.has(id)) return fail();
      seen.add(id); out.push(row);
    }
    from += r.data.length;
  }
  return out.length === n0 ? { data:out, error:null, complete:true } : fail();
}
const rpcErr = (e, msg) => e && e.incomplete ? RPC_INCOMPLETE : msg;

/* ---------- الإخفاء في المساعد المحلي (add234) ---------- */
if (typeof axOutHTML === "function") { const _axOut249 = axOutHTML;
  axOutHTML = function(o){ return _axOut249(o && { ...o, t:maskPII(o.t), body:(o.body || []).map(maskPII), draft:o.draft != null ? maskPII(o.draft) : o.draft }); }; }
/* ---------- الملف الشامل (add232): نصوص الخط الزمني ---------- */
if (typeof p3Line === "function") { const _p3Line249 = p3Line;
  p3Line = function(x){ return _p3Line249(x && { ...x, t:maskPII(x.t), s:x.s ? maskPII(x.s) : x.s }); }; }
/* مركز المعاملات (add221): txTx نفسها تمر بـ maskPII، والجهة والخطوة التالية تُعرضان عبرها (رقم الكتاب لا يُمس) */

/* ---------- غرفة التحكم (M6 جزئي): النسخة الخارجية واختبار الاسترجاع من private.backup_heartbeat عبر control_room() — قراءة فقط ---------- */
function crHbState(hb, now){ const h = crAgeH(hb?.last_ok, now);
  if (!isFinite(h) || h > 72 || hb.restore_ok === false) return "bad";
  if (h > 30 || hb.restore_at == null || (hb.last_fail && new Date(hb.last_fail) > new Date(hb.last_ok))) return "warn"; return "ok"; }
function crHbCard(hb, now){ if (!hb) return "";
  const s = crHbState(hb, now), rs = hb.restore_ok == null ? "لم يُختبر بعد" : hb.restore_ok ? "نجح" : "فشل";
  return `<div class="cr-card cr-hb ${s}"><div class="cr-jh"><b>النسخة الخارجية (خارج الخادم)</b><span class="${CR_CHIP[s]}">${CR_TXT[s]}</span></div>
    <dl class="cr-dl"><dt>آخر نسخة ناجحة</dt><dd>${hb.last_ok ? esc(hcT(hb.last_ok)) : "لا يوجد"}</dd><dt>منذ</dt><dd>${esc(crAge(hb.last_ok, now))}</dd>
    <dt>عدد النسخ</dt><dd>${arCount(crNum(hb.count), "نسخة")} · ${crNum(hb.count_7d)} في 7 أيام</dd>
    <dt>آخر اختبار استرجاع</dt><dd>${hb.restore_at ? esc(hcT(hb.restore_at)) : "لا يوجد"}</dd><dt>نتيجته</dt><dd><span class="${hb.restore_ok == null ? "chip" : hb.restore_ok ? "chip ok" : "chip bad"}">${rs}</span></dd>
    ${hb.last_fail ? `<dt>آخر فشل نسخ</dt><dd>${esc(hcT(hb.last_fail))}</dd>` : ""}</dl></div>`; }
if (typeof crRender === "function") { const _crRender249 = crRender;
  crRender = function(r){ const h = _crRender249(r), card = crHbCard(r && r.heartbeat, Date.now()); if (!card) return h;
    const i = h.indexOf(`<section class="cr-sec"><h4>حجم الجداول`), j = i < 0 ? -1 : h.lastIndexOf("</section>", i);
    return j < 0 ? h + card : h.slice(0, j) + card + h.slice(j); }; }
