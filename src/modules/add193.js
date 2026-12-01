/* ================= v193 (JL-PV-SREC): تسجيلات الخطب والدروس داخل صفحة «بوابة إنجاز» للموظف (طلب يوسف 1/12/2026)
   تبويب «التسجيلات» في البوابة يعرض صفحة «تسجيلات الخطب» نفسها (vSermRec) بكل أدواتها: التشغيل والترجمة والمراجعة والفرز،
   فلا يحتاج الموظف الانتقال لصفحة أخرى. الصفحة الأصلية تبقى كما هي. ================= */
const _vPortal193 = vPortal;
const pv193Re = /(<button type="button" class="[^"]*" data-pvt="reps">[^<]*<span class="num">[\s\S]*?<\/button>)/;
const pv193Btn = on => { const n = (S.srecs || []).length, nw = (S.srecs || []).filter(r => !r.reviewed_at).length;
  return `<button type="button" class="${on ? "on" : ""}" data-pvt="srec">التسجيلات <span class="num">${nw ? nw + " جديد" : n}</span></button>`; };
vPortal = function(){
  if (S.f.pvt !== "srec") { const h = _vPortal193(); return pv193Re.test(h) ? h.replace(pv193Re, "$1" + pv193Btn(false)) : h.replace('<div class="seg">', '<div class="seg">' + pv193Btn(false)); }
  S.f.pvt = "__srec"; let h; try { h = _vPortal193(); } finally { S.f.pvt = "srec"; }
  h = pv193Re.test(h) ? h.replace(pv193Re, "$1" + pv193Btn(true)) : h.replace('<div class="seg">', '<div class="seg">' + pv193Btn(true));
  let body = ""; try { body = vSermRec(); } catch (e) { console.warn("pv srec", e); body = `<div class="check warn"><b>تعذّر عرض التسجيلات هنا</b><span>افتحها من صفحة «تسجيلات الخطب».</span></div>`; }
  return h + `<div class="pv-srec">${body}</div>`; };
