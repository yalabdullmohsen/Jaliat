/* ================= v331: كل طلب منسق يُفتح بتفاصيله كاملة (بلاغ يوسف 14/12/2026) =================
   1) إن لم يكن الطلب محمّلًا بعد (وصل للتو أو من رابط إشعار) يُجلب من الخادم ثم يُفتح؛ وإن تعذّر يظهر السبب.
   2) بطاقة «تفاصيل الطلب» أعلى الطلب لكل الأنواع: النوع، المرسل وهاتفه، التاريخ، الموضوع، كل الملاحظات، الأنشطة المطلوبة سطرًا سطرًا، بيانات الفريق.
   3) «اعتذار» عن حجز القاعة يحتاج ضغطة تأكيد ثانية، حتى لا يصل المنسقَ اعتذار بضغطة خاطئة. */
const _reqForm330 = reqForm;
reqForm = async function(id){
  if (!S.reqs.some(x => x.id === id)) {
    const { data, error } = await sb.from("requests").select("*").eq("id", id).maybeSingle();
    if (error) return writeFail(error);
    if (!data) return toast("الطلب غير موجود أو ليس ضمن صلاحيات قسمك");
    S.reqs = [data, ...S.reqs.filter(x => x.id !== id)];
  }
  await _reqForm330(id); const r = S.reqs.find(x => x.id === id); if (!r || S.form?.id !== id) return;
  const d = r.data || {}, row = (l, v) => v ? `<div class="rqd-r"><span>${l}</span><b>${v}</b></div>` : "";
  const acts = (d.acts || []).map((a, i) => `<li>${esc([actLine(a), a.area && !mosBy[a.mosque] && `المنطقة: ${a.area}`, a.title && `«${a.title}»`, a.lect && `المحاضر: ${a.lect}`, a.people && `الحضور المتوقع: ${a.people}`, a.lectOk, a.docNo && `رقم موافقة: ${a.docNo}`, a.start && `من ${fmt(a.start)}`, a.end && `إلى ${fmt(a.end)}`, (a.fridays || []).length && `الجُمع: ${a.fridays.map(fmt).join("، ")}`, a.khatib && `الخطيب البديل: ${a.khatib}`].filter(Boolean).join(" · ") || `نشاط ${i + 1}`)}</li>`).join("");
  const team = (d.team || []).map(t => `<li>${esc([t.name, t.role, t.phone].filter(Boolean).join(" · "))}</li>`).join("");
  const html = `<details class="rqd" open><summary><b>تفاصيل الطلب ${esc(rqNo(r))}</b><span class="chip">النوع: ${esc(d.kind || "جديد")}</span><span class="chip ${RQ_C[r.status] || ""}">${esc(r.status || "")}</span></summary>
    <div class="rqd-g">${row("الجالية", esc(d.comm || ""))}${row("المرسل", esc([d.by?.name || d.coord, d.by?.role].filter(Boolean).join("، ")))}${row("الهاتف", d.phone && d.phone !== "-" ? `<bdi dir="ltr">${esc(d.phone)}</bdi>` : "")}
      ${row("تاريخ الطلب", fmt(d.date || r.created_at?.slice(0, 10)))}${row("الموضوع", esc(d.subj || ""))}${row("الجهة المنظمة", esc(d.org || ""))}${row("تجديد الموافقة", esc(d.renew_of || ""))}</div>
    ${d.notes ? `<div class="rqd-n"><span>الملاحظات والتفاصيل</span><p>${esc(d.notes)}</p></div>` : ""}
    ${acts ? `<div class="rqd-n"><span>الأنشطة المطلوبة (${(d.acts || []).length})</span><ol>${acts}</ol></div>` : ""}
    ${team ? `<div class="rqd-n"><span>بيانات الفريق المرسلة</span><ul>${team}</ul></div>` : ""}
    ${(r.files || []).length ? `<div class="s">المرفقات (${r.files.length}) معروضة أسفل الطلب</div>` : ""}</details>`;
  const b = $(".drawer-b"), first = b?.querySelector(".rn2"); if (!b) return;
  if (first) first.insertAdjacentHTML("afterend", html); else b.insertAdjacentHTML("afterbegin", html); };
/* اعتذار الحجز: ضغطة تأكيد */
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-hlno]"); if (!t || t.dataset.sure === "1") return;
  ev.stopImmediatePropagation(); ev.preventDefault(); t.dataset.sure = "1"; t.textContent = "اضغط مرة أخرى لتأكيد الاعتذار"; t.classList.add("btn-danger"); }, true);
