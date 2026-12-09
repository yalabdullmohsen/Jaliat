/* v237: مركز مراجعة البيانات البنكية (لأصحاب iban_view فقط).
   الخادم: iban_review() يعيد لكل رقم مدني فيه خلل التصنيف وآخر 4 أرقام فقط وآخر حالة مراجعة (ويسجّل الاطلاع)، وiban_review_mark() يُلحق حالة مراجعة بسبب.
   الواجهة لا تطلب الآيبان الكامل، ولا تعدّل أي آيبان؛ التصحيح عبر شاشة سجل الآيبان القائمة لأصحاب iban_edit فقط.
   الحالة مغلقة إذا صار السجل الحالي صالحًا أو سُجلت «تم التحقق مع البنك والحساب صحيح رغم فشل الفحص». */
const BRV = { list:null, loading:false, err:"", form:"" };
const BRV_ST = ["قيد المراجعة", "تم التواصل", "صُحّح في السجل الحالي", "تم التحقق مع البنك والحساب صحيح رغم فشل الفحص", "أخرى"];
const BRV_NOTE = "فشل الفحص الحسابي وحده لا يثبت خطأ الحساب؛ يُتحقق من البنك.";
const BRV_TXT = { "فارغ":"الآيبان فارغ", "محارف غير مسموحة":"فيه مسافات أو رموز غير مسموحة", "لا يبدأ بـKW":"لا يبدأ برمز الكويت KW",
  "صيغة البنك":"رمز البنك أو ترتيب الخانات غير صحيح", "فشل التحقق الحسابي":"رقما التحقق لا يطابقان بقية الآيبان (الفحص الحسابي)" };
const bkrReason = c => { if (!c) return ""; const m = /^طول (\d+)$/.exec(c); return m ? `عدد الخانات ${m[1]} بدل 30` : (BRV_TXT[c] || c); };
const bkrN = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `<span class="num">${n}</span> ${few}` : `<span class="num">${n}</span> ${many}`;
const bkrOpenN = () => (BRV.list || []).filter(r => !r.closed).length;
function bkrLoad(){ if (!canIbanView() || BRV.loading) return; BRV.loading = true;
  /* rpcList: نداء واحد بعدّ exact في الحالة الشائعة (أقل من 1000) فلا تُسجَّل قراءتان في التدقيق، وترقيم مع فحص اكتمال إن زادت */
  return rpcList("iban_review", null, "cid").then(({ data, error }) => { BRV.loading = false; BRV.err = error ? rpcErr(error, "تعذر تحميل حالات المراجعة") : ""; BRV.list = error ? [] : data || [];
    if (S.view === "rewards" && $("#drawer").hidden) render(); else if ($("#drawer .bkr-list")) bkrDraw(); }); }
const _vRewardHist237 = vRewardHist;
vRewardHist = function(){ const h = _vRewardHist237();
  if (!canIbanView()) return h;
  if (BRV.list === null) { bkrLoad(); return h; }
  if (!BRV.list.length) return h;
  const n = bkrOpenN();
  return `<div class="check ${n ? "warn" : "ok"} bkr-bar"><div class="bkr-bar-t"><b>مراجعة البيانات البنكية: ${n ? bkrN(n, "حالة واحدة مفتوحة", "حالتان مفتوحتان", "حالات مفتوحة", "حالة مفتوحة") : "لا حالات مفتوحة"}</b>
    <span>الأرقام المدنية التي لم يجتز آيبانها الفحص في الكشوف المعتمدة أو سجل البنك: <span class="num">${BRV.list.length}</span></span></div>
    <button type="button" class="btn" data-bkropen>فتح مركز المراجعة</button></div>` + h; };
