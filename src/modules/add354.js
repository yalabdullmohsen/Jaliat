/* ================= v384 (طلب يوسف 16/12/2026): «مجرد موافقتنا واعتمادنا يتعدل النشاط تلقائيًا» =================
   طلب المنسق «تعديل نشاط» أو «إيقاف» أو «ليس تابعًا لي» أو «تابع لي» يفتح على بطاقة: الحالي والمطلوب، وزر واحد «اعتماد وتطبيق»
   (act_edit_approve) يطبّقه الخادم على النشاط في العملية نفسها ويبلغ المنسق. النسخة السابقة محفوظة في private.act_edit_log. */
const AE354_T = { edit:"تعديل بيانات نشاط", notmine:"النشاط ليس تابعًا للمنسق", mine:"المنسق يطلب ضم النشاط إليه", stop:"إيقاف نشاط" };
const ae354Val = (c, v) => { if (!c.days) return v || "—"; try { return JSON.parse(v).map(d => DAYS[d]).join("، ") || "—"; } catch (e) { return v || "—"; } };
function ae354Html(r, m){
  const d = r.data || {}, open = SB353.open(r.status), ok = !(m.issues || []).length, ch = m.changes || [];
  const rows = [["المنسق", d.coord], ["الجالية", d.comm], ["النشاط", [m.n ? `#${m.n}` : "", m.type, m.mosque].filter(Boolean).join(" · ")], ["المحاضر", m.lect], ["الموافقة", m.doc]].filter(x => x[1]);
  const warnDoc = m.doc_comm && ch.some(c => c.k === "المنسق") && ![d.comm, m.comm].includes(m.doc_comm);
  return `<div class="rn2 rn2-hall ae354"><div class="rn2-h"><b>${esc(AE354_T[m.ed] || "تعديل نشاط")}</b><span class="chip ${r.status === "معتمد" ? "ok" : r.status === "مرفوض" ? "bad" : "warn"}">${esc(open ? "بانتظار قرارك" : r.status)}</span></div>
    <dl class="rn2-dl">${rows.map(x => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join("")}</dl>
    ${open && ch.length ? `<table class="ae354-t"><thead><tr><th>البيان</th><th>الحالي</th><th>المطلوب</th></tr></thead><tbody>${ch.map(c => `<tr><td>${esc(c.k)}</td><td>${esc(ae354Val(c, c.from))}</td><td><b>${esc(ae354Val(c, c.to))}</b></td></tr>`).join("")}</tbody></table>` : ""}
    ${d.notes ? `<div class="rn2-need"><b>ما كتبه المنسق</b><p class="ae354-n">${esc(d.notes)}</p></div>` : ""}
    ${open && !ok ? `<div class="check warn"><b>يلزم قبل الاعتماد</b><span>${esc(m.issues.join("؛ "))}</span></div>` : ""}<div class="sb353-fix"></div>
    ${open && warnDoc ? `<div class="check warn"><b>راجع المنسق</b><span>${esc("الموافقة " + m.doc + " مسجلة باسم: " + m.doc_comm)}</span></div>` : ""}
    ${open && m.permits ? `<div class="check warn"><b>للنشاط تصريح سارٍ بالبيانات الحالية</b><span>بعد الاعتماد راجع التصريح وأصدر بديلًا إن لزم</span></div>` : ""}
    ${r.status === "معتمد" && r.data?.kind === "إيقاف" ? S.permits.filter(p => p.act_id === d.act_ref && !p.revoked && p.until >= TODAY).map(p => `<div class="check warn"><b>توقف النشاط وتصريحه ما زال ساريًا</b><span>التصريح ${esc(p.no)} حتى ${fmt(p.until)}</span><button type="button" class="btn" data-permit="${esc(p.id)}">فتح التصريح لإلغائه</button></div>`).join("") : ""}
    ${open && S.canWrite ? `<div class="rn2-act"><button type="button" class="btn btn-ok" data-ae354="ok" disabled>${m.ed === "stop" ? "اعتماد الإيقاف" : "اعتماد وتطبيق"}</button><button type="button" class="btn btn-ghost bad-t" data-ae354="no">رفض الطلب</button></div><span class="s">الاعتماد يطبّق المطلوب على النشاط في النظام مباشرة ويبلغ المنسق.</span>` : ""}</div>`; }
