/* ================= v280: نظام الحالات الموحّد (عرض فقط) =================
   تسع حالات معتمدة + «جارٍ»: عاجل، يحتاج تدخل، قريب، مكتمل، مؤجل، تاريخي، معلّق، منتهٍ، يحتاج مراجعة.
   القيم المخزنة لا تتغير: stKind يحوّل النص الظاهر (بعد arStatus) إلى نوع الحالة، وstBadge يرسم الشريحة،
   وstApply يوسم الشرائح القائمة في أي شاشة أو درج بـ data-st فتأخذ الرمز واللون من add280.css.
   قاعدة عامة في المكوّن المشترك (.chip و.pill): تسري على كل الشاشات الحالية والقادمة بلا تعديل لكل شاشة. */
/*ST-PURE*/
const ST280 = { urgent:"عاجل", action:"يحتاج تدخل", soon:"قريب", done:"مكتمل", deferred:"مؤجل", historic:"تاريخي", pending:"معلّق", ended:"منتهٍ", review:"يحتاج مراجعة", live:"جارٍ" };
/* الترتيب مهم: الأخص أولًا */
const ST280_RX = [
  ["review", /^(يحتاج|تحتاج) (إلى )?مراجعة|^للمراجعة$|^بيانات ناقصة|^ناقص(ة)?$|^غير مكتمل(ة)?$/],
  ["urgent", /^عاجل(ة)?$|^حرج(ة)?$|^متأخر(ة)?( |$)|^تجاوز|^منتهي(ة)? الصلاحية/],
  ["action", /^(يحتاج|تحتاج) تدخل|^بانتظار (الموافقة|ردك|قرارك|الاعتماد|التوقيع|تأكيد)|^ينتظر (ردك|قرارك)|^متبقي|^عالٍ$|^مبدئي$|^لم يُبلَّغ/],
  ["historic", /^تاريخي(ة)?( |$)|^مؤرشف(ة)?$|^قديم(ة)?$/],
  ["deferred", /^مؤجل(ة)?( |$)|^مؤجّل(ة)?$/],
  ["ended", /^منتهٍ$|^منتهي(ة)?$|^المنتهية$|^ملغى$|^ملغي$|^ملغاة$|^مرفوض(ة)?$|^موقوف(ة)?$|^مغلق(ة)?( |$)|^ملغى التصريح$/],
  ["done", /^مكتمل(ة)?$|^منجز(ة)?$|^معتمد(ة)?$|^تمت? |^تم$|^صدر |^سارٍ$|^ساري$|^مؤكد(ة)?$|^مُبلَّغ$|^محلول(ة)?$/],
  ["live", /^جارٍ$|^جاري$|^جارية$|^نشط(ة)?$|^حالي(ة)?$/],
  ["soon", /^قريب(ًا|ة)?$|^ينتهي قريبًا$|^اليوم$|^غدًا$|^مجدول(ة)?$|^قادم(ة)?$|^خلال /],
  ["pending", /^معلّق(ة)?$|^معلق(ة)?$|^قيد |^جديد(ة)?$|^بانتظار|^مسودة$|^لم (يبدأ|تبدأ)/]];
function stKind(v){ const s = String(v == null ? "" : v).replace(/^[\u2713\u2714\u26A0\s]+/, "").replace(/\s+/g, " ").trim(); if (!s || s.length > 34) return "";
  for (const [k, rx] of ST280_RX) if (rx.test(s)) return k; return ""; }
function stBadge(kind, label, o){ const k = ST280[kind] ? kind : stKind(label) || stKind(kind); const t = label != null && label !== "" ? label : ST280[k] || kind;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  return `<span class="st280${o && o.plain ? " st-plain" : ""}"${k ? ` data-st="${k}"` : ""}>${esc(t)}</span>`; }
/*ST-PURE-END*/
const ST280_SEL = ".chip:not([data-st]):not([data-st-no]),.pill:not([data-st]):not([data-st-no])";
function stApply(root){ if (!root || !root.querySelectorAll) return 0; let n = 0;
  root.querySelectorAll(ST280_SEL).forEach(el => {
    if (el.children.length > 1 || el.matches("button,[role=button],[data-st-no]") || el.closest(".ws-chips,.cp-chips,.ai-chips,.pal-rec,.tkr-q,.p-pick,#bk-av")) { el.setAttribute("data-st-no", ""); return; }
    const k = stKind(el.textContent); if (k) { el.setAttribute("data-st", k); n++; } else el.setAttribute("data-st-no", ""); });
  return n; }
(function(){ let q = 0; const run = () => { q = 0; try { stApply(document.getElementById("view")); stApply(document.getElementById("drawer")); } catch (e) { logErr("st280", e); } };
  const kick = () => { if (!q) q = requestAnimationFrame(run); };
  const mo = new MutationObserver(kick);
  const watch = () => { for (const id of ["view", "drawer"]) { const el = document.getElementById(id); if (el && !el._st280) { el._st280 = 1; mo.observe(el, { childList:true, subtree:true }); } } kick(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch); else watch();
})();