function bkrCard(r){ const hist = r.hist_rows > 0, last4 = [...new Set((r.hist_last4 || []).filter(x => x && x !== r.cur_last4))];
  const cur = !r.cur_exists ? `<span class="chip bad">لا يوجد سجل حالي في سجل البنك</span>`
    : r.cur_ok ? `<span class="chip ok">السجل الحالي صالح — الخلل في التاريخي فقط</span>` : `<span class="chip bad">يحتاج تصحيح في سجل البنك</span>`;
  const fixable = canIban() && !r.cur_ok;
  return `<article class="bkr-c${r.closed ? " is-closed" : ""}" data-bkrc="${esc(r.cid)}">
    <div class="bkr-h"><b>${esc(r.name || "بلا اسم")}</b><span class="chip ${r.closed ? "ok" : "warn"}">${r.closed ? "مغلقة" : "مفتوحة"}</span></div>
    <div class="bkr-st">${cur}</div>
    <dl class="bkr-d">
      ${r.cur_exists && !r.cur_ok ? `<div><dt>السبب في السجل الحالي</dt><dd>${esc(bkrReason(r.cur_reason))}</dd></div>` : ""}
      ${hist ? `<div><dt>في الكشوف المعتمدة</dt><dd>${bkrN(r.hist_rows, "صف واحد", "صفان", "صفوف", "صفًا")} ${r.hist_from === r.hist_to ? `في ${esc(monLabel(r.hist_from))}` : `من ${esc(monLabel(r.hist_from))} إلى ${esc(monLabel(r.hist_to))}`}، السبب: ${(r.hist_reasons || []).map(x => esc(bkrReason(x))).join("، ")}</dd></div>` : ""}
      <div><dt>آخر 4 أرقام</dt><dd>${r.cur_last4 ? `<bdi dir="ltr" class="num">•••• ${esc(r.cur_last4)}</bdi> <span class="s">في السجل الحالي</span>` : "—"}${last4.length ? `<br><span class="s">في الكشوف: ${last4.map(x => `<bdi dir="ltr" class="num">•••• ${esc(x)}</bdi>`).join("، ")}</span>` : ""}</dd></div>
      ${r.issue ? `<div><dt>ملاحظة سجل البنك</dt><dd>${esc(r.issue)}</dd></div>` : ""}
      <div><dt>آخر حالة مراجعة</dt><dd>${r.last_status ? `${esc(r.last_status)}: ${esc(r.last_note || "")} <span class="s">(${esc(r.last_by || "")}، ${esc(fmtTime(r.last_at))})</span>` : `<span class="s">لم تُسجل بعد</span>`}</dd></div>
    </dl>
    ${BRV.form === r.cid ? `<div class="bkr-f"><label>الحالة<select class="f" id="bkr-s">${BRV_ST.map(s => `<option>${esc(s)}</option>`).join("")}</select></label>
      <label>السبب (إلزامي)<input class="f" id="bkr-n" maxlength="300" placeholder="مثال: اتصلت بالخطيب وطلبت شهادة آيبان"></label>
      <div class="bkr-a"><button type="button" class="btn btn-primary" data-bkrsave="${esc(r.cid)}">حفظ الحالة</button><button type="button" class="btn btn-ghost" data-bkrmark="">إلغاء</button></div></div>`
    : `<div class="bkr-a"><button type="button" class="btn" data-bkrmark="${esc(r.cid)}">تسجيل حالة مراجعة</button>${fixable ? `<button type="button" class="btn btn-ghost" data-bkrfix="${esc(r.cid)}">فتح سجل البنك للتصحيح</button>` : ""}</div>`}
  </article>`; }
function bkrBody(){ const L = BRV.list || [], O = L.filter(r => !r.closed), C = L.filter(r => r.closed);
  return `<div class="check warn bkr-note"><b>تنبيه</b><span>${BRV_NOTE}</span></div>
    ${BRV.err ? `<div class="check bad">${esc(BRV.err)}</div>` : ""}
    <div class="bkr-list">${BRV.list === null ? `<div class="loading">جارٍ التحميل…</div>` : !L.length ? `<div class="empty">لا حالات للمراجعة</div>` : `
      <h4 class="bkr-sec">مفتوحة <span class="num">${O.length}</span></h4>${O.map(bkrCard).join("") || `<div class="empty">لا حالات مفتوحة</div>`}
      ${C.length ? `<details class="bkr-closed"><summary>مغلقة <span class="num">${C.length}</span></summary>${C.map(bkrCard).join("")}</details>` : ""}`}</div>`; }
function bkrDraw(){ const b = $("#drawer .drawer-b"); if (b && b.querySelector(".bkr-list")) { const o = b.querySelector(".bkr-closed")?.open; b.innerHTML = bkrBody(); const d = b.querySelector(".bkr-closed"); if (o && d) d.open = true; } }
function bkrOpen(){ if (!canIbanView()) return toast("مراجعة البيانات البنكية لأصحاب صلاحية الاطلاع على الآيبان فقط");
  BRV.form = ""; openDrawer("مراجعة البيانات البنكية", bkrBody(), `<button class="btn btn-ghost" data-close>إغلاق</button>`); if (BRV.list === null) bkrLoad(); }
async function bkrSave(cid){ if (!canIbanView()) return; const status = $("#bkr-s").value, note = $("#bkr-n").value.trim();
  if (note.length < 3) return toast("اكتب سبب الحالة");
  const { error } = await sb.rpc("iban_review_mark", { p_cid:cid, p_status:status, p_note:note }); if (error) return writeFail(error);
  BRV.form = ""; BRV.list = null; bkrDraw(); await bkrLoad(); toast("سُجلت حالة المراجعة ✓"); }
function bkrFix(cid){ if (!canIban()) return toast(IB_ONLY); const r = (BRV.list || []).find(x => x.cid === cid); closeDrawer();
  SR.tab = "iban"; IB.q = cid; if (S.view !== "rewards") go("rewards"); else render();
  const show = () => { if (RH.kb.has(cid)) ibForm(cid); else { ibForm(""); $("#ib-cid").value = cid; $("#ib-name").value = r?.name || ""; } };
  RH.loaded ? show() : rhLoad().then(() => { render(); show(); }); }
/* بعد حفظ الآيبان من الشاشة القائمة: تُعاد قراءة الحالات (قد تُغلق تلقائيًا) */
const _ibSave237 = ibSave;
ibSave = async function(){ if (canIbanView()) BRV.list = null; return _ibSave237(); };
document.addEventListener("click", ev => { const t = ev.target.closest("[data-bkropen],[data-bkrmark],[data-bkrsave],[data-bkrfix]"); if (!t) return; ev.preventDefault(); const D = t.dataset;
  if (D.bkropen !== undefined) return bkrOpen();
  if (D.bkrmark !== undefined) { BRV.form = D.bkrmark; bkrDraw(); const n = $("#bkr-n"); if (n) n.focus(); return; }
  if (D.bkrsave !== undefined) return bkrSave(D.bkrsave);
  if (D.bkrfix !== undefined) return bkrFix(D.bkrfix); });
