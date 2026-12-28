/* ================= v384 (طلب يوسف 16/12/2026): «مجرد موافقتنا واعتمادنا يتعدل النشاط تلقائيًا» =================
   طلب المنسق «تعديل نشاط» أو «إيقاف» أو «ليس تابعًا لي» أو «تابع لي» يفتح على بطاقة: الحالي والمطلوب، وزر واحد «اعتماد وتطبيق»
   (act_edit_approve) يطبّقه الخادم على النشاط في العملية نفسها ويبلغ المنسق. النسخة السابقة محفوظة في private.act_edit_log. */
const AE354_T = { edit:"تعديل بيانات نشاط", notmine:"النشاط ليس تابعًا للمنسق", mine:"المنسق يطلب ضم النشاط إليه", stop:"إيقاف نشاط" };
const ae354Val = (c, v) => { if (!c.days) return v || "—"; try { return JSON.parse(v).map(d => DAYS[d]).join("، ") || "—"; } catch (e) { return v || "—"; } };
/* «كان» و«سيصبح» (طلب يوسف 27/12/2026): الفرق وحده أولًا، ثم ما يبقى كما هو. وبعد الاعتماد يبقى الفرق معروضًا من سجل الخادم */
function ae354Diff(r, m){ const ch = m.changes || [], st = r.status === "معتمد" ? "أصبح" : SB353.open(r.status) ? "سيصبح" : "المطلوب";
  if (!ch.length || (r.status === "معتمد" && !m.done_at)) return "";
  return `<dl class="ae354-t">${ch.map(c => `<div class="ae354-r"><dt>${esc(c.k)}</dt><dd><span>كان</span><bdi>${esc(ae354Val(c, c.from))}</bdi></dd><dd class="on"><span>${esc(st)}</span><bdi>${esc(ae354Val(c, c.to))}</bdi></dd></div>`).join("")}</dl>`; }
/* سطر القائمة: كان كذا والمطلوب كذا */
function ae354Row(r, e){ const x = r.data?.edit; if (!e || x?.ed !== "edit" || !SB353.open(r.status)) return "";
  return [["المحاضر", e.lect, x.lect], ["الوقت", e.time, x.time], ["الأيام", actWhen(e), x.days && x.days.map(i => DAYS[i]).join("، ")], ["المسجد", e.mosName, x.mosque]].filter(c => c[2] && c[1] !== c[2]).map(c => `${c[0]}: كان ${c[1] || "غير محدد"}، والمطلوب ${c[2]}`).join(" · "); }
/* البوابة تكتب التغيير نفسه في الملاحظات: لا يُعرض مرتين، ويبقى ما زاده المنسق بكلامه */
function ae354Note(r, m){ let t = String(r.data?.notes || ""); for (const c of m.changes || []) t = t.replace(`${c.k}: ${ae354Val(c, c.to)}`, ""); return /[\p{L}\d]/u.test(t) ? t.replace(/^[\s؛،]+|[\s؛،]+$/g, "") : ""; }
function ae354Html(r, m, may){
  const d = r.data || {}, open = SB353.open(r.status), ok = !(m.issues || []).length, ch = m.changes || [], a = S.byId?.get(d.act_ref);
  const rows = [["الجالية", d.comm], ["النشاط", [m.n ? `#${m.n}` : "", m.type, m.mosque].filter(Boolean).join(" · ")], ["المحاضر", m.lect], ["اليوم", a ? actWhen(a) : ""], ["الوقت", a?.time], ["الموافقة", m.doc]].filter(x => x[1] && !(ch.length && ch.some(c => c.k === x[0] || (c.k === "الأيام" && x[0] === "اليوم") || (c.k === "المنسق" && x[0] === "الجالية"))));
  const diff = ae354Diff(r, m), note = ae354Note(r, m), P = S.permits.filter(p => p.act_id === d.act_ref && !p.revoked && p.until >= TODAY);
  const warnDoc = m.doc_comm && ch.some(c => c.k === "المنسق") && ![d.comm, m.comm].includes(m.doc_comm);
  return `<div class="rn2 rn2-hall ae354"><div class="rn2-h"><b>${esc(AE354_T[m.ed] || "تعديل نشاط")}</b><span class="chip ${r.status === "معتمد" ? "ok" : r.status === "مرفوض" ? "bad" : "warn"}">${esc(open ? "بانتظار قرارك" : r.status)}</span></div>
    ${diff}${diff && m.ed === "edit" ? `<b class="ae354-k">باقي البيانات كما هي</b>` : ""}<dl class="rn2-dl">${rows.map(x => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join("")}</dl>
    ${note ? `<div class="rn2-need"><b>ما كتبه المنسق</b><p class="ae354-n" dir="auto">${esc(note)}</p></div>` : ""}
    ${open && !ok ? rnNote("يلزم قبل الاعتماد: " + m.issues.join("؛ ")) : ""}<div class="sb353-fix">${ae354Fix(r, m)}</div>
    ${open && warnDoc ? rnNote(`راجع المنسق: الموافقة ${m.doc} مسجلة باسم: ${m.doc_comm}`) : ""}
    ${open && m.permits ? rnNote("التصريح الساري " + (P.map(p => p.no).join("، ") || "للنشاط") + " صادر بالبيانات السابقة: بعد الاعتماد راجعه وأصدر بديلًا إن لزم") + P.map(p => `<button type="button" class="btn" data-permit="${esc(p.id)}">عرض التصريح ${esc(p.no)}</button>`).join("") : ""}
    ${r.status === "معتمد" && r.data?.kind === "إيقاف" ? P.map(p => `<div class="check warn"><b>توقف النشاط وتصريحه ما زال ساريًا</b><span>التصريح ${esc(p.no)} حتى ${fmt(p.until)}</span><button type="button" class="btn" data-permit="${esc(p.id)}">فتح التصريح لإلغائه</button></div>`).join("") : ""}
    ${open && S.canWrite ? `<div class="rn2-act"><button type="button" class="btn btn-ok" data-ae354="ok"${may ? "" : " disabled"}>${m.ed === "stop" ? "اعتماد الإيقاف" : "اعتماد وتطبيق"}</button><button type="button" class="btn btn-ghost bad-t" data-ae354="no">رفض الطلب</button></div><span class="s">الاعتماد يطبّق المطلوب على النشاط في النظام مباشرة ويبلغ المنسق.</span>` : ""}</div>`; }
