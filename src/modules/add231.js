/* ================= v231: «صندوق عملي» و«الالتزامات والاستحقاقات» =================
   1) صندوق العمل الشخصي (myinbox): يجمع ما ينتظر المستخدم الحالي من البيانات المحمّلة أصلًا في الصفحة (لا جلب جديد ولا منطق مكرر):
      مهامه المفتوحة، طلبات المنسقين الجديدة، طلبات تحديث بيانات البوابة، طلبات إلغاء سجلات الخطب (للمدير)، تصاريح تنتظر إصداره،
      حجوزات بلا قرار، والإشارات إليه في التعليقات. كل بند بأولويته ومهلته، وإجراء سريع يستدعي دالة الإجراء الموجودة، وزر «فتح».
   2) مركز الالتزامات (oblig): المصدر الوحيد دالة الخادم obligations_list() بصلاحيات المستدعي، بقواعد ثابتة لا ذكاء اصطناعي.
      انتهاء الموعد لا يُعدّ تنفيذًا: البند يبقى «متأخرًا» حتى يظهر دليل التنفيذ في البيانات. عرض زمني: متأخر / هذا الأسبوع / هذا الشهر.
   المدخلان: زرّان في القائمة بعدّاد، وفي لوحة الأوامر. */

/* ---------- قواعد الترتيب (دوال نقية، تُختبر في tools/tests/inbox-obligations.test.js) ---------- */
const ibDays = (a, b) => Math.round((Date.parse(String(b).slice(0, 10)) - Date.parse(String(a).slice(0, 10))) / 864e5);
const IB_BASE = { sc:3, permit:3, req:2, pupd:2, task:2, mention:1, bk:1 };
/* إلحاح المهلة: متأخر 3، اليوم 2، خلال 3 أيام 1 */
const ibUrg = (due, today) => { if (!due) return 0; const d = ibDays(today, due); return d < 0 ? 3 : d === 0 ? 2 : d <= 3 ? 1 : 0; };
const ibScore = (x, today) => (x.base ?? IB_BASE[x.k] ?? 1) + ibUrg(x.due, today);
const ibSort = (L, today) => [...L].sort((a, b) => ibScore(b, today) - ibScore(a, today) || String(a.due || "9").localeCompare(String(b.due || "9")) || String(a.at || "").localeCompare(String(b.at || "")));
const obBucket = (due, today) => { if (!due) return "month"; const d = ibDays(today, due); return d < 0 ? "late" : d <= 7 ? "week" : "month"; };
const OB_B = [["late", "متأخر", "bad"], ["week", "هذا الأسبوع", "warn"], ["month", "هذا الشهر", "gold"]];
/* ---------- نهاية الدوال النقية ---------- */

const WB = { tried:{} };
const ibAdd3 = d => d ? new Date(Date.parse(String(d).slice(0, 10)) + 3 * 864e5).toISOString().slice(0, 10) : "";
/* تحميل لمرة واحدة لما لا يُحمَّل عند الدخول (طلبات التحديث وطلبات إلغاء الخطب) ثم إعادة الرسم إن كانت الصفحة مفتوحة */
function ibOnce(k, fn){ if (WB.tried[k] || typeof fn !== "function") return; WB.tried[k] = true;
  Promise.resolve(fn()).then(() => { ibBadges(true); if (S.view === "myinbox" && $("#drawer").hidden) render(); }).catch(() => {}); }
