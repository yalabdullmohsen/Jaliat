/* v216 (قرار المالك 9/12/2026، أقل صلاحية لازمة): الآيبان الكامل لا يصل للمتصفح إلا لأصحاب الصلاحية.
   الخادم: عمود iban غير مقروء مباشرة؛ يُقرأ iban_last4 وiban_ok، والكامل عبر bank_iban_full وreward_iban_full للمخولين (iban_view أو iban_edit أو fin_export) مع تسجيل الاطلاع.
   غير المخولين: «•••• 1234» (أو «×××× 1234» إن كانت الصيغة غير صحيحة). التصدير المالي (كشوف البنوك والمكافآت) للمخولين فقط. */
const PERM = p => (S.perms || []).includes(p);
const canIbanView = () => PERM("iban_view"); /* v226: صلاحيات مستقلة: iban_view / iban_edit / fin_export */
const canFinExport = () => PERM("fin_export");
/* لا يُنشأ ملف مالي قبل أن يؤكد الخادم تسجيل التصدير */
async function finExportGuard(scope){
  if (!canFinExport()) { toast("تصدير الكشوف المالية بالآيبان الكامل لأصحاب صلاحية التصدير المالي فقط"); return false; }
  let error; try { ({ error } = await sb.rpc("fin_export_log", { p_scope:scope, p_rows:0 })); } catch (e) { error = e; }
  if (error) { logErr("add215", error); toast("تعذّر تسجيل التصدير، فلم يُنشأ الملف. أعد المحاولة"); return false; } return true; }
const ibMask = r => r && r.iban_last4 ? (r.iban_ok ? "•••• " : "×××× ") + r.iban_last4 : "";
const _ibanOk215 = ibanOk;
ibanOk = function(v){ const s = String(v || ""); if (s.startsWith("•••• ")) return true; if (s.startsWith("×××× ")) return false; return _ibanOk215(v); };
/* v249: rpcAll يمر بـ rpcList (عدّ exact وترقيم وفحص اكتمال)؛ الجلب الناقص خطأ فلا يُعرض الآيبان الكامل لقائمة ناقصة */
async function rpcAll(fn, key){ const r = await rpcList(fn, null, key); return r.error ? { error:r.error } : { data:r.data || [] }; }
/* v250: المبلغ لا يُقرأ مباشرة؛ يأتي من reward_amounts للمخولين (fin_export أو iban_view أو مدير القسم) */
const RH_COLS = "id,month,cid,name,bank,count,source,created_by,created_at,dept,iban_last4,iban_ok", KB_COLS = "cid,name,bank,updated_at,updated_by,issue,dept,iban_last4,iban_ok";
rhLoad = async function(){
  const [a, b] = await Promise.all([sbAll("reward_history", { select:RH_COLS, order:[["month", false]] }), sbAll("khatib_bank", { select:KB_COLS, key:"cid" })]);
  RH.complete = a.error || b.error ? false : a.complete !== false && b.complete !== false;
  const A = a.data || [], B = b.data || []; RH.full = false; RH.amtHidden = true;
  if (typeof canAmount === "function" ? canAmount() : (S.admin || canIbanView() || canFinExport())) { let x = await rpcAll("reward_amounts", "id");
    if (p0Missing(x.error)) x = await sbAll("reward_history", { select:"id,amount", key:"id" });
    if (!x.error) { const mx = new Map((x.data || []).map(r => [r.id, r.amount])); A.forEach(r => r.amount = mx.has(r.id) ? mx.get(r.id) : null); RH.amtHidden = false; } }
  if (RH.amtHidden) A.forEach(r => r.amount = null);
  if (canIbanView()) { const [x, y] = await Promise.all([rpcAll("reward_iban_full", "id"), rpcAll("bank_iban_full", "cid")]);
    if (!x.error && !y.error) { const mx = new Map(x.data.map(r => [r.id, r.iban])), my = new Map(y.data.map(r => [r.cid, r.iban]));
      A.forEach(r => r.iban = mx.get(r.id) || ""); B.forEach(r => r.iban = my.get(r.cid) || ""); RH.full = true; } }
  if (!RH.full) { A.forEach(r => r.iban = ibMask(r)); B.forEach(r => r.iban = ibMask(r)); }
  RH.rows = A; RH.kb = new Map(B.map(r => [r.cid, r])); RH.loaded = true; };
