/* ================= v236 (المسار I، الأداء): تحسينات آمنة مقيسة، بلا تغيير في النتائج =================
   القياس: tools/perf/boot.js (5000 نشاط اصطناعي، خادم وهمي بتأخير 60 مللي ثانية لكل طلب). الأرقام في رسالة الـcommit.
   1) derive: الحلقة الأساسية كانت تحسب issues لكل نشاط مقابل S.E القديمة، ثم يعيد add76 حسابها كلها مقابل S.E الجديدة
      (فحص «المحاضر نفسه في مسجد آخر» n×n مرتين). نتيجة المرة الأولى تُستبدل دائمًا، فتُتخطى هنا.
   2) clash: كل طبقات التعارض الحالية (add76 ثم add203) لا تعيد تعارضًا إلا لنشاطين في المسجد نفسه؛ فحص المسجد أولًا
      يختصر ملايين المقارنات. tools/tests/perf-boot.test.js يفشل إن أُضيفت طبقة clash جديدة دون مراجعة هذا الشرط.
   3) actsTable: القوائم الأطول من 400 نشاط لا تُرسم صفوفها المخفية أصلًا خلف «عرض المزيد» (add171)؛ الشكل والسلوك كما هما.
      العدد والتصدير والفلاتر على القائمة كاملة كما كانت.
   4) الحفظ اليومي في OneDrive: لا تُحمَّل مكتبة Microsoft (msal) في الحفظ الصامت إن لم يسجّل الموظف دخول Microsoft
      على هذا الجهاز قط؛ النتيجة كانت «signin» في الحالتين.
   5) ملف المستخدم نفسه كان يُطلب مرتين متتاليتين عند الإقلاع (add81 ثم start)؛ يُعاد استعمال الرد خلال 5 ثوانٍ. */

/* 1) تخطي حساب issues الأول المهدر داخل derive */
let DRV236 = null;
const _derive236 = derive;
derive = function(){ DRV236 = { E:S.E }; try { return _derive236.apply(this, arguments); } finally { DRV236 = null; } };
const _issues236 = issues;
issues = function(e){ if (DRV236 && S.E === DRV236.E) return []; return _issues236.apply(this, arguments); };

/* 2) التعارض يشترط المسجد نفسه */
const _clash236 = clash;
clash = function(a, b){ if (!a || !b || !a.mosque || a.mosque !== b.mosque) return null; return _clash236.apply(this, arguments); };

/* 3) القوائم الطويلة: add171 يعرض أول 30 صفًا ويخفي الباقي بزر «عرض المزيد»، لكن كل الصفوف كانت تُرسم ثم تُخفى.
      هنا تُرسم الصفوف التي قد تظهر فقط (حد add171 الحالي + 500 احتياطًا، و300 على الأقل) بالترتيب نفسه،
      ويُعاد الرسم حين يقترب «عرض المزيد» من آخر صف مرسوم، ويُصحَّح عدد الزر ليشمل غير المرسوم. القوائم حتى 400 كما هي. */
const ACTS_LONG = 400, ACTS_FIRST = 300, ACTS_AHEAD = 500;
let actsCap236 = null;
const c170Lim236 = () => { let m = typeof C170_STEP === "number" ? C170_STEP : 30;
  if (typeof c170More === "object" && c170More) for (const [k, v] of c170More) if (String(k).startsWith(S.view + "#view tbody")) m = Math.max(m, +v || 0);
  return m; };
const _actsTable236 = actsTable;
actsTable = function(list, showComm){
  if (!Array.isArray(list) || list.length <= ACTS_LONG) return _actsTable236.apply(this, arguments);
  const all = typeof sortList === "function" ? sortList(list) : list, n = Math.min(all.length, Math.max(ACTS_FIRST, c170Lim236() + ACTS_AHEAD));
  actsCap236 = { view:S.view, n, total:all.length };
  return _actsTable236.call(this, n < all.length ? all.slice(0, n) : all, showComm);
};
const actsCapped236 = () => actsCap236 && actsCap236.view === S.view && actsCap236.n < actsCap236.total;
function actsMoreFix236(){ if (!actsCapped236()) return;
  document.querySelectorAll("#view .c170-more").forEach(b => { const prev = b.previousElementSibling, tb = prev?.querySelector?.("tbody") || (prev?.tagName === "TABLE" ? prev.tBodies[0] : null);
    if (!tb || !tb.querySelector('tr[data-open^="act:"]')) return;
    const shown = tb.querySelectorAll(':scope>tr:not(.c170-h)').length; b.textContent = `عرض المزيد (${actsCap236.total - shown})`; }); }
/* ARC-02: سجل hooks بدل الغلاف (_afterRender236) */
hookOn("afterRender:chain", function(v){ try { actsMoreFix236(); } catch (e) { logErr("add236:45", e); } }, "add236:ar1");
document.addEventListener("click", ev => { if (!ev.target.closest?.(".c170-more") || !actsCapped236()) return;
  setTimeout(() => { if (actsCapped236() && c170Lim236() + 5 >= actsCap236.n) render(); else actsMoreFix236(); }); }, true);

/* 4) لا msal في الحفظ الصامت بلا أي جلسة Microsoft محفوظة على الجهاز */
function msHasCache236(){
  try { const ids = typeof MS === "object" ? [MS.clientId, MS.tenant].filter(Boolean) : [];
    return Object.keys(localStorage).some(k => /^msal\.|login\.windows\.net|login\.microsoftonline\.com/i.test(k) || ids.some(i => k.includes(i))); }
  catch (_) { return true; } }
if (typeof odxGraph === "function") {
  const _odxGraph236 = odxGraph;
  odxGraph = function(interactive){
    if (!interactive && typeof MS === "object" && !MS.app && !window.msal && !msHasCache236()) return Promise.reject(new Error("signin"));
    return _odxGraph236.apply(this, arguments); };
}

/* 5) طلب ملف المستخدم نفسه مرة واحدة عند الإقلاع */
const PF236 = new Map(), PF_TTL = 5000;
function pfWrap236(q, sig){
  return new Proxy(q, { get(o, k){ const v = o[k]; if (typeof v !== "function") return v;
    if (k === "then") return (ok, no) => {
      const m = sig.length === 3 && sig[0] === 'select:["*"]' && /^eq:\["id",".+"\]$/.test(sig[1]) && sig[2] === "maybeSingle:[]" ? sig[1] : "";
      if (!m) return v.call(o, ok, no);
      const hit = PF236.get(m);
      let p = hit && Date.now() - hit.at < PF_TTL ? hit.p : null;
      if (!p) { p = v.call(o, r => r); PF236.set(m, { at:Date.now(), p }); p.then(r => { if (r?.error) PF236.delete(m); }, () => PF236.delete(m)); }
      return p.then(r => ({ ...r, data:r?.data && typeof r.data === "object" ? { ...r.data } : r?.data })).then(ok, no); };
    return (...a) => { if (/^(insert|update|upsert|delete)$/.test(k)) PF236.clear();
      const r = v.apply(o, a);
      if (r === o || (r && typeof r === "object" && typeof r.then === "function")) return pfWrap236(r, [...sig, k + ":" + JSON.stringify(a)]);
      return r; }; } });
}
if (typeof sb === "object" && sb && typeof sb.from === "function") {
  const _from236 = sb.from.bind(sb);
  sb.from = function(t){ const q = _from236(t); return t === "profiles" ? pfWrap236(q, []) : q; };
}