function ibCollect(){
  const me = S.me?.id, L = []; if (!me) return L;
  const add = o => L.push({ base:IB_BASE[o.k] ?? 1, ...o, key:`${o.k}:${o.id}` });
  /* 1) مهامي المفتوحة: الخطوة التالية بنفس دالة المهام (taskSave) */
  for (const t of S.tasks || []) {
    if (t.assignee === me && TK_OPEN.includes(t.status)) {
      const nx = t.status === "جديدة" ? ["تم الاستلام", "استلمت"] : t.status === "تم الاستلام" ? ["قيد التنفيذ", "بدأت التنفيذ"] : [true, "تم الإنجاز"];
      add({ k:"task", id:t.id, t:t.title, s:[t.no ? `م-${t.no}` : "", t.status, t.assigner && t.assigner !== me ? `من ${pname(t.assigner)}` : ""], due:t.due, at:t.created_at,
        base:IB_BASE.task + (t.prio === "عالية" ? 1 : 0), open:() => taskForm(t.id) });
    } else if (tkMgr() && t.waiting === "mgr" && TK_OPEN.includes(t.status) && t.assignee !== me)
      add({ k:"task", id:t.id, t:t.title, s:[t.no ? `م-${t.no}` : "", "بانتظار ردك", pname(t.assignee)], due:t.due, at:t.updated_at || t.created_at, base:3, open:() => taskForm(t.id) });
  }
  /* 2) طلبات المنسقين الجديدة (القسم الحالي بحسب RLS): تأكيد الاستلام بدالة rqAck */
  if (S.canWrite) for (const r of S.reqs || []) if ((r.status || "جديد") === "جديد")
    add({ k:"req", id:r.id, t:r.data?.subj || r.data?.org || r.data?.comm || "طلب منسق", s:[r.no ? `ط-${r.no}` : "", r.data?.comm || "", r.data?.coord || ""], due:ibAdd3(r.created_at), at:r.created_at,
      open:() => openLink("req:" + r.id) });
  /* 3) طلبات تحديث بيانات البوابة: القرار في تبويب «تحديث البيانات» (سبب الرفض وتأكيده هناك) */
  if (S.canWrite && typeof puCan === "function" && puCan()) { if (!S.pupd) ibOnce("pupd", typeof puLoad === "function" ? puLoad : null);
    for (const q of S.pupd || []) if (q.status === "pending")
      add({ k:"pupd", id:q.id, t:`تحديث بيانات ${q.new?.name || q.name || ""}`.trim(), s:[q.comm || "", "بانتظار الموافقة"], due:ibAdd3(q.created_at), at:q.created_at, open:ibPupd }); }
  /* 4) طلبات إلغاء سجلات الخطب: قرار المدير بنافذة الاعتماد نفسها (scOpen) مع تحديد الطلب */
  if (S.admin && typeof SC !== "undefined") { if (!SC.loaded) ibOnce("sc", typeof scLoad === "function" ? scLoad : null);
    for (const c of SC.list || []) add({ k:"sc", id:c.id, t:`إلغاء سجل خطبة ${c.snapshot?.name || ""}`.trim(), s:[c.snapshot?.fri ? `جمعة ${fmt(c.snapshot.fri)}` : "", (c.reason || "").slice(0, 60)], due:ibAdd3(c.requested_at), at:c.requested_at,
      open:() => ibSc(c.id) }); }
  /* 5) تصاريح تنتظر إصداري: تفويضاتي (grantUse)، وموافقات مسجلة بلا تصريح لمن يملك الإصدار (زر wqTodo نفسه) */
  if (typeof myGrants === "function") for (const g of myGrants())
    add({ k:"permit", id:g.id, t:g.preset?.sheikh ? `تصريح ${g.preset.sheikh}` : "تصريح فوّضك رئيس القسم بإصداره", s:[g.preset?.mosque || "", g.note || "", g.expires ? `التفويض حتى ${fmt(g.expires)}` : ""], due:g.expires, at:g.created_at,
      open:() => grantUse(g.id) });
  if (typeof canPermit === "function" && canPermit() && typeof wqTodo === "function") { let W = []; try { W = wqTodo().filter(x => x.k === 1); } catch (e) { W = []; }
    for (const x of W) add({ k:"permit", id:"wq" + x.w.id, t:String(x.w.subj || "").replace(/^بشأن\s*:?\s*/, "").slice(0, 90) || "موافقة بلا تصريح", s:[x.comm || "", x.w.no || "", "موافقة مسجلة بلا تصريح"], due:ibAdd3(wqDate(x.w)), at:wqDate(x.w),
      open:() => openLink("wq:" + x.w.id), qh:x.btn }); }
  /* 6) حجوزات قادمة بلا قرار (مبدئي / طلب بلا موافقة): نموذج الحجز نفسه للتأكيد أو الإلغاء */
  if (S.canWrite) for (const b of S.bks || []) if (["مبدئي", "طلب بلا موافقة"].includes(b.status) && b.day >= TODAY && (S.admin || b.created_by === me)) {
    /* v382: حجز البوابة يُحسم من طلبه (تفاصيل المنسق وزرّا التأكيد والاعتذار)، وغيره من نموذج الحجز */
    const rq = b.data?.src === "portal" && (S.reqs || []).find(r => String(r.no) === String(b.data.req)), run = () => openLink(rq ? "req:" + rq.id : "bk:" + b.id);
    add({ k:"bk", id:b.id, t:b.data?.title ? `حجز قاعة: ${b.data.title}` : "حجز قاعة", dl:"الموعد", one:true, s:[rq ? rqNo(rq) : "", b.data?.comm || "", rq?.data?.hall?.name || ((h => h ? `${h.venue} · ${h.name}` : "")(typeof HALLS !== "undefined" ? HALLS.find(h => h.id === b.hall) : null)), b.t_from ? `من ${t12(b.t_from)} إلى ${t12(b.t_to)}` : ""], due:b.day, at:b.created_at, open:run }); }
  /* 7) إشارات إليّ في التعليقات (إشعارات mention غير مقروءة) */
  for (const n of S.ntf || []) if (n.kind === "mention" && !n.read_at && !n.archived_at)
    add({ k:"mention", id:n.id, t:n.title || "ذكرك أحد الزملاء في تعليق", s:[(n.body || "").slice(0, 80)], due:"", at:n.created_at,
      open:() => { ntfRead([n.id]); if (n.link) openLink(n.link); } });
  return ibSort(L, TODAY);
}
/* الإجراءات السريعة: كلها تستدعي دوال الإجراء الأصلية بعد فتح نموذجها حتى تقرأ حقوله كما لو ضغط المستخدم الزر */
/* حذف الاستفسار الوارد الذي لا يحتاج إجراء: قرار صريح، والبيانات المرتبطة لا تُحذف. */
const IB_DISCARD_BUSY = new Set();
function ibCanDiscard(r){
  const d=r?.data;
  return !!(r?.id && d && d.src === "portal" && d.kind === "استفسار" && ["جديد","قيد المراجعة"].includes(r.status)
    && !d.doc && !d.act_ref && !d.renew_of && !d.done && !d.edit && !d.hall
    && !(d.acts || []).length && !(d.permits || []).length && !(r.files || []).length);
}
function ibCanDiscardNow(r){ return S.canWrite && !!S.me?.id && ibCanDiscard(r); }
function ibDiscardCaches(r){
  const id=String(r.id), ref="ط-"+(r.no||id.slice(0,8));
  const radar=x=>x.kind === "coord_request" && x.view === "inbox" && String(x.ref) === id;
  const oblig=x=>x.kind === "request_reply" && x.view === "inbox" && String(x.ref) === ref;
  const tx=x=>String(x.ref) === "rq:"+id;
  S.reqs=(S.reqs||[]).filter(x=>String(x.id)!==id);
  if(Array.isArray(S.pin)) S.pin=S.pin.filter(x=>!(x.k==="request" && String(x.id)===id));
  if(typeof OB==="object"){ if(Array.isArray(OB.all)) OB.all=OB.all.filter(x=>!oblig(x));OB.list=(OB.list||[]).filter(x=>!oblig(x));OB.at=0; }
  if(typeof RD==="object"){ RD.list=(RD.list||[]).filter(x=>!radar(x));RD.at=0; }
  if(typeof RD2==="object"){ RD2.all=(RD2.all||[]).filter(x=>!radar(x));RD2.stats=null; }
  if(typeof TX==="object"){ TX.all=(TX.all||[]).filter(x=>!tx(x));TX.list=(TX.list||[]).filter(x=>!tx(x));TX.at=0; }
  if(typeof AK==="object") AK.at=0;
}
async function ibDiscardRequest(id,t){
  const r=(S.reqs||[]).find(x=>String(x.id)===String(id));
  if(!ibCanDiscardNow(r)||IB_DISCARD_BUSY.has(id)) return;
  const scope=reqAccountScope();
  IB_DISCARD_BUSY.add(id);t.disabled=true;
  try{
    if(!(await uiConfirm("يحذف هذا الاستفسار من الطلبات وقوائم العمل." + (String(r.data?.reply || "").trim() ? " وسيُحذف الرد المسجّل معه." : "") + " استخدمه فقط للدعوة أو الرسالة التي لا تحتاج إجراء.", {title:"حذف الاستفسار "+rqNo(r)+" نهائيًا؟",ok:"حذف نهائي",danger:true})))return;
    if(reqAccountScope()!==scope || !(S.reqs||[]).some(x=>x===r) || !ibCanDiscardNow(r))return;
    const {data,error}=await rqDeleteInquiry(r);
    if(reqAccountScope()!==scope)return;
    if(error)return writeFail(error);
    if(String(data?.id)!==String(r.id))return toast("لم يُحذف الاستفسار. قد يكون تغيّر أو ليست لديك صلاحية حذفه.");
    ibDiscardCaches(r);
    if(S.form?.kind==="req"&&S.form.id===r.id)closeDrawer();
    render();ibBadges(true);
    if(typeof pinBadge==="function")pinBadge();
    toast("حُذف الاستفسار من الطلبات وقوائم العمل.");
  }catch(e){ if(reqAccountScope()===scope)writeFail(e); }
  finally{ IB_DISCARD_BUSY.delete(id);if(t.isConnected)t.disabled=false; }
}
function ibPupd(){ S.f.pvt = "upd"; go("portal"); }
async function ibSc(id){ await scOpen(); const cb = document.querySelector(`[data-scsel="${id}"]`); if (cb) { cb.checked = true; cb.closest("tr")?.classList.add("ib-hl"); cb.scrollIntoView({ block:"center" }); } }

