/* ================= v332: «تذكيرات المنسقين» أوضح وأهدأ (بلاغ يوسف 14/12/2026: «كل شيء أحمر وغير مرتب ومشتت») =================
   قواعد عامة لكل بطاقات التذكير والتجديد:
   1) مسار التجديد بثلاث خطوات: المنجزة خضراء، والحالية وحدها مميزة بـ«الآن»، والقادمة رمادية هادئة. لا أحمر إلا لموافقة منتهية.
   2) سطر واحد واضح أعلى البطاقة: «الآن: …» بالإجراء التالي.
   3) أزرار المنسق: «إرسال» بارز للمنسق الأول فقط، والنسخ داخل «معاينة الرسالة»، والنواب في سطر أهدأ.
   4) الدخول من طلب أو إشعار تجديد يفتح البطاقة نفسها ويميّزها. */
rnStrip = function(no){ const rq = rnReq(no), ou = rnOut(no), rm = S.renewLog.find(r => r.doc_no === no && (r.kind || "renew") !== "cancelled");
  const done = [!!rm || !!rq, !!rq, ou?.status === "drafted"], cur = done.indexOf(false);
  const T = [["تذكير المنسق", rm ? "أُرسل " + ago(rm.sent_at) : rq ? "لا حاجة، وصل طلبه" : "لم يُرسل بعد"],
    ["طلب المنسق", rq ? "وصل · " + rq.status : "بانتظار طلبه"],
    ["كتاب وثيقة", ou ? (ou.status === "drafted" ? "حُفظت المسودة ✓" : ou.status === "failed" ? "تعذّر الحفظ، أعد المحاولة" : "بانتظار الحفظ") : "لم يُكتب بعد"]];
  return `<ol class="rn2-path">${T.map(([t, s], i) => { const st = done[i] ? "ok" : i === cur ? "cur" : "todo", attr = i === 1 && rq ? ` data-rq="${esc(rq.id)}" role="button" tabindex="0"` : "";
    return `<li class="rn2-s ${st}"${attr}><span class="rn2-n">${done[i] ? "✓" : i + 1}</span><span class="rn2-x"><b>${esc(t)}${i === cur ? ' <em>الآن</em>' : ""}</b><small>${esc(s)}</small></span></li>`; }).join("")}</ol>`; };
const rnNext = no => { const rq = rnReq(no), ou = rnOut(no), rm = S.renewLog.find(r => r.doc_no === no && (r.kind || "renew") !== "cancelled");
  return !rm && !rq ? "أرسل تذكير التجديد للمنسق بالواتساب، ثم اضغط «تم الإرسال»" : !rq ? "انتظر طلب التجديد من المنسق (يصل في «طلبات المنسقين»)" : ou?.status !== "drafted" ? "اكتب كتاب التجديد في وثيقة: اضغط «كتاب التجديد»" : "اكتمل المسار، تابع رد وثيقة"; };
/* v331: بطاقة التجديد (علامة التركيز، «الآن»، نقل النسخ) صارت جزءًا من rtCard في add66 */
/* الدخول من «صندوق البوابة» أو إشعار تجديد: افتح البطاقة نفسها */
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest('[data-pin^="renew|"]'); if (t) { S.rtFocus = t.dataset.pin.split("|")[1]; const d = S.docs.find(x => x.no === S.rtFocus); if (d?.end && d.end < TODAY) S.rtTab = "expired"; else S.rtTab = "soon"; } }, true);
hookOn("afterRender:chain", function(v){ if (v !== "renew" || !S.rtFocus) return; const el = document.querySelector(`[data-rtno="${CSS.escape(S.rtFocus)}"]`); if (!el) return;
  el.scrollIntoView({ block:"center" }); setTimeout(() => { S.rtFocus = ""; el.classList.remove("rt-focus"); }, 6000); }, "add331:focus");
