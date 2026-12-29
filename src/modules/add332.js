/* ================= v333: «تم عمل اللازم» (طلب يوسف 14/12/2026) =================
   مسار الطلب كما يراه المنسق: وصل القسم ← «جارٍ اتخاذ اللازم، بانتظار الموافقة» ← «تمت الموافقة» مع التصريح.
   - طلبات تحتاج موافقة (نشاط جديد، تجديد، نشاط غير مسجل، استبدال خطيب): زر «✓ تم استلام الطلب» يجعل الحالة «بانتظار الموافقة»،
     فيصل المنسق إشعار «جارٍ اتخاذ اللازم». وبعد صدور الموافقة: «اعتماد وإضافة الأنشطة للنظام» يجعلها «معتمد»، فيصله «تم عمل اللازم» مع التصريح.
   - طلبات لا تحتاج موافقة (تعديل، إيقاف، تحديث بيانات، استفسار): زر «✓ تم عمل اللازم وإغلاق الطلب» يغلقها بلا اعتماد رسمي. */
const RQ_NEEDS_OK = new Set(["جديد", "تجديد", "نشاط غير مسجل", "استبدال خطيب", "حجز قاعة"]);
/* صندوق «تم عمل اللازم». لا يظهر مع بطاقة قرار (استبدال، حجز، تجديد، تعديل، إيقاف): القرار فيها ينهي الطلب */
function rqDoneBox(r){ const k = rqKind(r), done = rqDoneTx(r), wait = r.status === "بانتظار الموافقة", needs = RQ_NEEDS_OK.has(k);
  if (!S.canWrite || k === "حجز قاعة" || (k === "استفسار" && r.data?.src === "portal") || !SB353.open(r.status)) return done ? `<div class="check rq-done"><b>${esc(done)}</b></div>` : "";
  return wait ? `<div class="check rq-done"><b>${esc(done ? done + "، بانتظار الموافقة" : "تم استلام الطلب، بانتظار الموافقة")}</b><span>المنسق يرى: «تم عمل اللازم، بانتظار الموافقة». عند وصول رد الجهة في وثيقة يصدر التصريح ويكتمل الطلب ويصله الإشعار، وما يحتاج قرارك يصلك تنبيه به. وإن جاءت الموافقة ورقية فاكتب رقمها في «رقم الموافقة» ثم اضغط «اعتماد وإضافة الأنشطة للنظام».</span></div>`
    : `<div class="check rq-done"><b>${esc(done || "بعد إنجاز ما يلزم للطلب")}</b><span>${needs ? "بعد إرسال كتابه اضغط الزر، فينتقل الطلب إلى «بانتظار الموافقة» ويعرف المنسق. وإن سبقت مزامنة وثيقة انتقل وحده." : "اضغط الزر فيصل المنسق أن طلبه تم، ويُغلق الطلب."}</span>
      <span class="br-acts"><button type="button" class="btn btn-primary" data-rqdone="${needs ? "wait" : "close"}">${needs ? "✓ تم استلام الطلب ورفعه للإدارة" : "✓ تم عمل اللازم وإغلاق الطلب"}</button></span></div>`; }
async function rqDone(btn){ const shut = drawerNow(); const r = S.reqs.find(x => x.id === S.form?.id); if (!r || !S.canWrite || !rq5Open(r)) return;
  const k = r.data?.kind || "جديد", mode = RQ_NEEDS_OK.has(k) ? "wait" : "close";
  if (k === "حجز قاعة" || (k === "استفسار" && r.data?.src === "portal") || r.status === "بانتظار الموافقة") return;
  btn.disabled = true;
  try {
    const saved = await rqSave(true); if (!saved) return;
    const now = new Date().toISOString(), data = { ...saved.data, done:{ at:now, by:S.me.id }, ack:saved.data?.ack || { at:now, by:S.me.id, via:"done" } };
    if (!String(data.reply || "").trim()) data.reply = mode === "wait" ? "تم اتخاذ اللازم ورُفع طلبكم للموافقة، وسيصلكم إشعار عند صدورها." : "تم عمل اللازم لطلبكم، بارك الله فيكم.";
    const status = mode === "wait" ? "بانتظار الموافقة" : "مكتمل";
    let q = sb.from("requests").update({ data, status, updated_at:now }).eq("id", saved.id).eq("status",saved.status);
    if (saved.updated_at) q = q.eq("updated_at",saved.updated_at);
    const { data:result, error } = await q.select("id,data,status,updated_at").maybeSingle();
    if (error) return writeFail(error);
    if (!result) return toast("تغيّر الطلب أو تعذّر إنهاء الإجراء. أعد فتحه.");
    Object.assign(S.reqs.find(x => x.id === result.id) || saved,result);
    if (S.form?.id === saved.id) shut(); render();
    toast(mode === "wait" ? "حُفظ الإجراء في المنجزة؛ والطلب بانتظار الموافقة" : "أُغلق الطلب وانتقل إلى الإجراءات المنجزة");
  } catch(e) { writeFail(e); } finally { btn.disabled = false; }
}
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rqdone]"); if (t && !t.disabled) void rqDone(t); });
/* (14/12/2026) عمود «الحضور المتوقع» في مسودة كتاب وثيقة متى كتبه المنسق في طلبه */