const ibDue = (d, today) => { if (!d) return ""; const n = ibDays(today, d); return n < 0 ? `متأخر ${arCount(-n, "يوم", { acc:1 })}` : n === 0 ? "اليوم" : n === 1 ? "غدًا" : `خلال ${arCount(n, "يوم", { acc:1 })}`; };
const ibCls = (d, today) => { const u = ibUrg(d, today); return u === 3 ? "bad" : u === 2 ? "warn" : u === 1 ? "gold" : ""; };
TITLES.myinbox = "صندوق عملي";
const IB_PRIVATE = {scope:"", rows:new Set(), loaded:false, busy:false, error:false, changed:false, version:0, writes:new Set(), finished:false};
const ibFollowupKey = r => JSON.stringify([String(r.id),String(r.data?.owner?.at || "")]);
function ibPrivateLists(assigned, tasks, user, rows){
  const pending=[], finished=[];
  for (const r of assigned) (rows.has(ibFollowupKey(r)) ? finished : pending).push(r);
  return {pending, finished, tasks:tasks.filter(t=>t.assignee===user && TK_OPEN.includes(t.status))};
}
function ibPrivateScope(){
  const scope=reqAccountScope();
  if (scope===IB_PRIVATE.scope) return scope;
  Object.assign(IB_PRIVATE,{scope, rows:new Set(), loaded:false, busy:false, error:false, changed:false, finished:false});
  IB_PRIVATE.version++;
  return scope;
}
function ibPrivateEnsure(force=false){
  const scope=ibPrivateScope();
  if (!scope || IB_PRIVATE.busy || IB_PRIVATE.loaded && !force) return;
  const user=S.me.id, dept=jlSec(), version=IB_PRIVATE.version;
  IB_PRIVATE.busy=true;
  sbAll("personal_work_followup",{select:"request_key",key:"request_key",filter:q=>q.eq("user_id",user).eq("dept",dept)})
    .then(r=>{
      if (reqAccountScope()!==scope || version!==IB_PRIVATE.version) return;
      IB_PRIVATE.error=!!r.error || r.complete===false;
      if(!IB_PRIVATE.error&&!IB_PRIVATE.changed)IB_PRIVATE.rows=new Set((r.data||[]).map(x=>x.request_key));
    })
    .catch(()=>{ if(reqAccountScope()===scope && version===IB_PRIVATE.version)IB_PRIVATE.error=true; })
    .finally(()=>{
      if(reqAccountScope()!==scope || version!==IB_PRIVATE.version)return;
      IB_PRIVATE.busy=false; IB_PRIVATE.loaded=true;
      ibBadges(true);
      if(S.view==="myinbox" && $("#drawer").hidden)render();
    });
}
function ibPrivateNow(){
  ibPrivateScope();
  return ibPrivateLists(rq340Tasks(),S.tasks||[],S.me?.id,IB_PRIVATE.rows);
}
async function ibPrivateFinish(id,undo,button){
  const scope=ibPrivateScope(), user=S.me?.id, dept=jlSec();
  const request=rq340Tasks().find(r=>String(r.id)===id);
  if (!scope || !request || !IB_PRIVATE.loaded || IB_PRIVATE.error) return toast("تعذّر تحديد المتابعة الشخصية. حدّث صندوقك.");
  const key=ibFollowupKey(request), busy=scope+key;
  if (IB_PRIVATE.writes.has(busy) || IB_PRIVATE.rows.has(key)!==undo) return;
  IB_PRIVATE.writes.add(busy); button.disabled=true;
  try{
    const result=await ibSaveFollowup(user,dept,key,undo);
    if(reqAccountScope()!==scope || IB_PRIVATE.scope!==scope)return;
    if(result.error)return toast("تعذّر حفظ المتابعة. الطلب لم يتغير.");
    if(undo)IB_PRIVATE.rows.delete(key);else IB_PRIVATE.rows.add(key);
    IB_PRIVATE.changed=true;
    toast(undo ? "أُعيد إلى صندوقك" : "أُنهيت متابعتك، والطلب لم يتغير");
    ibBadges(true); if(S.view==="myinbox")render();
  }catch(e){ if(reqAccountScope()===scope)toast("تعذّر حفظ المتابعة. الطلب لم يتغير."); }
  finally{IB_PRIVATE.writes.delete(busy);if(button.isConnected)button.disabled=false;}
}
const ibPrivateReqCard = (r,done,available) => `<article class="ib-row">
  <div class="ib-main"><div class="ib-top"><span class="ib-kind">${esc(r.data?.kind || "طلب مسند")}</span><span class="chip">${esc(rqNo(r))}</span></div>
    <b>${esc(r.data?.subj || "متابعة طلب منسق")}</b></div>
  <div class="ib-acts"><button type="button" class="btn btn-ghost" data-ibprivateopen="${esc(String(r.id))}">فتح الطلب</button>
  ${available ? (done ? `<button type="button" class="btn btn-ghost" data-ibprivateundo="${esc(String(r.id))}">إعادة إلى صندوقي</button>`
    : `<button type="button" class="btn btn-primary" data-ibprivatefinish="${esc(String(r.id))}">إنهاء متابعتي</button>`) : ""}</div></article>`;