/* ===== تنظيم «طلبات المنسقين» (طلب يوسف 14/12/2026): تصفية بالنوع، وعلى كل طلب خطوته التالية، وداخل الطلب الإجراءات الصحيحة بالترتيب ===== */
const RQ_FLOW = {
  "جديد":["تأكيد الاستلام للمنسق", "مراجعة الأنشطة والمساجد", "كتاب وثيقة للموافقة", "اعتماد وإضافة الأنشطة للنظام", "إبلاغ المنسق بالنتيجة"],
  "نشاط غير مسجل":["تأكيد الاستلام للمنسق", "التحقق من الموافقة السابقة أو طلبها", "اعتماد وإضافة الأنشطة للنظام", "إبلاغ المنسق"],
  "تجديد":["تأكيد الاستلام للمنسق", "نسخ كتاب التجديد وإرساله في وثيقة", "بعد الموافقة: تسجيلها واعتماد الطلب", "إبلاغ المنسق"],
  "استبدال خطيب":["تأكيد الاستلام للمنسق", "مراجعة الخطيب البديل وشروطه", "اعتماد الاستبدال", "إبلاغ المنسق"],
  "حجز قاعة":["مراجعة الموعد والقاعة", "تأكيد الحجز أو الاعتذار (يصل المنسق تلقائيًا)"],
  "تعديل":["تأكيد الاستلام للمنسق", "مراجعة التعديل المطلوب", "اعتماد التعديل (يُطبَّق على النشاط ويصل المنسق)"],
  "إيقاف":["تأكيد الاستلام للمنسق", "مراجعة سبب الإيقاف", "اعتماد الإيقاف (يُوقف النشاط ويصل المنسق)"],
  "تحديث بيانات":["مراجعة بيانات الفريق المرسلة", "تحديث «المنسقون»", "الرد على المنسق واعتماد الطلب"],
  "استفسار":["الرد على المنسق في البوابة", "اعتماد الطلب بعد الرد"] };
const rqKind = r => r.data?.kind || "جديد";
function rqStep(r){ const d = r.data || {}, k = rqKind(r), F = RQ_FLOW[k] || RQ_FLOW["جديد"]; if (["معتمد", "مرفوض", "مكتمل", "ملغى"].includes(r.status)) return -1;
  if (k === "حجز قاعة") return 0 + (bkOfReq(r)?.status && bkOfReq(r).status !== "طلب بلا موافقة" ? 1 : 0);
  if (!d.ack) return 0;
  if (d.done) { const j = F.findIndex(x => /^اعتماد|^بعد الموافقة/.test(x)); if (j >= 0) return j; }
  if (k === "جديد") return d.doc ? 3 : r.status === "بانتظار الموافقة" ? 2 : 1;
  if (k === "تجديد") return r.status === "بانتظار الموافقة" || d.doc ? 2 : 1;
  if (["استبدال خطيب", "تعديل", "إيقاف"].includes(k)) return 2;
  if (k === "استفسار") return d.reply ? 1 : 0;
  return d.reply ? F.length - 1 : 1; }
const _vInbox330 = vInbox;
vInbox = function(){ const all = S.reqs, k = S.f.rqk || "", kinds = [...new Set(all.map(rqKind))];
  if (k) S.reqs = all.filter(r => rqKind(r) === k);
  let h; try { h = _vInbox330(); } finally { S.reqs = all; }
  for (const r of all) { const i = rqStep(r), F = RQ_FLOW[rqKind(r)] || RQ_FLOW["جديد"]; if (i < 0 || !F[i]) continue;
    h = h.replace(`data-rq="${r.id}"><div class="rq-h">`, `data-rq="${r.id}"><div class="rq-h"><span class="chip rq-next" title="الخطوة التالية">التالي: ${esc(F[i])}</span>`); }
  const bar = kinds.length > 1 ? `<div class="seg rq-kinds"><button type="button" data-rqk="" class="${k ? "" : "on"}">كل الأنواع</button>${kinds.map(x => `<button type="button" data-rqk="${esc(x)}" class="${k === x ? "on" : ""}">${esc(x)} <span class="num">${all.filter(r => rqKind(r) === x && !["معتمد", "مرفوض"].includes(r.status)).length}</span></button>`).join("")}</div>` : "";
  const j = h.indexOf('<div class="toolbar">'); return j < 0 ? bar + h : h.slice(0, j) + bar + h.slice(j); };
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rqk]"); if (!t) return; S.f.rqk = t.dataset.rqk; render(); });
/* داخل الطلب: الإجراءات الصحيحة بالترتيب، والحالية مميزة */
const _reqForm330b = reqForm;
reqForm = async function(id){ await _reqForm330b(id); const r = S.reqs.find(x => x.id === id); if (!r || S.form?.id !== id) return;
  const F = RQ_FLOW[rqKind(r)] || RQ_FLOW["جديد"], i = rqStep(r), box = document.querySelector(".drawer-b .rqd"); if (!box) return;
  box.insertAdjacentHTML("beforeend", `<div class="rqd-n"><span>الإجراءات المطلوبة لطلب «${esc(rqKind(r))}»</span><ol class="rq-flow">${F.map((s, n) => `<li class="${i < 0 || n < i ? "done" : n === i ? "cur" : ""}">${esc(s)}${n === i ? ' <b class="chip warn">الآن</b>' : ""}</li>`).join("")}</ol></div>`); };
