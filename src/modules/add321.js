/* ================= v477: لوحة توزيع الأدوار (B23) =================
   لوحة لرئيس القسم (ومدير الإدارة العامة/المالك) لتغيير دور موظفي القسم (مدير النظام/مدخل بيانات/اطلاع).
   المصدر: دوال الخادم المحروسة wq_role_list وwq_set_role وwq_role_audit_list (SECURITY DEFINER، النطاق وحدّ المالك على الخادم).
   الواجهة لا تقرّر صلاحية: تعرض ما يسمح به الخادم، وكل حفظ يستدعي wq_set_role بسبب إلزامي. حدّ المالك المحمي يُفرض خادميًّا. */
const RDLG = { loaded:false, busy:false, err:"", data:null, audit:[], auditErr:"", saving:"", pick:{} };
const PERM_RC = { admin:"gold", editor:"ok", viewer:"" };
const permRoleAr = r => (typeof ROLE_AR === "object" && ROLE_AR[r]) || r;
const permLockText = { self:"أنت", owner:"مالك النظام — محمي", scope:"خارج نطاق قسمك" };

async function permLoad(){
  RDLG.busy = true;
  const [lst, aud] = await Promise.all([
    sb.rpc("wq_role_list", { p_dept:null }),
    sb.rpc("wq_role_audit_list", { p_dept:null, p_limit:100 })]);
  RDLG.busy = false; RDLG.loaded = true;
  RDLG.err = lst.error ? rpcErr(lst.error, "تعذّر تحميل قائمة الأدوار") : "";
  RDLG.data = lst.error ? null : (lst.data || null);
  RDLG.auditErr = aud.error ? rpcErr(aud.error, "تعذّر تحميل سجل التغييرات") : "";
  RDLG.audit = aud.error ? [] : (aud.data || []);
  if (S.view === "perm") render();
}
function permEnsure(){ if (RDLG.busy || RDLG.loaded) return; permLoad(); }
function permReload(){ RDLG.loaded = false; RDLG.busy = false; permLoad(); }
const permCap = () => RDLG.data?.cap || "";

/* ---------- عرض: صف موظف (القوالب مُدرجة سطريًّا لتمر بفاحص XSS: esc() وثوابت و.map().join() فقط) ---------- */
function permRow(s){
  const cur = s.role, pk = RDLG.pick[s.id] || {}, sel = pk.role || cur, rsn = pk.reason || "";
  const roles = (RDLG.data?.roles) || ["admin", "editor", "viewer"];
  const ready = s.editable && sel !== cur && rsn.trim().length >= 5 && RDLG.saving !== s.id;
  return `<tr class="${s.editable ? "" : "pm-locked"}">
    <td style="font-weight:600"><b>${esc(s.name)}</b>${s.is_owner ? ` <span class="chip gold pm-own"><svg width="12" height="12" aria-hidden="true"><use href="#i-shield"/></svg> ${esc("مالك محمي")}</span>` : s.is_head ? ` <span class="chip">${esc("رئيس القسم")}</span>` : s.is_self ? ` <span class="chip">${esc("أنت")}</span>` : ""}</td>
    <td>${esc(s.title || "—")}</td>
    <td class="num" dir="ltr" style="text-align:right">${esc(s.username)}</td>
    <td>${esc(s.dept)}</td>
    <td><span class="chip ${PERM_RC[cur] || ""}">${esc(permRoleAr(cur))}</span></td>
    <td class="pm-act">${s.editable ? `<div class="pm-ed">
      <select class="f pm-sel" data-pm-sel="${esc(s.id)}" aria-label="${esc("الدور الجديد لـ " + s.name)}">${roles.map(r => `<option value="${esc(r)}"${r === sel ? " selected" : ""}>${esc(permRoleAr(r))}</option>`).join("")}</select>
      <input class="f pm-reason" data-pm-reason="${esc(s.id)}" value="${esc(rsn)}" placeholder="${esc("سبب التغيير (إلزامي)")}" aria-label="${esc("سبب تغيير دور " + s.name)}" maxlength="500">
      <button class="btn btn-primary pm-save" data-pm-save="${esc(s.id)}"${ready ? "" : " disabled"}>${esc(RDLG.saving === s.id ? "جارٍ…" : "حفظ")}</button>
      </div>${s.last_all_admin && sel !== "admin" ? `<span class="pm-warn">${esc("آخر مدير للإدارة العامة — لا يمكن خفضه")}</span>` : ""}` : `<span class="pm-lock">${esc(permLockText[s.lock] || "غير قابل للتغيير")}</span>`}</td>
    <td>${s.active ? `<span class="chip ok">${esc("فعّال")}</span>` : `<span class="chip bad">${esc("موقوف")}</span>`}</td></tr>`;
}
/* ---------- عرض: صف سجل ---------- */
function permAuditRow(a){
  return `<tr><td class="num" style="white-space:nowrap">${fmtTime(a.at)}</td><td style="font-weight:600">${esc(a.actor_name || "—")}</td><td>${esc(a.target_name || "—")}</td>
    <td><span class="chip ${PERM_RC[a.old_role] || ""}">${esc(permRoleAr(a.old_role))}</span></td><td><span class="chip ${PERM_RC[a.new_role] || ""}">${esc(permRoleAr(a.new_role))}</span></td><td>${esc(a.reason || "")}</td></tr>`;
}

