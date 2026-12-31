/* v215 (قرار المالك 9/12/2026): لا حذف مباشر لسجلات الخطب المؤثرة على الاستحقاق.
   الموظف يقدّم طلب إلغاء بسبب (sermon_correction_request)، ورئيس القسم أو مدير النظام يمسح مباشرة (sermon_clear_now، أمر يوسف 31/12/2026) ويعتمد طلبات غيره أو يرفضها (sermon_correction_decide)، ويبقى الأصل محفوظًا في الطلب.
   الخادم يمنع الحذف المباشر (sermons_guard) ويقفل الأشهر المعتمدة. */
const SC = { list:[], loaded:false };
async function scLoad(){ const { data } = await sbAll("sermon_corrections", { filter:q => q.eq("status", "pending"), order:[["requested_at", false]] }); SC.list = data || SC.list || []; SC.loaded = true; }
async function scRequest(ids, reasonDefault){ const scope = aprScope();
  const reason = await whyAsk({ title:"طلب إلغاء قيد الخطبة", msg:"يُرسل لرئيس القسم أو مدير النظام للاعتماد، ويبقى القيد حتى يُعتمد.", ok:"إرسال الطلب", set:"sermdel", pre:reasonDefault || "" }); if (reason === null || scope !== aprScope()) return;
  const { data, error } = await sb.rpc("sermon_correction_request", { p_ids:ids, p_reason:reason }); if (error) return writeFail(error);
  await scLoad(); render(); toast(data ? `أُرسل طلب إلغاء ${arCount(data, "سجل", { acc:1 })} لصاحب صلاحية الاعتماد ✓ (يبقى السجل حتى الاعتماد)` : "يوجد طلب معلّق لهذا السجل"); }
/*SC-DIRECT-PURE*/
const scDirectEligible = (r, dept) => !r?.error && dept==="com_m" && r?.data?.dept===dept && ["system_admin","section_head"].includes(r.data.approver_role) && r.data.can_approve===true;
function scClearProblem(e){
  switch(e?.code){
    case "42501": return "مسح الخطبة مباشرة لرئيس القسم أو مدير النظام. لم يُمسح شيء.";
    case "55000": return /مقفل/.test(e.message||"") ? "كشف الشهر مقفل. استخدم التسوية بدل مسح القيد." : "يوجد أكثر من طلب إلغاء لهذا القيد. راجع الطلبات أولًا.";
    case "40001": return "تغيّر قيد الخطبة. حدّث الصفحة ثم أعد المحاولة.";
    case "P0002": return "قيد الخطبة غير موجود في قسمك.";
    case "22023": return "اكتب سببًا واضحًا من 3 إلى 600 حرف.";
    default: return "تعذّر مسح قيد الخطبة. حدّث الصفحة وتأكد من حالته قبل المحاولة.";
  }
}
/*/SC-DIRECT-PURE*/
const scBusy = new Set();
async function scClearOne(key, r){
  const scope=aprScope(), dept=jlSec(), busy=scope+"|"+key;
  if(scBusy.has(busy))return;
  scBusy.add(busy);
  try{
    const check=await sb.rpc("injaz_approval_policy");
    if(scope!==aprScope()||SR.rows.get(key)?.id!==r.id)return;
    if(check.error||!check.data||check.data.dept!==dept) return toast("تعذّر التحقق من الصلاحية. حدّث الصفحة قبل المحاولة.");
    if(!scDirectEligible(check,dept))return await scRequest([r.id],"");
    if(!await uiConfirm(`${[r.name,S.khatibs.get(r.kh_id)?.mosque,fmt(r.fri)].filter(Boolean).join("، ")}. تعود خانة الجمعة فارغة، ويبقى أصل القيد محفوظًا.`,{title:"مسح هذه الخطبة؟",ok:"مسح"}))return;
    const reason="مسحها "+(check.data.approver_role==="section_head"?"رئيس القسم":"مدير النظام");
    if(scope!==aprScope()||SR.rows.get(key)?.id!==r.id)return;
    const {data,error}=await sb.rpc("sermon_clear_now",{p_id:r.id,p_expected_updated_at:r.updated_at??null,p_reason:reason});
    if(scope!==aprScope())return;
    if(error||data?.cleared!==true)return toast(scClearProblem(error));
    SR.rows.delete(key); RV.m="";
    srPopClose(); render();
    toast(data.already?"قيد الخطبة ممسوح سابقًا.":"مُسح قيد الخطبة وحُفظ أصله وسبب المسح.");
    await scLoad();
  }catch(_){if(scope===aprScope())toast(scClearProblem(null));}
  finally{scBusy.delete(busy);}
}
async function srUnAuto(){ const L = srAutoRows(); if (!L.length) return toast("لا توجد تعبئة تلقائية في هذا الشهر");
  return scRequest(L.map(r => r.id).filter(Boolean), "إلغاء تعبئة تلقائية"); }
