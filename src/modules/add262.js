/* اعتماد كشوف المكافآت برئيس القسم المعيّن أو مدير النظام؛ يكفي قرار واحد، والخادم يتحقق من الصفة والشهر. */
/*APR-PURE*/
function aprState(o){
  if (!o.loaded) return "none";
  if (o.cap !== true) return o.canWrite ? "review" : "none";
  if (String(o.ym) >= String(o.today).slice(0, 7)) return "wait";
  if (o.mon === false) return "closed";
  return o.mon === true ? "approve" : "none";
}
function aprBtn(st){
  if (st === "approve") return '<button class="btn btn-ok" type="button" data-rhapprove>اعتماد وإقفال الكشف</button>';
  if (st === "wait") return '<button class="btn" type="button" disabled aria-disabled="true" data-aprwait title="يُعتمد الكشف بعد انتهاء الشهر؛ الإعداد والمراجعة متاحان">الاعتماد بعد نهاية الشهر</button>';
  if (st === "closed") return '<span class="chip" data-aprclosed>لا اعتماد جديد لهذا الشهر (معتمد سابقًا أو تاريخي)</span>';
  if (st === "review") return '<span class="chip" data-aprreview title="الاعتماد النهائي لرئيس القسم المعيّن أو مدير النظام">مراجعة الكشف</span>';
  return "";
}
const aprFrom = r => !r?.error && r?.data === true;
const aprMonFrom = r => r?.error ? null : typeof r?.data === "boolean" ? r.data : null;
/* سجل «أشهر تحتاج مراجعة» (reward_month_review): حالات وتسميات، وتحقق الملاحظة كما في الخادم (5 إلى 1000 حرف) */
const RMR_ST = { missing:["مفقود", "bad"], under_review:["قيد المراجعة", "warn"], reviewed:["تمت المراجعة", "ok"] };
function rmrNoteErr(note){ const n = String(note ?? ""); return n.trim().length < 5 ? "اكتب ملاحظة المراجعة (5 أحرف على الأقل)" : n.length > 1000 ? "الملاحظة أطول من 1000 حرف" : ""; }
function rmrRows(data){ return (Array.isArray(data) ? data : []).filter(r => r && /^\d{4}-(0[1-9]|1[0-2])$/.test(r.month) && RMR_ST[r.status]).sort((a, b) => a.month < b.month ? -1 : 1); }
/*/APR-PURE*/
const APR = { scope:"",cap:false,loaded:false,busy:null,mon:new Map(),monBusy:new Map(),stamp:0 };
const aprScope = () => String(S.me?.id || "") + "|" + jlSec();
function aprReset(){
  const scope=aprScope();
  if(APR.scope!==scope){ Object.assign(APR,{scope,cap:false,loaded:false,busy:null,mon:new Map(),monBusy:new Map(),stamp:0}); }
  return scope;
}
function aprLoad(force=false){
  const scope=aprReset();
  if(APR.busy)return APR.busy;
  if(!force && APR.loaded && Date.now()-APR.stamp<60000)return Promise.resolve();
  const p=Promise.resolve().then(()=>sb.rpc("reward_can_approve")).catch(()=>{logErr("rewards:head-gate",new Error("approver check failed"));return null;}).then(r=>{
    if(APR.scope!==scope||aprScope()!==scope||APR.busy!==p)return;
    APR.cap=aprFrom(r);APR.loaded=true;APR.stamp=Date.now();APR.busy=null;
    if((S.view==="rewards"||S.view==="depthead")&&$("#drawer").hidden)render();
  });
  APR.busy=p;return p;
}
async function aprMonLoad(ym,force=false){
  const scope=aprReset();if(!force&&APR.mon.has(ym))return;
  if(APR.monBusy.has(ym))return APR.monBusy.get(ym);
  const p=Promise.resolve().then(()=>sb.rpc("reward_can_approve",{p_month:ym})).catch(()=>{logErr("rewards:month-gate",new Error("month approval check failed"));return null;}).then(r=>{
    if(APR.scope!==scope||aprScope()!==scope||APR.monBusy.get(ym)!==p)return;
    APR.mon.set(ym,aprMonFrom(r));APR.monBusy.delete(ym);
    if(S.view==="rewards"&&$("#drawer").hidden)render();
  });
  APR.monBusy.set(ym,p);return p;
}
const aprMonNeeded = ym => APR.loaded && APR.cap === true && ym < TODAY.slice(0, 7);
/* مراجعة اتجاهات الأشهر عملية منفصلة غير مالية، ما زالت تخضع لدالتها وصلاحيتها الأصلية. */
const aprMgr = () => !!S.admin && !(typeof needsDeptChoice === "function" && needsDeptChoice());
function aprHeadCurrent(){return APR.scope===aprScope()&&APR.loaded&&APR.cap===true;}
const aprNow = () => { const [y,m]=srMonth(),ym=ymOf(y,m);return aprState({cap:aprHeadCurrent(),loaded:APR.loaded,canWrite:S.canWrite,ym,today:TODAY,mon:APR.mon.get(ym)}); };
const _vRewards262 = vRewards;
vRewards = function(){
  aprReset();void aprLoad();
  const [y,m]=srMonth(),ym=ymOf(y,m);if(aprMonNeeded(ym)&&!APR.mon.has(ym))void aprMonLoad(ym);
  return _vRewards262().replace(/<button class="btn btn-ok" type="button" data-rhapprove>[^<]*<\/button>/,()=>aprBtn(aprNow()))+rmrCard();
};
const _rhApprove262 = rhApprove;
let aprWorking=false;
rhApprove = async function(){
  if(aprWorking)return;
  aprWorking=true;const scope=aprReset(),[y,m]=srMonth(),ym=ymOf(y,m);
  try{
    await aprLoad(true); if(scope!==aprScope()||ym!==ymOf(...srMonth()))return;
    if (!aprHeadCurrent())return toast("الاعتماد النهائي لرئيس القسم المعيّن أو مدير النظام فقط.");
    if(ym>=TODAY.slice(0,7))return toast("الاعتماد بعد نهاية الشهر");
    await aprMonLoad(ym,true); if(scope!==aprScope()||ym!==ymOf(...srMonth()))return;
    if(aprNow()==="closed")return toast("لا اعتماد جديد لهذا الشهر: معتمد سابقًا أو تاريخي");
    if(aprNow()!=="approve")return toast("تعذّر التحقق من أهلية هذا الشهر للاعتماد.");
    return await _rhApprove262.apply(this,arguments);
  }finally{aprWorking=false;APR.mon.delete(ym);if(scope===aprScope()&&S.view==="rewards"&&$("#drawer").hidden)render();}
};

