/* ================= JL-MISSING: «إكمال البيانات» صفحة واحدة واضحة: صف لكل سجل (نشاط أو منسق أو جالية) وتحته ما ينقصه بالضبط وزر يفتحه على الحقل الناقص =================
   مصدر واحد للحقيقة: fixRows() تستعملها الصفحة وعدّاد القائمة والرئيسية والمؤشرات والمساعد، فلا يختلف العدد بين مكان وآخر.
   لا تُحسب: الأنشطة المنتهية أو الملغاة أو المؤجلة أو المكتملة، ولا الجاليات المشتركة القديمة (pending) فهي ليست جاليات بل تُوزَّع من «توزيع على المنسقين». */
const FX_K = {
  mos:{ l:"المسجد ناقص", f:"f-mos" }, time:{ l:"الوقت ناقص", f:"f-time" }, timeb:{ l:"الوقت مكتوب بصيغة لا يفهمها النظام (اكتبه مثل: من 7:00 إلى 8:00 م)", s:"صيغة الوقت غير مفهومة", f:"f-time" },
  days:{ l:"أيام النشاط ناقصة", f:"f-days" }, date:{ l:"تاريخ البداية أو النهاية ناقص (ولا توجد موافقة تحدده)", s:"التاريخ ناقص", f:"f-start" },
  comm:{ l:"الجالية ناقصة", f:"f-comm" }, lect:{ l:"اسم المحاضر ناقص", f:"f-lect" }, doc:{ l:"رقم الموافقة غير مسجّل في «الموافقات»، سجّلها هناك أو صحّح الرقم", s:"رقم الموافقة غير مسجّل", f:"f-doc" },
  phone:{ l:"رقم الهاتف ناقص", f:"l-phone" }, phoneb:{ l:"رقم الهاتف غير صحيح (يجب 8 أرقام على الأقل)", s:"رقم الهاتف غير صحيح", f:"l-phone" },
  ccomm:{ l:"جالية المنسق ناقصة", f:"l-comm" }, cunreg:{ l:"جالية المنسق غير مسجّلة في قائمة الجاليات", s:"جالية المنسق غير مسجّلة", f:"l-comm" },
  nocoord:{ l:"لا يوجد منسق له رقم هاتف", f:"l-name" } };
TITLES.fix = "البيانات الناقصة";
const fxOpenAct = e => !["ملغى", "مؤجل", "مكتمل"].includes(e.status) && e.st !== "منتهٍ";
function fixRows(){ const out = [], pend = new Set((S.comms || []).filter(c => c.pending).map(c => c.name)), live = (S.coords || []).filter(c => c.status !== "سابق");
  for (const e of S.E || []) { if (!fxOpenAct(e)) continue;
    const k = [!e.mosque && "mos", !e.time ? "time" : !e.sl && "timeb", (!e.daily && !e.days.length) && "days", (!e.start || !e.end) && "date", !e.comm && "comm", !e.lect && "lect", e.doc && !docBy[e.doc] && "doc"].filter(Boolean);
    if (k.length) out.push({ kind:"act", key:e.id, name:e.lect || `نشاط رقم ${e.n}`, sub:[`نشاط #${e.n}`, e.type, e.comm, e.mosName].filter(Boolean).join(" · "), k }); }
  (S.coords || []).forEach((c, i) => { if (c.status === "سابق") return; const d = String(c.phone || "").replace(/\D/g, "");
    const k = [!d ? "phone" : d.length < 8 && "phoneb", !c.comm ? "ccomm" : !commNames.includes(c.comm) && "cunreg"].filter(Boolean);
    if (k.length) out.push({ kind:"co", key:i, name:c.name || "منسق بلا اسم", sub:["منسق", c.comm].filter(Boolean).join(" · "), k }); });
  for (const c of commNames) if (!pend.has(c) && !live.some(k => k.comm === c && String(k.phone || "").replace(/\D/g, "").length >= 8)) out.push({ kind:"comm", key:c, name:c, sub:"جالية", k:["nocoord"] });
  for (const [id, k] of S.khatibs || []) { const m = khMiss(k); if (m.length) out.push({ kind:"kh", key:id, name:k.mosque || "مسجد جمعة بلا اسم", sub:["خطيب جمعة", k.label || k.comm, k.gov].filter(Boolean).join(" · "), k:m.map(c => "kh_" + c) }); }
  return out; }
