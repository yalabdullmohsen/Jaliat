/* v215 (قرار المالك 9/12/2026): لا حذف مباشر لسجلات الخطب المؤثرة على الاستحقاق.
   الموظف يقدّم طلب إلغاء بسبب (sermon_correction_request)، ويعتمده رئيس القسم أو مدير النظام أو يرفضه (sermon_correction_decide)، ويبقى الأصل محفوظًا في الطلب.
   الخادم يمنع الحذف المباشر (sermons_guard) ويقفل الأشهر المعتمدة. */
const SC = { list:[], loaded:false };
async function scLoad(){ const { data } = await sbAll("sermon_corrections", { filter:q => q.eq("status", "pending"), order:[["requested_at", false]] }); SC.list = data || []; SC.loaded = true; }
async function scRequest(ids, reasonDefault){
  const reason = (prompt("سبب الإلغاء (يُرسل لرئيس القسم أو مدير النظام للاعتماد):", reasonDefault || "") || "").trim();
  if (reason.length < 3) return toast("لم يُرسل الطلب: اكتب سببًا واضحًا");
  const { data, error } = await sb.rpc("sermon_correction_request", { p_ids:ids, p_reason:reason }); if (error) return writeFail(error);
  await scLoad(); render(); toast(data ? `أُرسل طلب إلغاء ${arCount(data, "سجل", { acc:1 })} لصاحب صلاحية الاعتماد ✓ (يبقى السجل حتى الاعتماد)` : "يوجد طلب معلّق لهذا السجل"); }
const _srSet214 = srSet;
srSet = async function(key, who, other){
  if (!who) { const r = SR.rows.get(key); if (!r) return; return scRequest([r.id], ""); }
  return _srSet214(key, who, other); };
srUnAuto = async function(){ const L = srAutoRows(); if (!L.length) return toast("لا توجد تعبئة تلقائية في هذا الشهر");
  return scRequest(L.map(r => r.id).filter(Boolean), "إلغاء تعبئة تلقائية"); };
function scView(){
  const kh = id => S.khatibs.get(id) || {};
  const rows = SC.list.map(c => { const s = c.snapshot || {}; return `<tr><td><input type="checkbox" data-scsel="${c.id}" aria-label="تحديد"></td><td><span dir="ltr" style="white-space:nowrap">${esc(s.fri || "")}</span></td><td>${esc(kh(s.kh_id).mosque || "")}</td><td>${esc(s.name || "")}</td><td>${esc(String(s.amount ?? ""))}</td><td>${esc(c.reason)}</td><td><span style="white-space:nowrap">${esc(c.requested_at ? fmtTime(c.requested_at) : "")}</span></td></tr>`; }).join("");
  return `<div class="panel"><p>طلبات إلغاء سجلات خطب تؤثر على الاستحقاق. الاعتماد يحذف السجل ويبقى أصله محفوظًا مع السبب ومن طلب ومن اعتمد.</p>
    <div style="overflow:auto"><table class="tbl"><thead><tr><th></th><th>الجمعة</th><th>المسجد</th><th>الخطيب</th><th>المبلغ</th><th>السبب</th><th>الطلب</th></tr></thead><tbody>${rows || `<tr><td colspan="7">لا طلبات معلّقة</td></tr>`}</tbody></table></div>
    ${aprHeadCurrent() && rows ? `<div class="toolbar" style="margin-top:10px"><button type="button" class="btn btn-ok" data-scdo="1">اعتماد المحدد</button><button type="button" class="btn btn-ghost" data-scdo="0">رفض المحدد</button></div>` : ""}</div>`; }
async function scOpen(){ await Promise.all([scLoad(),aprLoad()]); openDrawer("طلبات إلغاء سجلات الخطب", scView()); }
async function scDecide(ok){
  const scope=aprScope(); await aprLoad(true); if(scope!==aprScope()||!aprHeadCurrent()) return toast("اعتماد طلب إلغاء قيد الخطبة لرئيس القسم المعيّن أو مدير النظام فقط.");
  const ids = [...document.querySelectorAll("[data-scsel]:checked")].map(x => +x.dataset.scsel); if (!ids.length) return toast("حدّد طلبًا واحدًا على الأقل");
  const note = ok ? "" : (prompt("سبب الرفض (اختياري):", "") || "");
  const { data, error } = await sb.rpc("sermon_correction_decide", { p_ids:ids, p_approve:!!ok, p_note:note }); if (error) return writeFail(error);
  if (ok) { await srLoad(); } await scLoad(); closeDrawer(); render(); toast(`${ok ? "اعتُمد" : "رُفض"} ${arCount(data, "طلب")} ✓`); }
const _vRewards214 = vRewards;
vRewards = function(){ const h = _vRewards214(); const n = SC.list.length;
  if (!SC.loaded) { SC.loaded = true; scLoad().then(() => { if (SC.list.length && S.view === "rewards" && $("#drawer").hidden) render(); }); }
  return n ? `<div class="panel" style="margin-bottom:10px"><div class="toolbar" style="margin:0"><span class="count">${arCount(n, "طلب", { tail:"إلغاء سجل خطبة" })} بانتظار ${aprHeadCurrent() ? "اعتمادك" : "اعتماد رئيس القسم أو مدير النظام"}</span><button type="button" class="btn" data-scopen>عرض الطلبات</button></div></div>` + h : h; };
document.addEventListener("click", ev => { const t = ev.target.closest("[data-scopen],[data-scdo]"); if (!t) return; ev.preventDefault();
  if (t.dataset.scopen !== undefined) return scOpen(); return scDecide(t.dataset.scdo === "1"); });