/* الفجوات المالية (10/12/2026): الأشهر الغائبة من سجل المكافآت بحالة التحقق (finance_gaps)؛ لا بيانات افتراضية ولا افتراض عدم الاستحقاق */
const FG = { list:[], loaded:false };
const _vRewardHist215 = vRewardHist;
vRewardHist = function(){ const h = _vRewardHist215();
  if (!FG.loaded) { FG.loaded = true; rpcList("finance_gaps", null, "ym").then(({ data }) => { FG.list = data || []; if (FG.list.length && S.view === "rewards" && $("#drawer").hidden) render(); }); }
  if (!FG.list.length) return h;
  return `<div class="check warn" style="margin-bottom:10px"><b>فجوات في سجل المكافآت (${FG.list.length})</b><span>${FG.list.map(g => `${esc(g.ym)}: ${esc(g.status)}${g.note ? ` (${esc(g.note)})` : ""}`).join(" · ")}</span></div>` + h; };
/* DATA-08: قيد التسوية للمدير على شهر معتمد مقفل (reward_adjust): سبب إلزامي، والقيم قبل/بعد محفوظة، ولا يُطمس السجل */
const _rhPerson215 = rhPerson;
rhPerson = function(cid){ _rhPerson215(cid); if (!S.admin) return;
  const L = RH.rows.filter(r => r.cid === cid).sort((a, b) => b.month.localeCompare(a.month)); if (!L.length) return;
  const box = document.createElement("div"); box.className = "panel"; box.style.marginTop = "12px";
  box.innerHTML = `<h3>قيد تسوية (شهر معتمد مقفل)</h3><div class="row2"><label>الشهر<select id="adj-m">${L.map(r => `<option value="${esc(r.month)}">${esc(monLabel(r.month))}</option>`).join("")}</select></label>
    <label>عدد الخطب<input id="adj-n" type="number" min="0" inputmode="numeric"></label><label>المبلغ د.ك<input id="adj-a" type="number" min="0" step="0.001" inputmode="decimal"></label></div>
    <label>سبب التسوية (إلزامي)<input id="adj-r" maxlength="300"></label><div class="toolbar" style="margin-top:8px"><button type="button" class="btn" data-adjgo="${esc(cid)}">تسجيل قيد التسوية</button></div>`;
  const body = document.querySelector("#drawer .drawer-b"); if (!body) return; body.appendChild(box);
  const fill = () => { const r = L.find(x => x.month === $("#adj-m").value); if (r) { $("#adj-n").value = r.count; $("#adj-a").value = r.amount; } };
  $("#adj-m").addEventListener("change", fill); fill(); };
document.addEventListener("click", async ev => { const t = ev.target.closest("[data-adjgo]"); if (!t) return; ev.preventDefault();
  const reason = $("#adj-r").value.trim(); if (reason.length < 5) return toast("اكتب سبب التسوية");
  if (!(await uiConfirm("تُحفظ القيم السابقة والسبب واسمك.", { title:"تسجيل قيد تسوية على كشف معتمد؟", ok:"تسجيل القيد", tone:"warn" }))) return;
  const { data, error } = await sb.rpc("reward_adjust", { p_month:$("#adj-m").value, p_cid:t.dataset.adjgo, p_count:+$("#adj-n").value, p_amount:+$("#adj-a").value, p_reason:reason });
  if (error) return writeFail(error); await rhLoad(); closeDrawer(); render(); toast(`سُجّل قيد التسوية: ${data.before.amount} ← ${data.after.amount} د.ك ✓`); });
