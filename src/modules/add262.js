/* ================= v262: زر الاعتماد النهائي للمكافآت للمخوّل فقط (طلب المالك). الحماية الفعلية تبقى في الخادم (reward_approve) =================
   - المخوّل يُسأل عنه الخادم: reward_can_approve (مدير مخوّل، أو حامل مفتاح reward_approve بدور مدير/محرر). عند غياب الدالة (PGRST202، قبل B2)
     تُطبَّق قاعدة المالك في الواجهة: المدير فقط (مدير القسم، أو المدير العام بقسم عرض محدد)، والمحرر يرى «مراجعة الكشف».
   - الشهر الجاري أو القادم بتوقيت الكويت: الزر معطّل بنص «الاعتماد بعد نهاية الشهر»؛ إعداد الكشف ومراجعته متاحان كما هما.
   - v263: بعد B2 الجديدة يُسأل الخادم عن الشهر المعروض reward_can_approve({p_month}) (false للجاري والتاريخي والمقفل)، مع الرجوع للنسخة بلا معامل
     ثم لقاعدة المدير عند PGRST202. وبطاقة «أشهر تحتاج مراجعة» للمديرين من reward_month_review.
   - من يكتب ولا يملك الاعتماد (المحرر) يرى «مراجعة الكشف» لا «اعتماد»؛ والمطّلع لا يرى شيئًا (كما كان). */