function vFix(){
  if (S.f.fixt === "split") return `<div class="fx"><div class="fx-head"><b>توزيع على المنسقين</b><span>موافقات وخطب قديمة مسجّلة باسم جالية مشتركة. هذا ليس نقصًا في البيانات، اختر منسق كل واحدة.</span></div>
    <button type="button" class="btn fx2-back" data-fixt="rows">رجوع إلى البيانات الناقصة</button><div class="fx-l">${splitHTML()}</div></div>`;
  const R = fixRows(), cnt = {}; for (const r of R) for (const k of r.k) cnt[k] = (cnt[k] || 0) + 1;
  const sel = cnt[S.f.fxk] ? S.f.fxk : "", L = sel ? R.filter(r => r.k.includes(sel)) : R, nSplit = splitItems().length;
  const chip = (k, l, n) => `<button type="button" class="fx2-c${sel === k ? " on" : ""}" data-fxk="${k}" aria-pressed="${sel === k}">${esc(l)} <b class="num">${n}</b></button>`;
  const order = Object.keys(FX_K).filter(k => cnt[k]);
  /* v252: المطّلع يرى «عرض» لا «تعديل»، ونقص «بلا منسق» لا يُعرض عليه زر إضافة منسق لا يملكه */
  const btn = r => r.kind === "comm" ? (S.admin || (typeof canCC === "function" && canCC()) ? "إضافة منسق" : "") : S.canWrite ? "تعديل" : "عرض";
  return `<div class="fx"><div class="fx-head"><b>البيانات الناقصة</b><span>${R.length ? `عدد السجلات الناقصة: ${R.length}. كل صف يذكر ما ينقص بالضبط، واضغط «تعديل» يفتح السجل على الحقل الناقص.` : "لا توجد بيانات ناقصة."}</span></div>
    ${R.length ? `<div class="fx2-cs">${chip("", "الكل", R.length)}${order.map(k => chip(k, FX_K[k].s || FX_K[k].l, cnt[k])).join("")}</div>` : ""}
    <div class="fx-l">${L.map(r => `<div class="fx2-r"><div class="fx2-t"><b>${esc(r.name)}</b><span>${esc(r.sub)}</span>
        <ul class="fx2-m">${r.k.map(k => `<li${k === sel ? ' class="on"' : ""}>${esc(FX_K[k].l)}</li>`).join("")}</ul></div>
      ${S.canWrite && r.kind === "act" && r.k.includes("comm") ? fxCommSel(String(r.key)) : ""}${btn(r) ? `<button type="button" class="btn ${S.canWrite ? "btn-primary" : ""} fx2-e" data-fxe="${esc(r.kind)}" data-fxkey="${esc(String(r.key))}" data-fxf="${FX_K[(sel && r.k.includes(sel)) ? sel : r.k[0]].f}">${btn(r)}</button>` : ""}</div>`).join("") || `<div class="fx-ok">✓ كل البيانات مكتملة</div>`}</div>
    ${nSplit ? `<button type="button" class="fx-i fx2-sp" data-fixt="split"><span class="fx-n">${nSplit}</span><span class="fx-t"><b>موافقات وخطب قديمة باسم جالية مشتركة</b><span>ليست نقصًا في البيانات، لكن تحتاج تحديد منسقها</span></span><span class="fx-go">توزيعها</span></button>` : ""}
    ${fxAudit()}</div>`; }
/* ملاحظات التدقيق الأخرى (تذكيرات لغير صاحبها، موافقات منتهية، أرقام مكررة…) مطوية أسفل الصفحة، والمكرر منها مع الصفوف أعلاه لا يُعاد */
function fxAudit(){ const A = (typeof auditRun === "function" ? auditRun() : []).filter(r => r.go !== "fix"); if (!A.length) return "";
  return `<details class="fx2-au"><summary>ملاحظات تدقيق أخرى <b class="num">${A.length}</b></summary><div class="fx-l">${A.map(r => `<button type="button" class="fx-i" data-go="${r.go}"><span class="fx-n">${r.sev === "bad" ? "!!" : "!"}</span><span class="fx-t"><b>${esc(r.t)}</b><span>${esc(r.area)}${r.d ? " · " + esc(r.d) : ""}</span></span></button>`).join("")}</div></details>`; }
/* فتح السجل وتمييز الحقل الناقص */
function fxFocus(id){ setTimeout(() => { const el = document.getElementById(id); if (!el) return; const box = el.closest(".fld") || el; box.classList.add("fx2-need"); box.scrollIntoView({ block:"center" }); if (el.focus && !el.disabled) el.focus({ preventScroll:true }); }, 60); }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-fxk],[data-fxe]"); if (!t) return; const D = t.dataset;
  if (D.fxk !== undefined) { S.f.fxk = S.f.fxk === D.fxk ? "" : D.fxk; return render(); }
  if (D.fxe === "act") { actForm(D.fxkey); return fxFocus(D.fxf); }
  if (D.fxe === "co") { listForm("co", +D.fxkey); return fxFocus(D.fxf); }
  if (D.fxe === "comm") { listForm("co"); setTimeout(() => { const c = $("#l-comm"); if (c) c.value = D.fxkey; }, 0); return fxFocus("l-name"); } });
