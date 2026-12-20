/* v216 (قرار المالك 9/12/2026، أقل صلاحية لازمة): الآيبان الكامل لا يصل للمتصفح إلا لأصحاب الصلاحية.
   الخادم: عمود iban غير مقروء مباشرة؛ يُقرأ iban_last4 وiban_ok، والكامل عبر bank_iban_full وreward_iban_full للمخولين (iban_view أو iban_edit أو fin_export) مع تسجيل الاطلاع.
   غير المخولين: «•••• 1234» (أو «×××× 1234» إن كانت الصيغة غير صحيحة). التصدير المالي (كشوف البنوك والمكافآت) للمخولين فقط. */
const PERM = p => (S.perms || []).includes(p);
const canIbanView = () => PERM("iban_view"); /* v226: صلاحيات مستقلة: iban_view / iban_edit / fin_export */
const canFinExport = () => PERM("fin_export");
function finExportGuard(scope, record = true){ if (canFinExport()) { if (!record) return true; try { sb.rpc("fin_export_log", { p_scope: String(scope || (typeof location!=="undefined" ? location.hash : "") || "export"), p_rows: 0 }).then(()=>{}, e => (logErr("add215", e))); } catch (e) { logErr("add215", e); } return true; } toast("تصدير الكشوف المالية بالآيبان الكامل لأصحاب صلاحية التصدير المالي فقط"); return false; }
const ibMask = r => r && r.iban_last4 ? (r.iban_ok ? "•••• " : "×××× ") + r.iban_last4 : "";
const _ibanOk215 = ibanOk;
ibanOk = function(v){ const s = String(v || ""); if (s.startsWith("•••• ")) return true; if (s.startsWith("×××× ")) return false; return _ibanOk215(v); };
// التصدير المالي لا يكتب الملف قبل أن يؤكد الخادم تسجيل العملية.
async function finExportVerified(scope, rows, actor){
  if (!canFinExport() || !canIbanView() || actor !== srDataScope()) return false;
  try {
    const r = await sb.rpc("fin_export_log", { p_scope:scope, p_rows:rows });
    if (!r?.error && r && actor === srDataScope() && canFinExport() && canIbanView()) return true;
  } catch (e) { logErr("finance:export", e); }
  toast("تعذّر التحقق من تسجيل التصدير؛ لم يُنشأ الملف."); return false;
}
/* v249: rpcAll يمر بـ rpcList (عدّ exact وترقيم وفحص اكتمال)؛ الجلب الناقص خطأ فلا يُعرض الآيبان الكامل لقائمة ناقصة */
async function rpcAll(fn, key){ const r = await rpcList(fn, null, key); return r.error ? { error:r.error } : { data:r.data || [] }; }
/* v250: المبلغ لا يُقرأ مباشرة؛ يأتي من reward_amounts للمخولين (fin_export أو iban_view أو مدير القسم) */
const RH_COLS = "id,month,cid,name,bank,count,source,created_by,created_at,dept,iban_last4,iban_ok", KB_COLS = "cid,name,bank,updated_at,updated_by,issue,dept,iban_last4,iban_ok";
rhLoad = async function(){
  const scope = srDataScope(), seq = RH.generation || 0;
  if (!scope) return false;
  if (RH.busy && RH.scope === scope) return RH.busy;
  RH.scope = scope; RH.complete = false; RH.amtHidden = true; RH.full = false;
  const current = () => scope === srDataScope() && scope === RH.scope && seq === (RH.generation || 0);
  const pending = Promise.resolve().then(async () => {
    const [a, b] = await Promise.all([sbAll("reward_history", { select:RH_COLS, order:[["month", false]] }), sbAll("khatib_bank", { select:KB_COLS, key:"cid" })]);
    if (!current()) return false;
    if (a.error || b.error || a.complete !== true || b.complete !== true || !Array.isArray(a.data) || !Array.isArray(b.data)) throw new Error("Incomplete financial register");
    const A = a.data.map(r => ({ ...r })), B = b.data.map(r => ({ ...r }));
    if ([...A,...B].some(r => r.dept !== jlSec())) throw new Error("Invalid financial scope");
    let hidden = true, full = false;
    if (typeof PKG !== "undefined" && PKG.ready && !PKG.probed) await PKG.ready;
    if (!current()) return false;
    if (typeof canAmount === "function" ? canAmount() : (S.admin || canIbanView() || canFinExport())) {
      let x = await rpcAll("reward_amounts", "id");
      if (p0Missing(x.error)) { x = await sbAll("reward_history", { select:"id,amount", key:"id" }); if (x.complete !== true) x = { error:true }; }
      if (!current()) return false;
      if (!x.error && (typeof canAmount !== "function" || canAmount())) {
        const mx = new Map((x.data || []).map(r => [r.id, r.amount]));
        A.forEach(r => r.amount = mx.has(r.id) ? mx.get(r.id) : null);
        hidden = A.some(r => r.amount == null || r.amount === "" || !Number.isFinite(Number(r.amount)));
      }
    }
    if (hidden) A.forEach(r => r.amount = null);
    if (canIbanView()) {
      const [x,y] = await Promise.all([rpcAll("reward_iban_full", "id"), rpcAll("bank_iban_full", "cid")]);
      if (!current()) return false;
      if (!x.error && !y.error && canIbanView()) {
        const mx = new Map(x.data.map(r => [r.id, r.iban])), my = new Map(y.data.map(r => [r.cid, r.iban]));
        A.forEach(r => r.iban = mx.get(r.id) || ""); B.forEach(r => r.iban = my.get(r.cid) || ""); full = true;
      }
    }
    if (!current()) return false;
    if (!full) { A.forEach(r => r.iban = ibMask(r)); B.forEach(r => r.iban = ibMask(r)); }
    RH.rows = A; RH.kb = new Map(B.map(r => [r.cid, r])); RH.loaded = true; RH.complete = true; RH.amtHidden = hidden; RH.full = full;
    return true;
  }).catch(e => { if (current()) { RH.rows = []; RH.kb.clear(); RH.loaded = true; RH.complete = false; logErr("rewards:history",e); } return false; })
    .finally(() => { if (RH.busy === pending) RH.busy = null; });
  RH.busy = pending; return pending;
};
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
