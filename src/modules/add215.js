/* v216 (قرار المالك 9/12/2026، أقل صلاحية لازمة): الآيبان الكامل لا يصل للمتصفح إلا لأصحاب الصلاحية.
   الخادم: عمود iban غير مقروء مباشرة؛ يُقرأ iban_last4 وiban_ok، والكامل عبر bank_iban_full وreward_iban_full للمخولين (iban_view أو iban_edit أو fin_export) مع تسجيل الاطلاع.
   غير المخولين: «•••• 1234» (أو «×××× 1234» إن كانت الصيغة غير صحيحة). التصدير المالي (كشوف البنوك والمكافآت) للمخولين فقط. */
const PERM = p => (S.perms || []).includes(p);
const canIbanView = () => PERM("iban_view") || PERM("iban_edit") || PERM("fin_export");
const canFinExport = () => PERM("fin_export") || PERM("iban_edit"); /* انتقالي: أصحاب iban_edit يصدّرون حتى يحدد المالك أصحاب fin_export */
function finExportGuard(){ if (canFinExport()) return true; toast("تصدير الكشوف المالية بالآيبان الكامل لأصحاب صلاحية التصدير المالي فقط"); return false; }
const ibMask = r => r && r.iban_last4 ? (r.iban_ok ? "•••• " : "×××× ") + r.iban_last4 : "";
const _ibanOk215 = ibanOk;
ibanOk = function(v){ const s = String(v || ""); if (s.startsWith("•••• ")) return true; if (s.startsWith("×××× ")) return false; return _ibanOk215(v); };
async function rpcAll(fn, key){ const out = []; for (let from = 0; ; ) { const { data, error } = await sb.rpc(fn).order(key, { ascending:true }).range(from, from + 999); if (error) return { error };
    out.push(...(data || [])); if (!data || !data.length) break; from += data.length; } return { data:out }; }
const RH_COLS = "id,month,cid,name,bank,count,amount,source,created_by,created_at,dept,iban_last4,iban_ok", KB_COLS = "cid,name,bank,updated_at,updated_by,issue,dept,iban_last4,iban_ok";
rhLoad = async function(){
  const [a, b] = await Promise.all([sbAll("reward_history", { select:RH_COLS, order:[["month", false]] }), sbAll("khatib_bank", { select:KB_COLS, key:"cid" })]);
  RH.complete = a.error || b.error ? false : a.complete !== false && b.complete !== false;
  const A = a.data || [], B = b.data || []; RH.full = false;
  if (canIbanView()) { const [x, y] = await Promise.all([rpcAll("reward_iban_full", "id"), rpcAll("bank_iban_full", "cid")]);
    if (!x.error && !y.error) { const mx = new Map(x.data.map(r => [r.id, r.iban])), my = new Map(y.data.map(r => [r.cid, r.iban]));
      A.forEach(r => r.iban = mx.get(r.id) || ""); B.forEach(r => r.iban = my.get(r.cid) || ""); RH.full = true; } }
  if (!RH.full) { A.forEach(r => r.iban = ibMask(r)); B.forEach(r => r.iban = ibMask(r)); }
  RH.rows = A; RH.kb = new Map(B.map(r => [r.cid, r])); RH.loaded = true; };
/* الفجوات المالية (10/12/2026): الأشهر الغائبة من سجل المكافآت بحالة التحقق (finance_gaps)؛ لا بيانات افتراضية ولا افتراض عدم الاستحقاق */
const FG = { list:[], loaded:false };
const _vRewardHist215 = vRewardHist;
vRewardHist = function(){ const h = _vRewardHist215();
  if (!FG.loaded) { FG.loaded = true; sb.rpc("finance_gaps").then(({ data }) => { FG.list = data || []; if (FG.list.length && S.view === "rewards" && $("#drawer").hidden) render(); }); }
  if (!FG.list.length) return h;
  return `<div class="check warn" style="margin-bottom:10px"><b>فجوات في سجل المكافآت (${FG.list.length})</b><span>${FG.list.map(g => `${esc(g.ym)}: ${esc(g.status)}${g.note ? ` (${esc(g.note)})` : ""}`).join(" · ")}</span></div>` + h; };