/* ---------- v263: بطاقة «أشهر تحتاج مراجعة» للمديرين فقط (قراءة reward_month_review، وتحديث الحالة والملاحظة عبر reward_month_review_set) ----------
   لا تنشئ أي سجل مالي: الخادم يغيّر الحالة والملاحظة لشهر موجود في السجل فقط. تختفي بصمت عند غياب الجدول (قبل B2) أو خلوّه أو لغير المدير. */
const RMR = { rows:null, busy:false };
async function rmrLoad(){
  if (RMR.busy) return; RMR.busy = true;
  let r = null; try { r = await sb.from("reward_month_review").select("month,dept,status,note,reviewed_by,reviewed_at").order("month", { ascending:true }); } catch (e) { r = { error:e }; }
  RMR.busy = false; RMR.rows = r && !r.error ? rmrRows(r.data) : [];
  if (RMR.rows.length && S.view === "rewards" && $("#drawer").hidden) render();
}
function rmrCard(){
  if (!aprMgr()) return "";
  if (RMR.rows === null) { rmrLoad(); return ""; }
  if (!RMR.rows.length) return "";
  return `<div class="panel rmr" data-rmr><h3>أشهر تحتاج مراجعة</h3><div class="list">${RMR.rows.map(r => { const [l, c] = RMR_ST[r.status];
    return `<div class="li"><span class="t"><b>${esc(monLabel(r.month))}</b> <span class="chip ${esc(c)}">${esc(l)}</span>${r.note ? `<span class="s"> ${esc(r.note)}</span>` : ""}${r.reviewed_at ? `<span class="s"> · راجعه ${esc(pname(r.reviewed_by))} ${fmtTime(r.reviewed_at)}</span>` : ""}</span><button type="button" class="btn" data-rmredit="${esc(r.month)}">تحديث</button></div>`; }).join("")}</div></div>`;
}
function rmrForm(month){ const r = (RMR.rows || []).find(x => x.month === month); if (!r) return;
  openDrawer(`مراجعة ${monLabel(r.month)}`, `${fld("rmr-st", "الحالة", `<select class="f" id="rmr-st">${Object.entries(RMR_ST).map(([k, v]) => `<option value="${k}"${k === r.status ? " selected" : ""}>${esc(v[0])}</option>`).join("")}</select>`)}
    ${fld("rmr-note", "ملاحظة المراجعة", `<textarea class="f" id="rmr-note" rows="4" maxlength="1000">${esc(r.note || "")}</textarea>`, "تُسجَّل الحالة والملاحظة واسم المراجِع والوقت فقط؛ لا يُنشأ كشف ولا اعتماد ولا مبلغ.")}`,
    `<button class="btn btn-ghost" data-close>إلغاء</button><button class="btn btn-primary" type="button" data-rmrsave="${esc(r.month)}">حفظ</button>`); }
async function rmrSave(month, btn){
  const st = $("#rmr-st")?.value, note = $("#rmr-note")?.value || "", bad = rmrNoteErr(note);
  if (!RMR_ST[st]) return toast("اختر الحالة"); if (bad) { $("#rmr-note")?.focus(); return toast(bad); }
  if (btn) btn.disabled = true;
  const { error } = await sb.rpc("reward_month_review_set", { p_month:month, p_status:st, p_note:note.trim() });
  if (btn) btn.disabled = false; if (error) return writeFail(error);
  RMR.rows = null; closeDrawer(); await rmrLoad(); render(); toast("حُفظت مراجعة الشهر");
}
document.addEventListener("click", ev => { const t = ev.target.closest("[data-rmredit],[data-rmrsave]"); if (!t) return;
  if (t.dataset.rmredit) return rmrForm(t.dataset.rmredit);
  if (t.dataset.rmrsave) return rmrSave(t.dataset.rmrsave, t); });