function ae354Fix(r, m){ if (!SB353.open(r.status) || !S.canWrite) return "";
  const opt = (id, lab, L) => `<label class="fld"><span>${esc(lab)}</span><select class="f" id="${esc(id)}"><option value="">اختر</option>${L.map(x => `<option value="${esc(x[0])}">${esc(x[1])}</option>`).join("")}</select></label>`;
  if (m.need_comm) return opt("ae354-c", "المنسق الذي يتبع له النشاط", commNames.filter(c => c !== r.data?.comm).map(c => [c, c]));
  if (m.need_mosque) return opt("ae354-m", "المسجد في النظام", Object.values(mosBy).map(x => [x.id, `${x.name}${x.area ? ` (${x.area})` : ""}`]).sort((a, b) => a[1].localeCompare(b[1], "ar")));
  return ""; }
const isEdit354 = r => !!r && (r.data?.kind === "إيقاف" || (r.data?.kind === "تعديل" && !!r.data?.edit)) && !!r.data?.act_ref;
hookOn("reqForm", async id => { const r = S.reqs.find(x => x.id === id); if (S.form?.id !== id || !isEdit354(r)) return;
  const { data:m, error } = await sb.rpc("act_edit_preview", { p_req:id }); if (S.form?.id !== id) return; if (error || !m) return void logErr("add354:preview", error || new Error("بلا نتيجة"));
  const b = $(".drawer-b"); if (!b) return; b.querySelector(".ae354")?.remove(); b.insertAdjacentHTML("afterbegin", ae354Html(r, m)); b.querySelector(".ae354 .sb353-fix").innerHTML = ae354Fix(r, m); b.scrollTop = 0;
  b.querySelector(".rq-done")?.setAttribute("hidden", ""); $("[data-rqapprove]")?.setAttribute("hidden", "");
  const t = b.querySelector('[data-ae354="ok"]');
  if (t) try {
    const p = await rqApprovalPolicy(r);
    if (!t.isConnected || S.form?.id !== id) return;
    t.disabled = !rqMayDecide(p, r);   /* قرار v713: الموظف المخوّل في قسمه يعتمد هذا النوع */
  } catch (e) { logErr("ae354:approval-policy", e); } }, "add354");
async function ae354Ok(r, t){ const shut = drawerNow(); if (!(await rqApprovalAllowed(r)) || !t.isConnected || S.form?.id !== r.id) return; const c = $("#ae354-c"), m = $("#ae354-m"); if (c && !c.value) return toast("اختر المنسق الذي يتبع له النشاط"); if (m && !m.value) return toast("اختر المسجد من النظام");
  t.disabled = true; const { data, error } = await sb.rpc("act_edit_approve", { p_req:r.id, p_mosque:m?.value || null, p_comm:c?.value || null });
  if (error) { t.disabled = false; return toast(/[؀-ۿ]/.test(error.message || "") ? error.message : "تعذّر تطبيق التعديل، حاول مرة أخرى"); }
  if (!data?.req) { t.disabled = false; return toast("لم يُرجع الخادم حالة الطلب. أعد فتحه للتحقق."); }
  Object.assign(r, data.req); if (data?.act) { S.acts.set(data.act.id, data.act.data); derive(); }
  shut(); render(); toast("✓ طُبّق على النشاط في النظام وأُبلغ المنسق" + (data?.act?.data?.status === "ملغى" && bkStill(data.act.data) ? "، و" + BK_STILL : "")); }
async function ae354No(r, t){ const shut = drawerNow(); if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "اضغط مرة أخرى لتأكيد الرفض"; return; } t.disabled = true;
  const data = { ...r.data, reply:"نعتذر عن تنفيذ التعديل المطلوب على النشاط. للاستفسار راسلوا القسم من البوابة." };
  if (!(await rqPatch(r, data, "مرفوض"))) { t.disabled = false; return; }
  shut(); render(); toast("رُفض الطلب وأُبلغ المنسق"); }
document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-ae354]"); if (!t || t.disabled) return; const r = S.reqs.find(x => x.id === S.form?.id); if (r) return t.dataset.ae354 === "ok" ? ae354Ok(r, t) : ae354No(r, t); });
