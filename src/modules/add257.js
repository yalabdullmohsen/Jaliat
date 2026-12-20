/* ================= v257: توافق الواجهة مع حزمة الترحيلات الأمنية ENJAZ-FINAL-SECURITY (01..13 و09b المحروس) =================
   تعمل قبل تطبيق الحزمة وبعده، وتكتشف وجود كل دالة بالنداء نفسه (PGRST202 = غير موجودة ⇒ المسار القديم):
   - المبالغ: صلاحية مستقلة (reward_can_amount: مدير القسم أو reward_amount_view). من لا يملكها يرى «محجوب»؛ قبل الحزمة: القاعدة القديمة.
   - الخطب بعد 09b: لا قراءة لعمود amount ولا إرساله في الكتابة (الخادم يضع المبلغ)، والمبالغ للمخولين عبر sermon_amounts،
     ولا إعادة تسعير جماعية للسجلات؛ فروق القيم تحتاج مراجعة. قاعدة عامة في sb.from("sermons") لا إصلاح لكل موضع.
   - نسخ القسم: التنزيل عبر dept_backup_get (للمدير، مسجَّل)، وإلا المسار القديم.
   - مدير الإدارة العامة بلا قسم عرض: لا قسم افتراضي في المسارات الحساسة ⇒ تنبيه واضح واختيار القسم، وأي رفض «حدّد القسم» يفتح الاختيار.
   - توزيع الموظفين على الأقسام: لمدير الإدارة العامة (admin + all) فقط، بلا خيار «كل الإدارة» (يُمنح بقرار المالك مباشرة).
   - backup_status/backup_get وsettings_set/settings_del عبر add250 (مع رجوعها للمسار القديم). ================= */
const PKG = { canAmt:null, p09b:false, probed:false, legacy:false, generation:0 }; window.__pkg257 = PKG;
const pkgMissing = e => !!e && (e.code === "PGRST202" || e.status === 404 || /Could not find the function/i.test(e.message || ""));
const SR_COLS = "id,fri,kh_id,who,name,pid,note,updated_at,updated_by,src,dept";
/*PKG-PURE*/
function pkgStripAmt(rows, on){ if (!on) return rows; const f = r => { if (r && typeof r === "object" && !Array.isArray(r) && "amount" in r) { const { amount, ...x } = r; return x; } return r; };
  return Array.isArray(rows) ? rows.map(f) : f(rows); }
function pkgSelCols(c, on){ if (!on) return c; if (c == null || String(c).trim() === "" || String(c).trim() === "*") return SR_COLS;
  const k = String(c).split(",").map(s => s.trim()).filter(s => s && s !== "amount"); return k.length ? k.join(",") : SR_COLS; }
function pkgDeptErr(e){ return /حدّد القسم|حدد القسم/.test(String(e?.message || e || "")); }
/*/PKG-PURE*/
function canAmount(){ if (!PKG.probed || !S.me) return false; if (PKG.canAmt !== null) return PKG.canAmt;
  if (!PKG.legacy || PKG.p09b) return false;
  return !!(S.admin || (typeof canIbanView === "function" && canIbanView()) || (typeof canFinExport === "function" && canFinExport())); }
function needsDeptChoice(){ return !!S.me && S.me.dept === "all" && !JL_SECS.includes(S.me.view_dept); }
const canAssignDepts = () => !!S.admin && S.me?.dept === "all";

/*PKG-READ*/
/* v260: قراءة sermons لا تعتمد على توقيت pkgProbe. select يعيد مسجِّلًا مؤجَّلًا: لا يُبنى الطلب إلا عند التنفيذ (then)،
   فينتظر الفحص إن كان جاريًا، ثم يختار الأعمدة. وإن رُفضت القراءة بعمود amount (42501 بعد 09b، أو 42703/PGRST204 لعمود غائب)
   والفحص لم يكتشف 09b (فحص غامض بانقطاع الشبكة، أو طُبّق 09b والجلسة مفتوحة) تُعاد بالأعمدة الآمنة ويُثبَّت p09b.
   والعكس: إن رُفضت الأعمدة الآمنة لعمود غائب (قاعدة أقدم) يُرجع للأعمدة الأصلية. */
