/* ================= v264: فحص المرفقات قبل الرفع، قاعدة عامة في كل مسارات الرفع (قرار المالك: docx وxlsx مسموحان في مخزن requests) =================
   منطق الفحص كله في upload-check.js (مشترك مع البوابة). هنا ثلاث طبقات عامة لا إصلاح لكل شاشة:
   1) أي خانة اختيار ملف في النظام (input[type=file]): تُفحص ملفاتها قبل أن يصل الحدث لأي معالج، فيُستبعد المرفوض برسالة عربية ويمر السليم.
   2) صندوق المرفقات (السحب واللصق والاختيار) intakeAdd: الفحص نفسه قبل الإضافة.
   3) المصب: sb.storage.from(...).upload يرفض أي ملف لا يطابق قائمة السماح أو لا يطابق محتواه امتداده ونوعه، مهما كان مصدره.
   عند تعذّر تحميل الفاحص لا يُرفع شيء (الأصل المنع). */
const UP264 = { p:null, pass:typeof WeakSet !== "undefined" ? new WeakSet() : null };
function upReady(){
  if (typeof UPCHK !== "undefined") return Promise.resolve(true);
  UP264.p = UP264.p || loadScript("upload-check.js?v=1").then(() => typeof UPCHK !== "undefined", e => { logErr("upload-check", e); return false; });
  return UP264.p.then(ok => { if (!ok) UP264.p = null; return ok; });
}
const UP_OFF = "تعذّر تحميل فاحص المرفقات، فلم يُقبل الملف. تحقق من الاتصال ثم أعد المحاولة";
/* يعيد الملفات السليمة ويعرض سبب رفض غيرها */
async function upFilter(files, strict){
  const L = Array.from(files || []); if (!L.length) return L;
  if (!(await upReady())) { toast(UP_OFF); return []; }
  const r = await UPCHK.checkAll(L, { strict:!!strict });
  if (r.bad.length) toast(r.bad[0].msg + (r.bad.length > 1 ? ` (وعدد المرفوضات الأخرى: ${r.bad.length - 1})` : ""));
  return r.ok;
}
/* (1) خانات اختيار الملف: الحدث يُحجز في طور الالتقاط، تُفحص الملفات، ثم يُعاد إطلاقه بالسليم فقط */
if (typeof window !== "undefined" && UP264.pass) window.addEventListener("change", ev => {
  const el = ev.target; if (!el || el.tagName !== "INPUT" || el.type !== "file" || !el.files || !el.files.length) return;
  if (UP264.pass.has(ev)) return;
  ev.stopImmediatePropagation();
  const all = Array.from(el.files);
  upFilter(all, false).then(ok => {
    if (!ok.length) { el.value = ""; return; }
    if (ok.length !== all.length) { try { const dt = new DataTransfer(); ok.forEach(f => dt.items.add(f)); el.files = dt.files; } catch (e) { logErr("upload-check", e); el.value = ""; return; } }
    const again = new Event("change", { bubbles:true }); UP264.pass.add(again); el.dispatchEvent(again);
  });
}, true);
/* (2) صندوق المرفقات: السحب واللصق لا يمران بخانة اختيار */
if (typeof intakeAdd === "function") { const _intakeAdd264 = intakeAdd;
  intakeAdd = function(list){ if (!list || !list.length) return _intakeAdd264(list); upFilter(list, false).then(ok => { if (ok.length) _intakeAdd264(ok); }); }; }
/* (3) المصب: الرفع إلى المخزن */
(function(){
  if (typeof sb === "undefined" || !sb.storage || sb.storage.__up264) return; sb.storage.__up264 = true;
  const _from = sb.storage.from.bind(sb.storage);
  sb.storage.from = function(bucket){ const api = _from(bucket); if (!api || typeof api.upload !== "function") return api;
    const up = api.upload.bind(api);
    api.upload = async function(path, body, opt){
      if (typeof Blob !== "undefined" && body instanceof Blob) {
        if (!(await upReady())) { toast(UP_OFF); return { data:null, error:{ message:UP_OFF, code:"UPCHK" } }; }
        const r = await UPCHK.check(body, { name:String(path || ""), type:(opt && opt.contentType) || body.type || "", strict:true });
        if (!r.ok) { const shown = r.msg.replace(/«[^»]*»/, m => body.name ? `«${String(body.name).slice(-60)}»` : m); if (r.code !== "type") toast(shown);   /* نوع خارج قائمة السماح (نص، csv): كان المخزن يرفضه بصمت والنص يُقرأ على الجهاز، فلا رسالة مزعجة */
          return { data:null, error:{ message:shown, code:"UPCHK" } }; } }
      return up(path, body, opt); };
    return api; };
})();
if (typeof window !== "undefined" && typeof loadScript === "function") upReady();