function scView(){
  const kh = id => S.khatibs.get(id) || {};
  const rows = SC.list.map(c => { const s = c.snapshot || {}; return `<tr><td><input type="checkbox" data-scsel="${c.id}" aria-label="تحديد"></td><td><span dir="ltr" style="white-space:nowrap">${esc(s.fri || "")}</span></td><td>${esc(kh(s.kh_id).mosque || "")}</td><td>${esc(s.name || "")}</td><td>${esc(String(s.amount ?? ""))}</td><td>${esc(c.reason)}</td><td><span style="white-space:nowrap">${esc(c.requested_at ? fmtTime(c.requested_at) : "")}</span></td></tr>`; }).join("");
  return `<div class="panel"><p>طلبات إلغاء سجلات خطب تؤثر على الاستحقاق. الاعتماد يحذف السجل ويبقى أصله محفوظًا مع السبب ومن طلب ومن اعتمد.</p>
    <div style="overflow:auto"><table class="tbl"><thead><tr><th></th><th>الجمعة</th><th>المسجد</th><th>الخطيب</th><th>المبلغ</th><th>السبب</th><th>الطلب</th></tr></thead><tbody>${rows || `<tr><td colspan="7">لا طلبات معلّقة</td></tr>`}</tbody></table></div>
    ${aprHeadCurrent() && rows ? `<div class="toolbar" style="margin-top:10px"><button type="button" class="btn btn-ok" data-scdo="1">اعتماد المحدد</button><button type="button" class="btn btn-ghost" data-scdo="0">رفض المحدد</button></div>` : ""}</div>`; }
async function scOpen(){ await Promise.all([scLoad(),aprLoad()]); openDrawer("طلبات إلغاء سجلات الخطب", scView()); }
async function scDecide(ok){ const shut = drawerNow();
  const scope=aprScope(); await aprLoad(true); if(scope!==aprScope()||!aprHeadCurrent()) return toast("اعتماد طلب إلغاء قيد الخطبة لرئيس القسم المعيّن أو مدير النظام فقط.");
  const ids = [...document.querySelectorAll("[data-scsel]:checked")].map(x => +x.dataset.scsel); if (!ids.length) return toast("حدّد طلبًا واحدًا على الأقل");
  const note = ok ? "" : await whyAsk({ title:"رفض طلب الإلغاء؟", msg:"يبقى قيد الخطبة كما هو، ويرى الموظف السبب.", ok:"رفض الطلب", set:"sermno" }); if (note === null || scope !== aprScope()) return;
  const { data, error } = await sb.rpc("sermon_correction_decide", { p_ids:ids, p_approve:!!ok, p_note:note }); if (error) return writeFail(error);
  if (ok) { await srLoad(); } await scLoad(); shut(); render(); toast(`${ok ? "اعتُمد" : "رُفض"} ${arCount(data, "طلب")} ✓`); }
hookOn("vRewards", h => { const n = SC.list.length;
  if (!SC.loaded) { SC.loaded = true; scLoad().then(() => { if (SC.list.length && S.view === "rewards" && $("#drawer").hidden) render(); }); }
  return n && SR.tab !== "review" ? `<div class="panel" style="margin-bottom:10px"><div class="toolbar" style="margin:0"><span class="count">${arCount(n, "طلب", { tail:"إلغاء سجل خطبة" })} بانتظار ${aprHeadCurrent() ? "اعتمادك" : "اعتماد رئيس القسم أو مدير النظام"}</span><button type="button" class="btn" data-scopen>عرض الطلبات</button></div></div>` + h : h; }, "add214:vRewards");
document.addEventListener("click", ev => { const t = ev.target.closest("[data-scopen],[data-scdo]"); if (!t) return; ev.preventDefault();
  if (t.dataset.scopen !== undefined) return scOpen(); return scDecide(t.dataset.scdo === "1"); });