const pkgColErr = e => !!e && (e.code === "42501" || e.code === "42703" || e.code === "PGRST204" || /permission denied|does not exist|Could not find the .* column/i.test(e.message || ""));
function pkgLazyRead(mk, cols, opt, PKG){
  const log = [];
  const exec = c => { let q = mk().select(c, opt); for (const [m, a] of log) q = q[m](...a); return Promise.resolve(q); };
  const run = async () => {
    if (PKG.ready && !PKG.probed) { try { await PKG.ready; } catch (e) { /* الفحص الغامض يُعالَج بالإعادة أدناه */ } }
    const raw = cols == null ? "*" : String(cols), safe = pkgSelCols(cols, true), first = pkgSelCols(cols, PKG.p09b);
    const r = await exec(first); if (!r || !r.error || !pkgColErr(r.error)) return r;
    const alt = first === safe ? raw : safe; if (alt === first) return r;
    const r2 = await exec(alt); if (!r2 || r2.error) return r;
    if (alt === safe) PKG.p09b = true;
    return r2;
  };
  const P = new Proxy({}, { get(_, k){
    if (k === "then") return (ok, no) => run().then(ok, no);
    if (k === "catch") return no => run().catch(no);
    if (k === "finally") return f => run().finally(f);
    if (typeof k !== "string") return undefined;
    return (...a) => { log.push([k, a]); return P; }; } });
  return P;
}
/*/PKG-READ*/
/*PKG-WRITE*/
/* v261: الكتابة على sermons بالقاعدة نفسها. الطلب مؤجَّل حتى التنفيذ (ينتظر الفحص الجاري)؛ وإن رُفضت الكتابة بسبب العمود
   (42501 لصلاحية العمود لا لسياسة الصفوف، أو 42703/PGRST204) وكانت الحمولة أو أعمدة الإرجاع تحمل amount تُعاد مرة واحدة فقط بلا amount
   ويُثبَّت p09b عند نجاحها. الرفض لا يكتب شيئًا (العبارة ذرّية) فالإعادة آمنة. أي خطأ آخر يعود كما هو، وفشل الإعادة يعيد الخطأ الأصلي. */
const pkgRlsErr = e => /row-level security/i.test(e?.message || "");
function pkgLazyWrite(mk, op, rows, opt, PKG){
  const log = [];
  const exec = strip => { let q = mk()[op](pkgStripAmt(rows, strip), opt);
    for (const [m, a] of log) q = m === "select" ? q.select(pkgSelCols(a[0], strip), a[1]) : q[m](...a); return Promise.resolve(q); };
  const differs = () => JSON.stringify(pkgStripAmt(rows, true)) !== JSON.stringify(rows) || log.some(([m, a]) => m === "select" && pkgSelCols(a[0], true) !== (a[0] == null ? "*" : String(a[0])));
  const run = async () => {
    if (PKG.ready && !PKG.probed) { try { await PKG.ready; } catch (e) { /* الفحص الغامض يُعالَج بالإعادة أدناه */ } }
    const strip = !!PKG.p09b, r = await exec(strip);
    if (strip || !r || !r.error || !pkgColErr(r.error) || pkgRlsErr(r.error) || !differs()) return r;
    const r2 = await exec(true); if (!r2 || r2.error) return r;
    PKG.p09b = true; return r2;
  };
  const P = new Proxy({}, { get(_, k){
    if (k === "then") return (ok, no) => run().then(ok, no);
    if (k === "catch") return no => run().catch(no);
    if (k === "finally") return f => run().finally(f);
    if (typeof k !== "string") return undefined;
    return (...a) => { log.push([k, a]); return P; }; } });
  return P;
}
/*/PKG-WRITE*/

/* قاعدة عامة: كل قراءة/كتابة على sermons تمر من هنا؛ بعد 09b يُستبعد amount من الأعمدة والحمولات */
(function(){
  if (typeof sb === "undefined" || sb.__pkg257) return; sb.__pkg257 = true;
  const _from = sb.from.bind(sb);
  sb.from = function(t){
    const q = _from(t); if (t !== "sermons" || !q) return q;
    const sel = q.select && q.select.bind(q), up = q.upsert && q.upsert.bind(q), ins = q.insert && q.insert.bind(q), upd = q.update && q.update.bind(q);
    if (sel) q.select = (c, o) => pkgLazyRead(() => _from("sermons"), c, o, PKG);
    if (up) q.upsert = (r, o) => pkgLazyWrite(() => _from("sermons"), "upsert", r, o, PKG);
    if (ins) q.insert = (r, o) => pkgLazyWrite(() => _from("sermons"), "insert", r, o, PKG);
    if (upd) q.update = (r, o) => pkgLazyWrite(() => _from("sermons"), "update", r, o, PKG);
    return q;
  };
})();