/* قرارات تنتظر المستخدم نفسه (رئيس القسم): كل وحدة تضيف بنودها بـ hookOn("ibDecisions", L => […L, { k, t, s, at, go }]). كانت تُجمع في قائمة لا تُعرض منذ صار الصندوق للمسند وحده */
const ibDecisions = () => hookPipe("ibDecisions", () => []);
/* v713 (أمر يوسف 25/12/2026): صندوق واحد. ما جمعه ibCollect لكل القسم (طلبات جديدة، تصاريح، حجوزات، تحديثات البوابة) يظهر هنا بعد المسند إلى الموظف، بلا تكرار */
const IB_K = { task:"مهمة", req:"طلب منسق", pupd:"تحديث بيانات", sc:"إلغاء سجل خطبة", permit:"تصريح", bk:"حجز قاعة", mention:"إشارة إليك" };
function ibDeptRows(own){ const mine = new Set([...own.tasks.map(t => "task:" + t.id), ...own.pending.map(r => "req:" + r.id), ...own.finished.map(r => "req:" + r.id)]);
  try { return ibCollect().filter(x => !mine.has(x.key)); } catch (e) { logErr("ib:dept", e); return []; } }
const ibDeptCard = x => `<article class="ib-row ${esc(ibCls(x.due, TODAY))}"><div class="ib-main"><div class="ib-top"><span class="ib-kind">${esc(IB_K[x.k] || "")}</span>${x.due ? `<span class="chip ${esc(ibCls(x.due, TODAY))}">${esc(ibDue(x.due, TODAY))}</span>` : ""}</div><b>${esc(x.t || "")}</b><span class="s">${esc((x.s || []).filter(Boolean).join(" · "))}</span></div>
  <div class="ib-acts"><button type="button" class="btn btn-primary" data-ibgo="${esc(x.key)}">فتح</button></div></article>`;