TITLES.perm = "توزيع الأدوار";
function vPerm(){ permEnsure();
  if (!RDLG.loaded) return `<div class="panel"><div class="panel-b"><div class="empty">${esc("جارٍ التحميل…")}</div></div></div>`;
  if (RDLG.err || !RDLG.data) return `<div class="panel"><div class="panel-b"><div class="empty">${esc(RDLG.err || "هذه اللوحة لرئيس القسم أو المالك.")}</div></div></div>`;
  const staff = RDLG.data.staff || [];
  const capLbl = permCap() === "director" ? "مدير الإدارة العامة" : "رئيس القسم";
  return `<div class="toolbar"><span class="count">${arCount(staff.length, "موظف")} · ${esc(capLbl)}</span><button class="btn btn-ghost" data-pm-reload>${esc("تحديث")}</button></div>
  <div class="panel"><div class="panel-b pm-legend">
    <span><span class="chip gold">${esc("مدير النظام")}</span> كل الصلاحيات في قسمه.</span>
    <span><span class="chip ok">${esc("مدخل بيانات")}</span> يضيف ويعدّل ولا يحذف.</span>
    <span><span class="chip">${esc("اطلاع فقط")}</span> يشاهد ويصدّر، ولا يعدّل.</span>
    <span class="pm-note"><svg width="14" height="14" aria-hidden="true"><use href="#i-shield"/></svg> حساب المالك محمي: لا يُخفَّض ولا يُقفل. التغيير داخل قسمك فقط، والسبب إلزامي ويُسجَّل.</span>
  </div></div>
  <div class="panel"><div class="table-wrap pm-tbl"><table><thead><tr><th>الاسم</th><th>المنصب</th><th>اسم المستخدم</th><th>القسم</th><th>الدور الحالي</th><th>تغيير الدور</th><th>الحالة</th></tr></thead>
    <tbody>${staff.map(permRow).join("") || `<tr><td colspan="7" class="empty">${esc("لا موظفين في النطاق")}</td></tr>`}</tbody></table></div></div>
  <h3 class="pm-h">سجل تغييرات الأدوار</h3>
  <div class="panel"><div class="panel-b">${RDLG.auditErr ? `<div class="empty">${esc(RDLG.auditErr)}</div>`
    : RDLG.audit.length ? `<div class="table-wrap"><table><thead><tr><th>الوقت</th><th>نفّذه</th><th>الموظف</th><th>من</th><th>إلى</th><th>السبب</th></tr></thead><tbody>${RDLG.audit.map(permAuditRow).join("")}</tbody></table></div>`
    : `<div class="empty">${esc("لا تغييرات بعد")}</div>`}</div></div>`;
}

