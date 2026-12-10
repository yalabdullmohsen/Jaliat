/* ================= v262: زر الاعتماد النهائي للمكافآت للمخوّل فقط (طلب المالك). الحماية الفعلية تبقى في الخادم (reward_approve) =================
   - المخوّل يُسأل عنه الخادم: reward_can_approve (مدير مخوّل، أو حامل مفتاح reward_approve بدور مدير/محرر). عند غياب الدالة (PGRST202، قبل B2)
     تُطبَّق قاعدة المالك في الواجهة: المدير فقط (مدير القسم، أو المدير العام بقسم عرض محدد)، والمحرر يرى «مراجعة الكشف».
   - الشهر الجاري أو القادم بتوقيت الكويت: الزر معطّل بنص «الاعتماد بعد نهاية الشهر»؛ إعداد الكشف ومراجعته متاحان كما هما.
   - من يكتب ولا يملك الاعتماد (المحرر) يرى «مراجعة الكشف» لا «اعتماد»؛ والمطّلع لا يرى شيئًا (كما كان). */
/*APR-PURE*/
const aprMissing = e => !!e && (e.code === "PGRST202" || e.status === 404 || /Could not find the function/i.test(e.message || ""));
/* cap: undefined = الخادم بلا الدالة (قاعدة الواجهة: المدير mgr فقط)، null/false = غير مخوّل، true = مخوّل. today = يوم الكويت yyyy-mm-dd */
function aprState(o){
  const can = o.cap === undefined ? !!o.mgr : !!o.cap;
  if (!can) return o.canWrite ? "review" : "none";
  if (!o.loaded) return "none";
  return String(o.ym) < String(o.today).slice(0, 7) ? "approve" : "wait";
}
function aprBtn(st){
  if (st === "approve") return `<button class="btn btn-ok" type="button" data-rhapprove>✓ اعتماد الكشف وتوزيعه على البنوك</button>`;
  if (st === "wait") return `<button class="btn" type="button" disabled aria-disabled="true" data-aprwait title="يُعتمد الكشف بعد انتهاء الشهر؛ إعداد الكشف ومراجعته متاحان الآن">الاعتماد بعد نهاية الشهر</button>`;
  if (st === "review") return `<span class="chip" data-aprreview title="الاعتماد النهائي للمدير المخوّل">مراجعة الكشف</span>`;
  return "";
}
/* يحسم الصفة من رد reward_can_approve: cap = undefined عند غياب الدالة */
function aprFrom(r){
  if (r && !r.error) return r.data === true ? true : null;
  if (r && aprMissing(r.error)) return undefined;
  return null;   /* رفض أو خطأ غير محسوم: لا يُعرض الاعتماد (الأصل الحجب) */
}
/*/APR-PURE*/
const APR = { cap:undefined, loaded:false, busy:null };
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
/* قبل B2: المدير فقط، والمدير العام (كل الإدارة) بشرط قسم عرض محدد */
const aprMgr = () => !!S.admin && !(typeof needsDeptChoice === "function" && needsDeptChoice());
const aprNow = () => { const [y, m] = srMonth(); return aprState({ cap:APR.cap, loaded:APR.loaded, canWrite:S.canWrite, mgr:aprMgr(), ym:ymOf(y, m), today:TODAY }); };
const _vRewards262 = vRewards;
vRewards = function(){ let h = _vRewards262();
  if (!APR.loaded && !APR.busy) aprLoad();
  return h.replace(/<button class="btn btn-ok" type="button" data-rhapprove>[^<]*<\/button>/, () => aprBtn(aprNow())); };
const _rhApprove262 = rhApprove;
rhApprove = async function(){
  if (!APR.loaded) await aprLoad();
  const st = aprNow();
  if (st === "wait") return toast("الاعتماد بعد نهاية الشهر");
  if (st !== "approve") return toast("الاعتماد النهائي للمدير المخوّل");
  return _rhApprove262.apply(this, arguments); };