const ibDecCard = d => `<article class="ib-row"><div class="ib-main"><div class="ib-top"><span class="ib-kind">${esc(d.k)}</span>${d.at ? `<span class="chip">${esc(fmt(String(d.at).slice(0, 10)))}</span>` : ""}</div><b>${esc(d.t)}</b><span class="s">${esc(d.s.filter(Boolean).join(" · "))}</span></div>
  <div class="ib-acts"><button type="button" class="btn btn-primary" data-go="${esc(d.go)}">مراجعة وقرار</button></div></article>`;
function vMyInbox(){
  ibPrivateEnsure();
  const L=ibPrivateNow(), done=IB_PRIVATE.finished, dec=ibDecisions(), dept=ibDeptRows(L), count=L.pending.length+L.tasks.length+dec.length+dept.length, can=IB_PRIVATE.loaded && !IB_PRIVATE.error;
  const requestCards=(done ? L.finished : L.pending).map(r=>ibPrivateReqCard(r,done,can)).join("");
  const decCards=done ? "" : dec.map(ibDecCard).join("");
  const taskCards=done ? "" : L.tasks.map(t=>taskCard(t,false)).join("");
  const intro=`<div class="ib-head panel ib-private-head"><div><b>صندوق عملي · ${count ? esc(arCount(count, "معاملة")) : "لا شيء مفتوح"}</b><span class="s">كل ما ينتظر إجراء في مكان واحد، والمسند إليك أولًا. «إنهاء متابعتي» يخرجه من صندوقك وحده، ولا يغلق الطلب ولا يبلغ المنسق.</span></div>
    <button type="button" class="btn btn-ghost" data-go="inbox">طلبات المنسقين</button><button type="button" class="btn btn-ghost" data-ibprivateref>تحديث</button></div>
    <div class="seg"><button type="button" data-ibprivatetab="open" aria-pressed="${!done}" class="${done ? "" : "on"}">تحتاج مني إجراء</button><button type="button" data-ibprivatetab="done" aria-pressed="${done}" class="${done ? "on" : ""}">أنهيته في صندوقي</button></div>`;
  const note=IB_PRIVATE.error ? '<p class="err">تعذّر تحميل سجل المتابعة الشخصية؛ فتح الطلبات متاح.</p>' : IB_PRIVATE.busy ? '<p class="s">جارٍ تحميل المتابعة الشخصية…</p>' : "";
  const empty=done ? "لا متابعات منتهية في صندوقك" : "لا شيء ينتظر إجراء";
  return intro + note + (requestCards || taskCards || decCards || (!done && dept.length) ? (decCards ? '<h3>تنتظر قرارك</h3><div class="ib-list">'+decCards+'</div>' : "") + (taskCards ? '<h3>مهامي الوظيفية</h3><div class="ib-list">'+taskCards+'</div>' : "") +
    (requestCards ? '<h3>الطلبات المسندة إليّ</h3><div class="ib-list">'+requestCards+'</div>' : "") + (!done && dept.length ? '<h3>مفتوحة في القسم</h3><div class="ib-list">'+dept.map(ibDeptCard).join("")+'</div>' : "") : '<div class="panel ib-empty">'+esc(empty)+'</div>');
}
document.addEventListener("click",ev=>{
  const t=ev.target.closest?.("[data-ibprivateopen],[data-ibprivatefinish],[data-ibprivateundo],[data-ibprivatetab],[data-ibprivateref],[data-ibgo]");
  if(!t || S.view!=="myinbox")return;
  const D=t.dataset;
  if(D.ibgo)return void ibCollect().find(x=>x.key===D.ibgo)?.open();
  if(D.ibprivateref!==undefined){ IB_PRIVATE.changed=false; ibPrivateEnsure(true); return render(); }
  if(D.ibprivatetab){ IB_PRIVATE.finished=D.ibprivatetab==="done"; return render(); }
  if(D.ibprivateopen && rq340Tasks().some(r=>String(r.id)===D.ibprivateopen))return openNoticeRequest(D.ibprivateopen);
  if(D.ibprivatefinish || D.ibprivateundo)return ibPrivateFinish(D.ibprivatefinish || D.ibprivateundo,!!D.ibprivateundo,t);
});

