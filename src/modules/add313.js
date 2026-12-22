/* ================= v313 (B17 البند 4، 10/12/2026): درجة ثقة ربط الردود والموافقات بكتابنا الأصلي =================
   المصدر القائم: watheqa_docs.parent وparent_by (wq_link_parents، أو wqx_thread وwqx_ref من مزامنة وثيقة: ربط بمعرّف) وrefs وkind. الدرجة تُحسب في الواجهة من هذه الحقول فقط:
     عالية: تسلسل وثيقة نفسه (thread) أو رقم مرجعي مطابق فعلًا في نص الرد (رقم كتابنا ضمن refs) أو قرار موظف (human).
     منخفضة: تشابه النص فقط (match)، أو parent_by = ref دون أن يوجد الرقم فعلًا في refs.
   ما دون الحد (WQL_MIN) = «بحاجة لمراجعة»: لا يُستعمل الربط في تسجيل موافقة أو تصاريح أو أنشطة أو حالة «تمت الموافقة» (wqParent/wqKids في add62)،
   ولا اعتماد تلقائي. تأكيد الموظف هنا يسري في جلسته فقط حتى تُضاف دالة حفظه في قاعدة البيانات (دفعة لاحقة). */
/*WQL-PURE*/
const WQL_MIN = 0.8;
const wqlKey = n => String(n || "").replace(/\s+/g, "").split("-").sort().join("-");
/* { level: high|low, score, how, label, review } أو null بلا ربط */
function wqLinkConf(w, p, ok){ if (!w || !p || !w.parent || String(w.parent) !== String(p.id)) return null;
  const by = String(w.parent_by || ""), refHit = !!p.no && (Array.isArray(w.refs) ? w.refs : []).some(r => wqlKey(r) === wqlKey(p.no));
  let r;
  if (by === "human") r = { score:1, how:"human", label:"قرار موظف" };
  else if (by === "thread" || by === "wqx_thread") r = { score:0.95, how:"thread", label:"تسلسل وثيقة" };
  else if (refHit || by === "wqx_ref") r = { score:0.9, how:"ref", label:"رقم مرجعي مطابق" };
  else if (ok) r = { score:0.85, how:"session", label:"أكّده موظف (هذه الجلسة)" };
  else r = { score:by === "ref" ? 0.6 : 0.5, how:by || "match", label:by === "ref" ? "الرقم المرجعي غير موجود في نص الرد" : "تشابه النص فقط" };
  return { ...r, level:r.score >= WQL_MIN ? "high" : "low", review:r.score < WQL_MIN }; }
/*WQL-PURE-END*/
if (typeof module !== "undefined") module.exports = { wqLinkConf, WQL_MIN };
/* الربط صالح للبناء عليه فقط إن كانت درجته عالية (أو أكّده موظف في جلسته). تستعملها wqParent/wqKids في add62 */
function wqLinkOk(w, p){ const c = wqLinkConf(w, p, typeof S !== "undefined" && !!S.wqLinkOk && S.wqLinkOk.has(String(w?.id))); return !!c && !c.review; }
function wqLinkChip(c){ return !c ? "" : c.review ? ` <span class="chip warn" title="${esc(c.label)}">بحاجة لمراجعة</span>` : ` <span class="chip ok" title="${esc(c.label)}">ربط موثوق</span>`; }

if (typeof window !== "undefined") {
  S.wqLinkOk = S.wqLinkOk || new Set();
  /* نافذة الكتاب ونافذة تسجيل الموافقة: ربط منخفض الثقة يُعرض للمراجعة ولا يُبنى عليه */
  const lowBox = w => { const p = wqParentAny(w), c = p && wqLinkConf(w, p, S.wqLinkOk.has(String(w.id))); if (!c || !c.review) return "";
    return `<div class="wql-low" role="note"><b>${ei("warn")}ربط مقترح بكتابنا <bdi dir="ltr" class="num">${esc(p.no || "")}</bdi>: بحاجة لمراجعة</b>
      <span class="s">سبب الاقتراح: ${esc(c.label)}. لم تُؤخذ منه الأوقات والمساجد ولا تُعدّ الموافقة عليه حتى تتأكد أن هذا الرد على ذلك الكتاب.</span>
      ${S.canWrite ? `<span class="wql"><button type="button" class="btn btn-ghost" data-wq="${esc(p.id)}">فتح الكتاب المقترح</button><button type="button" class="btn" data-wqlok="${esc(w.id)}">نعم، هذا الرد عليه</button></span>` : ""}</div>`; };
  const _wqForm313 = wqForm;
  wqForm = function(id){ const r = _wqForm313.apply(this, arguments); const w = wqById(id), h = w && lowBox(w), b = $(".drawer-b");
    if (h && b && !b.querySelector(".wql-low")) b.insertAdjacentHTML("afterbegin", h); return r; };
  const _wqApprove313 = wqApprove;
  wqApprove = function(id){ const r = _wqApprove313.apply(this, arguments); const w = wqById(id), h = w && lowBox(w), b = $(".drawer-b");
    if (h && b && !b.querySelector(".wql-low")) b.insertAdjacentHTML("afterbegin", h); return r; };
  document.addEventListener("click", ev => { const b = ev.target.closest("[data-wqlok]"); if (!b || !S.canWrite) return; ev.preventDefault();
    const id = b.dataset.wqlok, w = wqById(id); b.disabled = true;
    const done = msg => { toast(msg); if (S.form?.kind === "wqap") wqApprove(id); else wqForm(id); };
    /* B18: الحفظ في القاعدة بقرار موظف (wq_link_confirm)؛ إن لم تتوفر الدالة يبقى التأكيد لهذه الجلسة */
    sb.rpc("wq_link_confirm", { p_child:String(id), p_parent:String(w?.parent || "") }).then(({ data, error }) => {
      if (!error && (data === "confirmed" || data === "unchanged")) { if (w) w.parent_by = "human"; done("حُفظ تأكيد الربط؛ راجع الأنشطة قبل الاعتماد"); }
      else if (!error && data === "thread_locked") done("الربط ثابت من تسلسل وثيقة نفسه");
      else { S.wqLinkOk.add(String(id)); done("أُكّد الربط لهذه الجلسة؛ راجع الأنشطة قبل الاعتماد"); }
    }, () => { S.wqLinkOk.add(String(id)); done("أُكّد الربط لهذه الجلسة؛ راجع الأنشطة قبل الاعتماد"); }); });
}
