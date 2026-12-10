/* ================= v252: المراجعة الوظيفية الشاملة (tools/e2e/functional.e2e.js) =================
   1) التصدير إلى Excel يستلم تاريخًا حقيقيًا لا نص العرض: أي خلية نصها dd/mm/yyyy (أو ISO yyyy-mm-dd) في json_to_sheet/aoa_to_sheet/sheet_add_json
      تتحول إلى تاريخ Excel بصيغة عرض dd/mm/yyyy، فيرتّبها Excel ويصفّيها بقيمتها. يُطبَّق مرة واحدة على أي مكتبة XLSX تُحمَّل
      (الكاملة في add22 والمنسّقة في add55) عبر loadScript، وعلى المكتبة إن كانت محمّلة مسبقًا.
   2) الساعة المركزية بتوقيت الكويت kwNow/kwToday/kwIso معرّفة في src/base (قبل TODAY)؛ هنا فقط كشفها للاختبار. */
const XD252 = (() => {
  const DM = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/, ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
  /* نص تاريخ خالص ← Date محلي (منتصف الليل) أو null */
  function toDate(v){ if (typeof v !== "string") return null; const s = v.trim(); let m = DM.exec(s), y, mo, d;
    if (m) { y = +m[3]; mo = +m[2]; d = +m[1]; } else if ((m = ISO.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; } else return null;
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null; const x = new Date(y, mo - 1, d); return x.getMonth() === mo - 1 ? x : null; }
  const cell = v => toDate(v) || v;
  const rowsJ = rows => Array.isArray(rows) ? rows.map(r => { if (!r || typeof r !== "object" || Array.isArray(r)) return r; const o = {}; for (const k in r) o[k] = cell(r[k]); return o; }) : rows;
  const rowsA = rows => Array.isArray(rows) ? rows.map(r => Array.isArray(r) ? r.map(cell) : r) : rows;
  const opt = o => Object.assign({ dateNF: "dd/mm/yyyy", cellDates: true }, o || {});
  function patch(X){ const U = X && X.utils; if (!U || U.__kwd252) return X;
    const j = U.json_to_sheet, a = U.aoa_to_sheet, sj = U.sheet_add_json;
    if (j) U.json_to_sheet = (rows, o) => j.call(U, rowsJ(rows), opt(o));
    if (a) U.aoa_to_sheet = (rows, o) => a.call(U, rowsA(rows), opt(o));
    if (sj) U.sheet_add_json = (ws, rows, o) => sj.call(U, ws, rowsJ(rows), opt(o));
    U.__kwd252 = true; return X; }
  return { toDate, rowsJ, rowsA, patch };
})();
if (typeof module !== "undefined") module.exports = XD252;
if (typeof window !== "undefined" && typeof loadScript === "function") {
  const _ls252 = loadScript;
  loadScript = function(src){ return _ls252.apply(this, arguments).then(r => { if (window.XLSX) XD252.patch(window.XLSX); lfFix252(); return r; }); };
  if (window.XLSX) XD252.patch(window.XLSX);
  /* المكتبة قد تُستبدل (المنسّقة بعد الكاملة): يُعاد الربط قبل أي تصدير بنقرة */
  document.addEventListener("click", () => { if (window.XLSX) XD252.patch(window.XLSX); }, true);
}

/* 3) مركز المعاملات: عند خطأ الخادم أو جلب ناقص كان txEnsure يعيد الجلب عند كل رسم (TX.at لا يتحدث مع الخطأ) فيدخل في حلقة
      جلب ورسم لا تنتهي تُجمِّد الصفحة وتُثقل الخادم. الآن: بعد الخطأ تُعرض الرسالة، ولا إعادة تلقائية قبل دقيقة (أو بزر التحديث). */
if (typeof txEnsure === "function" && typeof txLoad === "function" && typeof TX !== "undefined") {
  const _txLoad252 = txLoad, _txEnsure252 = txEnsure;
  txLoad = async function(){ const r = await _txLoad252.apply(this, arguments); TX.errAt = TX.err ? Date.now() : 0; return r; };
  txEnsure = function(){ if (TX.err && Date.now() - (TX.errAt || 0) < 6e4) return; return _txEnsure252.apply(this, arguments); };
}

/* 4) «الجمعة القادمة» (add44) بيوم الكويت لا بساعة الجهاز: يُعاد تعريفها هنا دون مسّ add44 */
if (typeof nextFri === "function" && typeof kwNow === "function") nextFri = function(){ const d = kwNow(); d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7)); return isoOf(d); };

/* 4) خريطة الأنشطة (Leaflet): مؤقت نهاية حركة التكبير يعمل بعد إزالة الخريطة (علّة معروفة في Leaflet 1.9) فيرمي _leaflet_pos؛
      يُتجاهل إن كانت الخريطة أُزيلت. وتُزال الخريطة قبل أي رسم جديد والحاوية ما زالت في الصفحة. */
function lfFix252(){ const M = typeof window !== "undefined" && window.L && window.L.Map && window.L.Map.prototype; if (!M || M.__fix252) return; M.__fix252 = true;
  for (const k of ["_onZoomTransitionEnd", "_catchTransitionEnd"]) { const o = M[k]; if (typeof o === "function") M[k] = function(){ if (!this._mapPane || !this._loaded && k === "_onZoomTransitionEnd" && !this._container) return; return o.apply(this, arguments); }; }
  /* أي حساب موضع بعد إزالة الخريطة (مؤقتات الحركة تحت الحمل) يعيد نقطة الأصل بدل رمي _leaflet_pos */
  const gp = M._getMapPanePos; if (typeof gp === "function") M._getMapPanePos = function(){ return this._mapPane ? gp.apply(this, arguments) : new window.L.Point(0, 0); }; }
lfFix252();
if (typeof lmapDraw === "function") { const _lmapDraw252 = lmapDraw; lmapDraw = function(){ lfFix252(); return _lmapDraw252.apply(this, arguments); }; }
/* (تابع 4) إعادة رسم الشاشة كانت تستبدل حاوية الخريطة قبل إزالتها، فيُكمل Leaflet حركة التكبير على عنصر محذوف
      (خطأ _leaflet_pos). تُزال الخريطة قبل أي رسم جديد والحاوية ما زالت في الصفحة (add44 يعيد إنشاءها بعد الرسم). */
if (typeof render === "function" && typeof LMAP !== "undefined") {
  const _render252 = render;
  render = function(){ if (LMAP) { try { LMAP.stop?.(); LMAP.remove(); } catch (e) { console.warn("lmap252", e); } LMAP = null; } return _render252.apply(this, arguments); };
}