/* ---------- مركز الالتزامات ---------- */
const OB = { list:[], loaded:false, busy:false, err:"", at:0, fk:"" };
const OB_K = { permit_expiry:"انتهاء التصاريح", approval_no_permit:"أنشطة معتمدة بلا تصريح", reward_month:"أشهر المكافآت", request_reply:"طلبات بلا رد", wq_no_follow:"كتب وثيقة بلا متابعة" };
async function obLoad(){ if (!OB.busy) { OB.busy = true;
  const { data, error } = await rpcList("obligations_list", null, ["kind", "ref"]); OB.busy = false; OB.loaded = true; OB.at = Date.now();
  OB.err = error ? rpcErr(error, "تعذّر تحميل الالتزامات الآن، وبقية الصفحات تعمل كالمعتاد") : "";
  if (!error) OB.list = [...(data || [])].sort((a, b) => String(a.due || "9").localeCompare(String(b.due || "9"))); }
  if ((OB.list || []).some(x => x.kind === "permit_expiry") && !S.permits.length) await loadPermits();
  OB.list = (OB.list || []).filter(x => { if (x.kind !== "permit_expiry") return true; const p = S.permits.find(y => y.no === x.ref); return !!p && staffPermit(p.act_id, p.until); }).map(noRenewTx);
  OB.all = OB.list.slice(); akObFilter(); }