function ae354Fix(r, m){ if (!SB353.open(r.status) || !S.canWrite) return "";
  const opt = (id, lab, L) => `<label class="fld"><span>${esc(lab)}</span><select class="f" id="${esc(id)}"><option value="">اختر</option>${L.map(x => `<option value="${esc(x[0])}">${esc(x[1])}</option>`).join("")}</select></label>`;
  if (m.need_comm) return opt("ae354-c", "المنسق الذي يتبع له النشاط", commNames.filter(c => c !== r.data?.comm).map(c => [c, c]));
  if (m.need_mosque) return opt("ae354-m", "المسجد في النظام", Object.values(mosBy).map(x => [x.id, `${x.name}${x.area ? ` (${x.area})` : ""}`]).sort((a, b) => a[1].localeCompare(b[1], "ar")));
  return ""; }
const isEdit354 = r => !!r && (r.data?.kind === "إيقاف" || (r.data?.kind === "تعديل" && !!r.data?.edit)) && !!r.data?.act_ref;
async function ae354Ok(r, t){ const shut = drawerNow(); if (!(await rqApprovalAllowed(r)) || !t.isConnected || S.form?.id !== r.id) return; const c = $("#ae354-c"), m = $("#ae354-m"); if (c && !c.value) return toast("اختر المنسق الذي يتبع له النشاط"); if (m && !m.value) return toast("اختر المسجد من النظام");
  t.disabled = true; const { data, error } = await sb.rpc("act_edit_approve", { p_req:r.id, p_mosque:m?.value || null, p_comm:c?.value || null });
  if (error) { t.disabled = false; return toast(/[؀-ۿ]/.test(error.message || "") ? error.message : "تعذّر تطبيق التعديل، حاول مرة أخرى"); }
  if (!data?.req) { t.disabled = false; return toast("لم يُرجع الخادم حالة الطلب. أعد فتحه للتحقق."); }
  Object.assign(r, data.req); if (data?.act) { S.acts.set(data.act.id, data.act.data); derive(); }
  shut(); render(); toast("✓ طُبّق على النشاط في النظام وأُبلغ المنسق" + (data?.act?.data?.status === "ملغى" && bkStill(data.act.data) ? "، و" + BK_STILL : "")); }
async function ae354No(r, t){ const shut = drawerNow(); if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "تأكيد الرفض وإرسال السبب"; t.closest(".rn2-act").insertAdjacentHTML("beforebegin", rqNoBox("edit", $("#rq-reply")?.value.trim())); return; }
  const why = ($("#sb353-why")?.value || "").trim(); if (!why) { $("#sb353-why")?.focus(); return toast("اختر سبب الرفض أو اكتبه"); } t.disabled = true;
  const data = { ...r.data, reject_reason:why, reply:`نعتذر عن تنفيذ المطلوب على النشاط، والسبب: ${why.replace(/[.،\s]+$/, "")}. للاستفسار راسلوا القسم من البوابة.` };
  if (!(await rqPatch(r, data, "مرفوض"))) { t.disabled = false; return; }
  shut(); render(); toast("رُفض الطلب وأُبلغ المنسق"); }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-ae354]"); if (!t || t.disabled) return; const r = S.reqs.find(x => x.id === S.form?.id); if (r) return t.dataset.ae354 === "ok" ? ae354Ok(r, t) : ae354No(r, t); });