/*APR-PURE*/
const aprMissing = e => !!e && (e.code === "PGRST202" || e.status === 404 || /Could not find the function/i.test(e.message || ""));
/* cap: undefined = الخادم بلا الدالة (قاعدة الواجهة: المدير mgr فقط)، null/false = غير مخوّل، true = مخوّل. today = يوم الكويت yyyy-mm-dd */
function aprState(o){
  const can = o.cap === undefined ? !!o.mgr : !!o.cap;
  if (!can) return o.canWrite ? "review" : "none";
  if (!o.loaded) return "none";
  if (String(o.ym) >= String(o.today).slice(0, 7)) return "wait";
  /* v263: بعد B2 الجديدة يحسم الخادم الشهر نفسه (reward_can_approve(p_month)): mon = true يُعتمد، false مقفل أو تاريخي،
     "pending" لم يصل الرد بعد، undefined الدالة بالمعامل غائبة (الصفة وحدها تكفي) */
  if (o.cap !== undefined && o.mon === "pending") return "none";
  if (o.cap !== undefined && o.mon === false) return "closed";
  return "approve";
}
function aprBtn(st){
  if (st === "approve") return `<button class="btn btn-ok" type="button" data-rhapprove>✓ اعتماد الكشف وتوزيعه على البنوك</button>`;
  if (st === "wait") return `<button class="btn" type="button" disabled aria-disabled="true" data-aprwait title="يُعتمد الكشف بعد انتهاء الشهر؛ إعداد الكشف ومراجعته متاحان الآن">الاعتماد بعد نهاية الشهر</button>`;
  if (st === "closed") return `<span class="chip" data-aprclosed title="الخادم لا يقبل اعتماد هذا الشهر: مقفل (معتمد سابقًا) أو تاريخي">لا اعتماد لهذا الشهر (مقفل أو تاريخي)</span>`;
  if (st === "review") return `<span class="chip" data-aprreview title="الاعتماد النهائي للمدير المخوّل">مراجعة الكشف</span>`;
  return "";
}
/* يحسم الصفة من رد reward_can_approve: cap = undefined عند غياب الدالة */
function aprFrom(r){
  if (r && !r.error) return r.data === true ? true : null;
  if (r && aprMissing(r.error)) return undefined;
  return null;   /* رفض أو خطأ غير محسوم: لا يُعرض الاعتماد (الأصل الحجب) */
}
/* رد الشهر: true/false من الخادم، undefined عند غياب الدالة بالمعامل (PGRST202)، وأي خطأ آخر = false (حجب) */
function aprMonFrom(r){
  if (r && !r.error) return r.data === true;
  if (r && aprMissing(r.error)) return undefined;
  return false;
}
/* سجل «أشهر تحتاج مراجعة» (reward_month_review): حالات وتسميات، وتحقق الملاحظة كما في الخادم (5 إلى 1000 حرف) */
const RMR_ST = { missing:["مفقود", "bad"], under_review:["قيد المراجعة", "warn"], reviewed:["تمت المراجعة", "ok"] };
function rmrNoteErr(note){ const n = String(note ?? ""); return n.trim().length < 5 ? "اكتب ملاحظة المراجعة (5 أحرف على الأقل)" : n.length > 1000 ? "الملاحظة أطول من 1000 حرف" : ""; }
function rmrRows(data){ return (Array.isArray(data) ? data : []).filter(r => r && /^\d{4}-(0[1-9]|1[0-2])$/.test(r.month) && RMR_ST[r.status]).sort((a, b) => a.month < b.month ? -1 : 1); }
/*/APR-PURE*/
const APR = { cap:undefined, loaded:false, busy:null, mon:new Map(), monBusy:new Set() };
function aprLoad(){
  if (APR.busy) return APR.busy;
  APR.busy = (async () => {
    let r = null;
    try { r = await sb.rpc("reward_can_approve"); } catch (e) { r = { error:e }; }
    APR.cap = aprFrom(r); APR.loaded = true; APR.busy = null;
    if (S.view === "rewards" && $("#drawer").hidden) render();
  })();
  return APR.busy;
}
/* الشهر المعروض: يُسأل الخادم فقط لمن له الصفة ولشهر منتهٍ (لا نداء لغير المخوّل ولا للشهر الجاري) */
async function aprMonLoad(ym){
  if (APR.mon.has(ym) || APR.monBusy.has(ym)) return; APR.monBusy.add(ym);
  let r = null; try { r = await sb.rpc("reward_can_approve", { p_month:ym }); } catch (e) { r = { error:e }; }
  APR.mon.set(ym, aprMonFrom(r)); APR.monBusy.delete(ym);
  if (S.view === "rewards" && $("#drawer").hidden) render();
}
const aprMonNeeded = ym => APR.loaded && APR.cap === true && ym < TODAY.slice(0, 7);
/* قبل B2: المدير فقط، والمدير العام (كل الإدارة) بشرط قسم عرض محدد */
const aprMgr = () => !!S.admin && !(typeof needsDeptChoice === "function" && needsDeptChoice());
const aprNow = () => { const [y, m] = srMonth(), ym = ymOf(y, m);
  return aprState({ cap:APR.cap, loaded:APR.loaded, canWrite:S.canWrite, mgr:aprMgr(), ym, today:TODAY, mon:aprMonNeeded(ym) ? (APR.mon.has(ym) ? APR.mon.get(ym) : "pending") : undefined }); };
const _vRewards262 = vRewards;
vRewards = function(){ let h = _vRewards262();
  if (!APR.loaded && !APR.busy) aprLoad();
  const [y, m] = srMonth(), ym = ymOf(y, m); if (aprMonNeeded(ym) && !APR.mon.has(ym)) aprMonLoad(ym);
  return h.replace(/<button class="btn btn-ok" type="button" data-rhapprove>[^<]*<\/button>/, () => aprBtn(aprNow())) + rmrCard(); };
const _rhApprove262 = rhApprove;
rhApprove = async function(){
  if (!APR.loaded) await aprLoad();
  const [y, m] = srMonth(), ym = ymOf(y, m); if (aprMonNeeded(ym) && !APR.mon.has(ym)) await aprMonLoad(ym);
  const st = aprNow();
  if (st === "wait") return toast("الاعتماد بعد نهاية الشهر");
  if (st === "closed") return toast("لا اعتماد لهذا الشهر: مقفل أو تاريخي");
  if (st !== "approve") return toast("الاعتماد النهائي للمدير المخوّل");
  try { return await _rhApprove262.apply(this, arguments); } finally { APR.mon.delete(ym); }   /* بعد الاعتماد يُقفل الشهر: يُسأل الخادم من جديد */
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