function obEnsure(){ if (OB.busy || !S.me || (OB.loaded && Date.now() - OB.at < 3e5)) return;
  obLoad().then(() => { ibBadges(true); if (S.view === "oblig" && $("#drawer").hidden) render(); }); }
function obOpen(r){ if (!r) return; const ref = String(r.ref || "");
  if (r.kind === "permit_expiry") { const p = (S.permits || []).find(x => x.no === ref || x.id === ref); return p ? openLink("permit:" + p.id) : go("permits"); }
  if (r.kind === "wq_no_follow") { const w = (S.wq || []).find(x => x.no === ref || x.id === ref); return w ? openLink("wq:" + w.id) : go("watheqa"); }
  if (r.kind === "request_reply" && r.view === "inbox") { const q = (S.reqs || []).find(x => `ط-${x.no}` === ref || String(x.id).startsWith(ref)); return q ? openLink("req:" + q.id) : go("inbox"); }
  if (r.kind === "request_reply" && r.view === "portal") { S.f.pvt = /تحديث/.test(r.title) ? "upd" : "sign"; return go("portal"); }
  go(r.view || "home"); }
const obOwner = r => r.owner && typeof whoName === "function" && whoName(r.owner) !== "—" ? `${whoName(r.owner)} (${r.owner_label || ""})` : (r.owner_label || "");
TITLES.oblig = "الالتزامات والاستحقاقات";
function vOblig(){ if (OB.loaded) akObFilter(); obEnsure();
  if (!OB.loaded) return `<div class="loading">جارٍ حساب الالتزامات…</div>`;
  const L = OB.list.filter(r => !OB.fk || r.kind === OB.fk), kinds = [...new Set(OB.list.map(r => r.kind))];
  const card = (r, i) => `<article class="ob-card"${r._ak ? ` data-ak="${esc(r._ak)}"` : ""}>
      <div class="ob-top"><span class="ob-kind">${esc(OB_K[r.kind] || r.kind)}</span>${r._ak ? akTags(r._ak, "oblig") : ""}<span class="chip ${ibCls(r.due, TODAY) || "t1"} num">${esc(ibDue(r.due, TODAY))}</span></div>
      <h4>${esc(r.title)}</h4>
      <dl class="rd-dl"><dt>السبب</dt><dd>${esc(arFix(r.reason))}</dd><dt>الدليل</dt><dd>${/^\d{4}-\d{2}$/.test(r.ref || "") ? `الشهر ${esc(+r.ref.slice(5) + "/" + r.ref.slice(0, 4))}` : `<bdi class="num">${esc(r.ref || "")}</bdi>${r.ref_date ? ` · ${esc(fmt(r.ref_date))}` : ""}`}</dd><dt>الاستحقاق</dt><dd>${esc(fmt(r.due))}</dd><dt>المسؤول</dt><dd>${esc(obOwner(r))}</dd></dl>
      <div class="rd-act"><span>${esc(r.action || "")}</span><button type="button" class="btn ${S.canWrite ? "btn-primary" : ""}" data-obo="${OB.list.indexOf(r)}">${S.canWrite ? "معالجة" : "عرض"}</button></div></article>`;
  const cols = OB_B.map(([b, l, c]) => { const G = L.filter(r => obBucket(r.due, TODAY) === b);
    return `<section class="ob-col ${c}" aria-label="${l}"><div class="ob-ch"><span>${l}</span><b class="num">${G.length}</b></div>${G.map(card).join("") || `<div class="rd-none">لا شيء ${b === "late" ? "متأخر ✓" : "في هذه الفترة"}</div>`}</section>`; }).join("");
  return `<div class="toolbar ob-bar">
      <select class="f" id="obk" aria-label="نوع الالتزام" style="max-width:240px"><option value="">كل الأنواع (${OB.list.length})</option>${kinds.map(k => `<option value="${esc(k)}"${OB.fk === k ? " selected" : ""}>${esc(OB_K[k] || k)} (${OB.list.filter(r => r.kind === k).length})</option>`).join("")}</select>
      <button type="button" class="btn btn-ghost" data-obref>تحديث</button><button type="button" class="btn btn-ghost" data-go="myinbox">${ei("inbox")}صندوق عملي</button></div>
    ${OB.err ? `<div class="check warn">${esc(OB.err)}</div>` : ""}
    ${akMutedNote(OB.muted, "الالتزامات")}<div class="ob-grid">${cols}</div>
    ` + slaNoteOblig(); }