const _render320 = render;
render = function(){ if (S.view !== "perm") return _render320.apply(this, arguments);
  $("#title").textContent = TITLES.perm; const aa = $("#add-act"); if (aa) aa.hidden = true; $("#view").innerHTML = vPerm(); if (typeof afterRender === "function") afterRender("perm"); };

/* زر القائمة الجانبية بعد «المستخدمون والصلاحيات» (مجموعة الإدارة، تظهر للمديرين)؛ يُعاد إدراجه بعد أي إعادة بناء */
function permNavBtn(){ const nav = $("#nav"); if (!nav || nav.querySelector('[data-nav="perm"]')) return; const a = nav.querySelector('button[data-nav="users"]'); if (!a) return;
  a.insertAdjacentHTML("afterend", `<button data-nav="perm" class="admin-only"${a.hidden ? " hidden" : ""}><svg><use href="#i-shield"/></svg><span>توزيع الأدوار</span></button>`);
  const b = nav.querySelector('[data-nav="perm"]'); if (b) { b.hidden = !S.admin; b.setAttribute("aria-current", S.view === "perm" ? "page" : "false"); } }
hookOn("afterRender:pre", function(){ permNavBtn(); }, "add321:nav:pre");
if (typeof NAV_KW === "object") NAV_KW.perm = "أدوار صلاحيات مدير مدخل اطلاع رئيس القسم مالك توزيع";
if (typeof hookOn === "function") hookOn("palAll", A0 => { if (!S.admin) return A0; A0.unshift({ g:"الصفحات", t:"توزيع الأدوار", s:"تغيير دور موظفي القسم مع سجل", ic:"i-shield", run:() => go("perm"), txt:"أدوار صلاحيات دور مدير مدخل اطلاع رئيس القسم مالك توزيع تفويض" }); return A0; }, "add321:palAll");

/* ---------- أحداث ---------- */
async function permSave(id){
  const s = (RDLG.data?.staff || []).find(x => x.id === id); if (!s) return;
  const pk = RDLG.pick[id] || {}, role = pk.role || s.role, reason = (pk.reason || "").trim();
  if (role === s.role) return toast("لم يتغيّر الدور");
  if (reason.length < 5) return toast("اكتب سبب التغيير (5 أحرف فأكثر)");
  RDLG.saving = id; render();
  const { error } = await sb.rpc("wq_set_role", { p_user:id, p_role:role, p_reason:reason });
  RDLG.saving = "";
  if (error) { toast(rpcErr(error, "تعذّر تغيير الدور")); return render(); }
  delete RDLG.pick[id]; toast(`حُدّث دور ${s.name}`); permReload();
}
document.addEventListener("click", ev => { const t = ev.target.closest("[data-pm-save],[data-pm-reload]"); if (!t) return; ev.preventDefault();
  if (t.dataset.pmReload !== undefined) return permReload();
  if (t.dataset.pmSave !== undefined) return permSave(t.dataset.pmSave); });
document.addEventListener("change", ev => { const el = ev.target.closest("[data-pm-sel]"); if (!el) return;
  const id = el.dataset.pmSel; (RDLG.pick[id] || (RDLG.pick[id] = {})).role = el.value; if (S.view === "perm") render(); });
document.addEventListener("input", ev => { const el = ev.target.closest("[data-pm-reason]"); if (!el) return;
  const id = el.dataset.pmReason; (RDLG.pick[id] || (RDLG.pick[id] = {})).reason = el.value;
  const b = document.querySelector(`[data-pm-save="${CSS.escape(id)}"]`); const s = (RDLG.data?.staff || []).find(x => x.id === id);
  if (b && s) { const sel = (RDLG.pick[id].role) || s.role; b.disabled = !(sel !== s.role && el.value.trim().length >= 5) || RDLG.saving === id; } });
