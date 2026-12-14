/* ================= v333: «تم عمل اللازم» (طلب يوسف 14/12/2026) =================
   مسار الطلب كما يراه المنسق: وصل القسم ← «جارٍ اتخاذ اللازم، بانتظار الموافقة» ← «تمت الموافقة» مع التصريح.
   - طلبات تحتاج موافقة (نشاط جديد، تجديد، نشاط غير مسجل، استبدال خطيب): زر «✓ تم عمل اللازم» يجعل الحالة «بانتظار الموافقة»،
     فيصل المنسق إشعار «جارٍ اتخاذ اللازم». وبعد صدور الموافقة: «اعتماد وإضافة الأنشطة للنظام» يجعلها «معتمد»، فيصله «تمت الموافقة» مع التصريح.
   - طلبات لا تحتاج موافقة (تعديل، إيقاف، تحديث بيانات، استفسار): زر «✓ تم عمل اللازم وإغلاق الطلب» يعتمدها مباشرة. */
const RQ_NEEDS_OK = new Set(["جديد", "تجديد", "نشاط غير مسجل", "استبدال خطيب"]);
const _reqForm332 = reqForm;
reqForm = async function(id){ await _reqForm332(id); const r = S.reqs.find(x => x.id === id); if (!r || S.form?.id !== id || !S.canWrite) return;
  const k = r.data?.kind || "جديد"; if (k === "حجز قاعة" || ["معتمد", "مرفوض", "مكتمل", "ملغى"].includes(r.status)) return;
  const wait = r.status === "بانتظار الموافقة", needs = RQ_NEEDS_OK.has(k);
  const html = wait ? `<div class="check rq-done"><b>تم عمل اللازم، بانتظار الموافقة</b><span>المنسق يرى: «جارٍ اتخاذ اللازم». عند صدور الموافقة اكتب رقمها في «رقم الوثيقة» ثم اضغط «اعتماد وإضافة الأنشطة للنظام»، فيصله «تمت الموافقة» مع التصريح.</span></div>`
    : `<div class="check rq-done"><b>بعد إنجاز ما يلزم للطلب</b><span>${needs ? "اضغط «تم عمل اللازم» فيصل المنسق: «جارٍ اتخاذ اللازم، بانتظار الموافقة»." : "اضغط الزر فيصل المنسق أن طلبه تم، ويُغلق الطلب."}</span>
      <span class="br-acts"><button type="button" class="btn btn-primary" data-rqdone="${needs ? "wait" : "close"}">✓ ${needs ? "تم عمل اللازم" : "تم عمل اللازم وإغلاق الطلب"}</button></span></div>`;
  const b = $(".drawer-b"), at = b?.querySelector(".rqd"); if (!b) return; if (at) at.insertAdjacentHTML("afterend", html); else b.insertAdjacentHTML("afterbegin", html);
  if (wait) document.querySelector("[data-rqapprove]")?.classList.add("nt-pulse"); };
async function rqDone(mode){ const r = S.reqs.find(x => x.id === S.form?.id); if (!r) return; const saved = await rqSave(true); if (!saved) return;
  const now = new Date().toISOString(), data = { ...saved.data, done:{ at:now, by:S.me.id }, ack:saved.data?.ack || { at:now, by:S.me.id, via:"done" } };
  if (!String(data.reply || "").trim()) data.reply = mode === "wait" ? "تم اتخاذ اللازم ورُفع طلبكم للموافقة، وسيصلكم إشعار عند صدورها." : "تم عمل اللازم لطلبكم، وجزاكم الله خيرًا.";
  const status = mode === "wait" ? "بانتظار الموافقة" : "معتمد";
  const { error } = await sb.from("requests").update({ data, status, updated_at:now }).eq("id", saved.id); if (error) return writeFail(error);
  Object.assign(saved, { data, status }); toast(mode === "wait" ? "✓ وصل المنسق: جارٍ اتخاذ اللازم" : "✓ أُغلق الطلب وأُبلغ المنسق"); reqForm(saved.id); render(); }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rqdone]"); if (!t) return; t.disabled = true; rqDone(t.dataset.rqdone); });
/* (14/12/2026) عمود «الحضور المتوقع» في مسودة كتاب وثيقة متى كتبه المنسق في طلبه */
const _letterHTML332 = letterHTML;
letterHTML = function(L, gov, acts){ let h = _letterHTML332(L, gov, acts); if (!(acts || []).some(a => a.people)) return h;
  const th = (/<th style="([^"]*)">/.exec(h) || [])[1] || "", td = (/<td style="([^"]*)">/.exec(h) || [])[1] || "";
  h = h.replace(/(<th style="[^"]*">النوع<\/th>)/, `$1<th style="${th}">الحضور المتوقع</th>`);
  let i = 0; h = h.replace(/<\/tr>/g, (m, off) => { if (h.lastIndexOf("<thead>", off) > h.lastIndexOf("</thead>", off)) return m; const a = acts[i++]; return `<td style="${td}">${esc(a?.people || "")}</td>` + m; });
  return h; };