/* ---------- القائمة: زرّان بعدّاد بعد «الرئيسية» ---------- */
function ibNav(){ const nav = $("#nav"); if (!nav || nav.querySelector('[data-nav="myinbox"]')) return; const h = nav.querySelector('button[data-nav="home"]'); if (!h) return;
  h.insertAdjacentHTML("afterend", `<button data-nav="myinbox"><svg><use href="#i-inbox"/></svg><span>صندوق عملي</span></button><button data-nav="oblig" title="الالتزامات والاستحقاقات"><svg><use href="#i-hourglass"/></svg><span>الالتزامات</span></button>`); }
function ibBadge(v, n, title){ const b = document.querySelector(`#nav [data-nav="${v}"]`); if (!b) return; let s = b.querySelector(".nb");
  if (!n) { s?.remove(); return; } if (!s) { s = document.createElement("span"); s.className = "nb"; b.appendChild(s); } s.textContent = n; s.title = title; }
/* العدّاد يُحسب من البيانات المحمّلة؛ مرة كل 5 ثوانٍ على الأكثر خارج صفحة الصندوق حتى لا يثقل الرسم */
/* عدد «صندوق عملي»: واحد في الشارة واختصار الرئيسية والصندوق نفسه */
function ibCount(){ try { const L = ibPrivateNow(); return L.pending.length + L.tasks.length + ibDecisions().length + ibDeptRows(L).length; } catch (e) { logErr("ib:count", e); return 0; } }
function ibBadges(force){ if (!S.me) return; const now = Date.now(); if (!force && S.view !== "myinbox" && now - (WB.bAt || 0) < 5e3) return; WB.bAt = now;
  const n = ibCount(); ibBadge("myinbox", n, "بنود تنتظرك"); hfTileSet("myinbox", n, "warn"); ibBadge("oblig", OB.list.filter(r => r.due && ibDays(TODAY, r.due) < 0).length, "التزامات متأخرة"); }

pageOn("myinbox", { draw:() => vMyInbox() }); pageOn("oblig", { draw:() => vOblig() });
/* ARC-02: سجل hooks بدل الغلاف (_afterRender231) */
hookOn("afterRender:pre", function(v){ ibNav(); }, "add231:ar1:pre"), hookOn("afterRender:chain", function(v){ if (S.me && S.reqLoadedScope === reqAccountScope()) ibBadge("inbox", rq5Cnt("act"), "طلبات لم يُرد عليها"); if(S.me && S.reqLoadedScope===reqAccountScope())ibPrivateEnsure(); obEnsure(); ibBadges(); }, "add231:ar1");
hookOn("palAll", A0 => { const A = A0.filter(x => !(x.g === "الصفحات" && ["صندوق عملي", "الالتزامات والاستحقاقات"].includes(x.t))); /* بدل المدخل التلقائي من القائمة: وصف وكلمات بحث */
  A.unshift({ g:"الصفحات", t:"صندوق عملي", s:"كل ما ينتظرك مرتبًا بالأولوية", ic:"i-inbox", run:() => go("myinbox"), txt:"صندوق عملي المطلوب مني مهامي ينتظرني وارد اجراء إجراء" },
    { g:"الصفحات", t:"الالتزامات والاستحقاقات", s:"المتأخر وهذا الأسبوع وهذا الشهر", ic:"i-hourglass", run:() => go("oblig"), txt:"التزامات استحقاقات مواعيد متأخر انتهاء تصاريح مكافآت مهلة" });
  return A; }, "add231:_palAll231");
document.addEventListener("click", ev => { const t = ev.target.closest("[data-obo],[data-obref],[data-ibdiscard]"); if (!t) return; ev.preventDefault();
  const D = t.dataset;
  if (D.ibdiscard !== undefined) return void ibDiscardRequest(D.ibdiscard,t);
  if (D.obo !== undefined) return obOpen(OB.list[+D.obo]);
  OB.at = 0; obLoad().then(() => { ibBadges(true); render(); }); });
document.addEventListener("change", ev => { if (ev.target.id === "obk") { OB.fk = ev.target.value; render(); } });
