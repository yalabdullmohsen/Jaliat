/* v211b (ENJ-SEC-02): مفتاح شخصي لسكربت «سهل» (عداد علمني الإسلام والإحالة للجنة) بدل المفتاح المشترك المكشوف في السكربت العام.
   للمدير فقط. الخادم: issue_edge_token() يعيد النص مرة واحدة ويحفظه مُجزّأً؛ إصدار جديد يلغي السابق. لا يُخزَّن النص في إنجاز. */
async function edgeTokenIssue(){
  if (!S.admin) return toast("للمدير فقط");
  if (!(await uiConfirm("أي مفتاح سابق لك يتوقف فورًا.", { title:"إصدار مفتاح جديد لسكربت سهل؟", ok:"إصدار المفتاح", tone:"warn" }))) return;
  const { data, error } = await sb.rpc("issue_edge_token"); if (error || !data) return toast("تعذّر إصدار المفتاح");
  openDrawer("مفتاح سكربت سهل", `<div class="panel"><p>انسخ المفتاح والصقه في نافذة السكربت عند فتح صفحة الطلبات في لوحة التحكم. يظهر هنا مرة واحدة ولا يُحفظ في إنجاز.</p>
    <div dir="ltr" style="font:600 12px/1.6 monospace;word-break:break-all;padding:10px;border:1px solid var(--line,#ddd);border-radius:8px;user-select:all">${esc(data)}</div>
    <div class="toolbar" style="margin-top:10px"><button type="button" class="btn" data-cpy="${esc(data)}">نسخ المفتاح</button></div>
    <p class="s">بعد أول استخدام ناجح للمفتاح يتوقف المفتاح المشترك القديم تلقائيًا.</p></div>`);
}
const _vBackups211 = vBackups;
vBackups = function(){
  const h = _vBackups211();
  return S.admin ? `<div class="panel" style="margin-bottom:12px"><div class="toolbar" style="margin:0"><span class="count">مفتاح شخصي لسكربت سهل (عداد علمني الإسلام والإحالة للجنة).</span><button type="button" class="btn btn-ghost" data-edgetok>إصدار مفتاح</button></div></div>` + h : h;
};
const _palAll211 = palAll;
palAll = function(){ const A = _palAll211(); if (S.admin) A.push({ g:"إجراءات", t:"مفتاح سكربت سهل", s:"إصدار مفتاح شخصي جديد", ic:"i-lock", run:edgeTokenIssue, txt:"مفتاح سكربت سهل علمني الاسلام عداد" }); return A; };
document.addEventListener("click", ev => { if (ev.target.closest("[data-edgetok]")) { ev.preventDefault(); edgeTokenIssue(); } });