function pkgProbe(){
  if(PKG.ready&&!PKG.probed)return PKG.ready;
  const gen = PKG.generation; PKG.probed=false; PKG.canAmt=null; PKG.legacy=false;
  const execute=(fn,args)=>Promise.resolve().then(()=>sb.rpc(fn,args));
  PKG.ready=Promise.allSettled([execute("reward_can_amount"),execute("sermon_amounts",{p_month:"1900-01"})]).then(([a,b])=>{
    const r=a.status==="fulfilled"?a.value:null, s=b.status==="fulfilled"?b.value:null;
    if (gen !== PKG.generation) return;
    PKG.legacy = r?.error?.code === "PGRST202" && s?.error?.code === "PGRST202";
    PKG.canAmt=r?.error?(r.error.code==="42501"?false:null):(typeof r?.data==="boolean"?r.data:null);
    PKG.p09b=PKG.p09b||!!s&&(Array.isArray(s.data)||s.error?.code==="42501");
    PKG.probed=true;
  });
  return PKG.ready;
}

/* الخطب: المبالغ للمخولين فقط */
async function srReadAmounts(rows){
  if (!PKG.probed || (PKG.p09b && PKG.canAmt === null)) await pkgProbe();
  if (!canAmount()) return { hidden:true };
  if (!PKG.p09b) return { hidden:false };
  const x = await rpcAll("sermon_amounts", "id");
  if (x.error || !canAmount()) return { hidden:true };
  const m = new Map((x.data || []).map(r => [r.id, r.amount]));
  for (const r of rows) r.amount = m.has(r.id) ? m.get(r.id) : null;
  return { hidden:false };
}
const _srRateSave257 = srRateSave;
srRateSave = async function(){
  if (!PKG.p09b) return _srRateSave257();
  const v = +$("#sr-rate").value; if (v !== SR_REWARD_KWD) return toast("قيمة الخطبة المعتمدة 20 د.ك فقط");
  const { error } = await setSave("sermon_rate", { kd:v }); if (error) return writeFail(error);
  SR.rate = v;
  closeDrawer(); toast("حُفظت قيمة الخطبة"); await srLoad(); render();
};

/* التصدير المالي لكشف المكافآت: لا مبالغ لغير المخولين (لا تصدير بأصفار مضللة) */
const _srXls257 = srXls;
srXls = function(){ if (SR.amtHidden) return toast("تصدير كشف المكافآت بالمبالغ لمدير القسم أو لمن مُنح صلاحية الاطلاع على المبالغ"); return _srXls257(); };

/* نسخ القسم: المحتوى عبر dept_backup_get */
const _dpBkXlsx257 = dpBkXlsx;
dpBkXlsx = async function(id){
  const r = await sb.rpc("dept_backup_get", { p_id:+id });
  if (pkgMissing(r.error)) return _dpBkXlsx257(id);
  if (r.error) return toast(r.error.code === "42501" ? "تنزيل محتوى نسخ القسم لمدير القسم فقط" : "تعذّر التنزيل: " + r.error.message);
  const data = r.data;
  await loadXLSX(); const wb = XLSX.utils.book_new(); wb.Workbook = { Views:[{ RTL:true }] };
  const NM = { dept_items:"السجلات", notes:"الملاحظات", feature_requests:"طلبات الإضافة", audit:"سجل التعديلات" };
  const flat = x => { const o = {}; for (const [k, v] of Object.entries({ ...x, ...(x.data && typeof x.data === "object" ? x.data : {}) })) if (k !== "data") o[k] = v && typeof v === "object" ? JSON.stringify(v) : v; return o; };
  for (const [t, rows] of Object.entries(data?.data?.tables || {})) if (rows?.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.map(flat)), NM[t] || t);
  dpBkEnsureSheet(XLSX, wb);   /* v259: نسخة فارغة = ملف صالح بورقة «لا بيانات لهذا القسم» */
  XLSX.writeFile(wb, `نسخة-${dpShort(data?.dept)}-${String(data?.at || TODAY).slice(0, 10)}.xlsx`);
};