/* تعارضات المصادر (أمر يوسف 22/12/2026): الخادم يقارن كل نسخة بسجلها الأصلي، وهنا تُعرض للمراجعة. لا شيء يُستبدل تلقائيًا */
const SCF = { at:0, busy:false, L:null };
const SCF_OK = {   /* راجعه الموظف ولا خطأ فيه: يُسجَّل ولا يعود */
  permit_reply:{ t:"التصريح صحيح", run:id => sb.rpc("permit_replies_ok", { p_permit:id }), ok:"سُجّل أنك راجعت الرد والتصريح صحيح" },
  act_coord:{ t:"النقل مقصود", run:id => sb.rpc("act_coord_ok", { p_act:id }), ok:"سُجّل أن نقل النشاط مقصود" } };
const SCF_GO = { acts:"act", khatibs:"kh", permits:"permit", docs:"doc", wq:"wq" };
async function scfLoad(){ if (SCF.busy || Date.now() - SCF.at < 6e4) return; SCF.busy = true;
  try { const { data, error } = await sb.rpc("source_conflicts"); if (error) return logErr("add191:conflicts", error); SCF.L = data || []; SCF.at = Date.now(); if (S.view === "fix") scfShow("fix"); } finally { SCF.busy = false; } }
function scfShow(v){ if (v !== "fix" || S.f.fixt === "split") return; const box = document.querySelector("#view .fx"); if (!box) return; scfLoad(); document.getElementById("sc-box")?.remove(); if (!SCF.L?.length) return;
  const first = r => r.kind === "bank_other" ? 0 : 1, G = new Map(); for (const r of [...SCF.L].sort((a, b) => first(a) - first(b)))   /* آيبان باسم شخص آخر قبل غيره، ومفتوح */
    { if (!G.has(r.title)) G.set(r.title, []); G.get(r.title).push(r); }
  const scfOne = L => L.every(r => r.action === L[0].action);   /* إجراء واحد للمجموعة يُكتب فوقها، والمختلف يُكتب مع كل حالة */
  const scfRow = (r, own) => `<div class="fx2-r"><div class="fx2-t"><b>${esc(r.subject || "")}</b><span>${esc(String(r.detail || "").replace(/\d{4}-\d{2}-\d{2}/g, m => fmt(m)))}</span>${own ? `<span>المطلوب: ${esc(r.action || "")}</span>` : ""}</div><button type="button" class="btn fx2-e" data-scgo="${esc(r.view)}" data-scref="${esc(r.ref || "")}">فتح</button>${SCF_OK[r.kind] ? `<button type="button" class="btn btn-ghost" data-scok="${esc(r.ref)}" data-sck="${esc(r.kind)}">${SCF_OK[r.kind].t}</button>` : ""}</div>`;
  box.insertAdjacentHTML("beforeend", `<section id="sc-box" class="fx2-au"><div class="fx-head"><b>تعارض بين السجلات</b><span>${esc(arCount(SCF.L.length, "حالة"))} تختلف فيها المعلومة عن سجلها الأصلي. القرار لك، ولا يُغيَّر شيء تلقائيًا.</span></div>${[...G].map(([t, L]) =>
    `<details class="fx2-au"${first(L[0]) ? "" : " open"}><summary>${esc(t)} <b class="num">${L.length}</b></summary>${scfOne(L) ? `<p class="s">${esc(L[0].action || "")}</p>` : ""}<div class="fx-l">${L.map(r => scfRow(r, !scfOne(L))).join("")}</div></details>`).join("")}</section>`); }
hookOn("afterRender:chain", scfShow, "add191:conflicts");
document.addEventListener("click", async ev => { const k0 = ev.target.closest?.("[data-scok]"); if (k0) { const { scok:ref, sck } = k0.dataset, K = SCF_OK[sck]; k0.disabled = true; const { error } = await K.run(ref); if (error) { k0.disabled = false; return writeFail(error); } SCF.at = 0; SCF.L = SCF.L.filter(r => !(r.kind === sck && r.ref === ref)); scfShow("fix"); return toast(K.ok); }
  const t = ev.target.closest && ev.target.closest("[data-scgo]"); if (!t) return; const v = t.dataset.scgo, k = SCF_GO[v]; SCF.at = 0;
  if (k) return openLink(k + ":" + t.dataset.scref); if (v === "iban") { SR.tab = "iban"; return go("rewards"); } go(v); });