/* توزيع الموظفين: لمدير الإدارة العامة فقط، ولا يُمنح «كل الإدارة» من الواجهة */
dpPeople = function(){
  if (!canAssignDepts()) return "";
  const opts = DP.depts.filter(d => d.parent && d.parent !== "all").map(d => [d.code, d.name]);
  return `<details class="dp-people"><summary>${icon("i-users")} توزيع الموظفين على الأقسام</summary>
    ${(S.profiles || []).filter(p => p.active && !p._ext).map(p => {
      const fixed = p.id === S.me?.id || p.dept === "all";
      return `<div class="dp-pr"><span>${esc(p.name || p.username)} <small class="s">${esc(p.title || "")}</small></span>${fixed
        ? `<span class="chip">${esc(p.dept === "all" ? "كل الإدارة" : dpName(p.dept))}</span>`
        : `<select class="f" data-dpuser="${p.id}">${opts.map(([c, n]) => `<option value="${esc(c)}"${(p.dept || DP_LEGACY) === c ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`}</div>`; }).join("")}
    <p class="s">«كل الإدارة» يُمنح بقرار المالك مباشرة، ولا يغيّر أحد قسمه بنفسه.</p></details>`;
};

/* لا قسم افتراضي: اختيار القسم */
function pkgDeptPrompt(){
  if (!S.me || !jlCanSwitch()) return toast("حدّد القسم أولًا، أو راجع مدير النظام");
  openDrawer("اختر القسم أولًا", `<div class="check warn"><b>هذا الإجراء يحتاج قسمًا محددًا</b><span>المكافآت والنسخ والآيبان واستيراد الخطب لا تعمل على «قسم افتراضي». اختر القسم الذي تعمل عليه الآن.</span></div>
    <div class="jl-sw-b pkg-sw">${JL_SECS.map(c => `<button type="button" class="btn" data-jlsec="${esc(c)}">${esc(JL_NAMES[c])}</button>`).join("")}</div>`,
    `<button class="btn btn-ghost" data-close>إلغاء</button>`);
}
const _jlSwitch257 = jlSwitch;
jlSwitch = async function(code){
  if (!needsDeptChoice()) return _jlSwitch257(code);
  const { error } = await sb.rpc("set_view_dept", { p:code });
  if (error) return toast("تعذّر التبديل: " + error.message);
  toast("جارٍ فتح قسم " + JL_NAMES[code] + "…"); location.hash = ""; location.reload();
};
function pkgDeptBanner(){
  const sw = $("#jl-sw"); if (!sw || !needsDeptChoice()) return;
  sw.classList.add("pkg-need");
  sw.querySelectorAll("button.on").forEach(b => { b.classList.remove("on"); b.setAttribute("aria-pressed", "false"); });
  if (!$("#pkg-need-n")) sw.insertAdjacentHTML("beforeend", `<p id="pkg-need-n" class="pkg-need-n">اختر القسم أولًا</p>`);
}
const _writeFail257 = writeFail;
writeFail = function(err){ if (pkgDeptErr(err)) { pkgDeptPrompt(); return; } return _writeFail257(err); };

const _start257 = start;
function pkgResetFinance(){
  ++PKG.generation; PKG.ready = null; PKG.probed = false; PKG.canAmt = null; PKG.legacy = false;
  srResetData(); RH.generation = (RH.generation || 0) + 1; RH.scope = ""; RH.busy = null; RH.rows = []; RH.kb.clear(); RH.loaded = false; RH.complete = false; RH.amtHidden = true; RH.full = false;
}
const _showLogin257 = showLogin;
showLogin = function(msg){ pkgResetFinance(); S.me = null; S.admin = S.owner = S.canWrite = false; S.perms = []; return _showLogin257(msg); };
start = async function(session){ pkgResetFinance(); if (S.me?.id !== session?.user?.id) { S.me = null; S.admin = S.owner = S.canWrite = false; S.perms = []; } void pkgProbe(); await _start257.apply(this, arguments); pkgDeptBanner(); };
