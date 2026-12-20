/* ================= v253: التحصين والجودة =================
   UX-01: نافذة تأكيد موحدة داخل الواجهة بدل confirm() للمتصفح: <dialog> أصلية (حجز التركيز وEsc وaria-modal)،
          بهوية النظام، زر خطر أحمر للحذف والإجراءات غير القابلة للتراجع، والتركيز الافتراضي على «إلغاء» في الخطر.
   DATA-05: فحص قبل تصدير كشف المكافآت (rhXls وsrXls): يمنع التصدير عند مشكلات غير محسومة ويعرض أسبابها،
          ويسمح للمدير المخوّل بالتصدير المالي بـ«مسودة موسومة غير معتمدة» بسبب مكتوب يُسجَّل عبر fin_export_log. */

/* ---------- UX-01: uiDialog / uiConfirm ---------- */
let UCF_SEQ = 0;
const uiConfirmOpen = () => !!document.querySelector("dialog.ucf[open]");
/* o: { title, msg, html, ok, cancel, danger, tone:"warn"|"danger"|"", icon, wide, actions:[{v, label, cls}], onAction(v, dlg) → false لإبقاء النافذة } */
function uiDialog(o = {}){
  return new Promise(resolve => {
    const id = "ucf" + (++UCF_SEQ), tone = o.danger ? "danger" : (o.tone || "");
    const acts = o.actions || [{ v:"ok", label:o.ok || "تأكيد", cls:o.danger ? "btn-danger" : "btn-primary" }, { v:"cancel", label:o.cancel || "إلغاء", cls:"btn-ghost" }];
    const d = document.createElement("dialog");
    d.className = `ucf${tone ? " " + tone : ""}${o.wide ? " ucf-wide" : ""}`; d.setAttribute("aria-labelledby", id + "-t"); d.setAttribute("aria-describedby", id + "-m"); d.dir = "rtl";
    d.innerHTML = `<form method="dialog" class="ucf-f"><div class="ucf-h"><span class="ucf-ic" aria-hidden="true">${icon(o.icon || (tone ? "i-warn" : "i-help"), 20)}</span>
      <div><h3 class="ucf-t" id="${id}-t">${esc(o.title || (o.danger ? "تأكيد إجراء لا يمكن التراجع عنه" : "تأكيد"))}</h3>${o.msg ? `<p class="ucf-m" id="${id}-m">${esc(o.msg)}</p>` : ""}</div></div>
      <div class="ucf-x">${o.html || ""}</div>
      <div class="ucf-a">${acts.map(a => `<button type="submit" class="btn ${esc(a.cls || "btn-ghost")}" value="${esc(a.v)}">${esc(a.label)}</button>`).join("")}</div></form>`;
    let done = false; const finish = v => { if (done) return; done = true; try { d.close(); } catch (_) { /* أُغلقت */ } d.remove(); prev?.focus?.(); resolve(v); };
    const prev = document.activeElement;
    d.addEventListener("submit", ev => { ev.preventDefault(); const v = ev.submitter?.value || "cancel";
      if (v !== "cancel" && o.onAction && o.onAction(v, d) === false) return; finish(v); });
    d.addEventListener("cancel", ev => { ev.preventDefault(); finish("cancel"); });
    d.addEventListener("click", ev => { if (ev.target === d) finish("cancel"); });   /* الضغط على الخلفية = إلغاء */
    document.body.appendChild(d);
    if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
    /* الخطر: التركيز على «إلغاء» (الأأمن)؛ غيره: على الإجراء الأساسي */
    const btns = [...d.querySelectorAll(".ucf-a .btn")], first = d.querySelector("[data-autofocus]");
    (first || (o.danger ? btns.find(b => b.value === "cancel") : btns[0]) || btns[0])?.focus();
  });
}
/* Esc داخل نافذة التأكيد يخصها وحدها: لا يصل لمعالجات إغلاق الدرج أو لوحة الأوامر خلفها (الإلغاء الأصلي للنافذة يبقى) */
window.addEventListener("keydown", ev => { if (ev.key === "Escape" && uiConfirmOpen()) ev.stopImmediatePropagation(); }, true);
/* بديل confirm(): يعيد Promise<boolean> بالسلوك نفسه (true عند التأكيد فقط) */
const uiConfirm = (msg, o = {}) => uiDialog({ ...o, msg }).then(v => v === "ok");

/* ---------- DATA-05: فحص ما قبل تصدير كشف المكافآت ---------- */
const XP = { draft:null };
const N_ISSUE = { one:"مشكلة واحدة", two:"مشكلتان", few:"مشكلات", many:"مشكلة", f:1 }, N_FRI = { one:"جمعة واحدة", two:"جمعتان", few:"جُمع", many:"جمعة", f:1 };
/* حالة اكتمال الخطب تُحسم بعد اكتمال srLoad والتحقق من نطاقها، لا عند أي نداء sbAll. */
const xpUnresolved = s => !s || /غير محسوم|لم يُستورد|يحتاج/.test(String(s));
/* يعيد قائمة المشكلات [{t, d}] لشهر ym؛ kind: "rh" (كشوف البنوك المعتمدة) أو "sr" (كشف الشهر الحي) */
async function xpCheck(kind, ym){
  const I = [];
  if (!RH.loaded) await rhLoad();
  /* 1) جلب ناقص */
  if (RH.complete !== true) I.push({ t:"جلب ناقص لبيانات المكافآت أو سجل الآيبان", d:"لم يكتمل تحميل كل الصفوف من الخادم. أعد تحميل الصفحة ثم أعد المحاولة." });
  if (kind === "sr" && (SR.complete !== true || !SR.loaded)) I.push({ t:"جلب ناقص لسجلات الخطب", d:"سجلات الخطب لهذا الشهر لم تُحمَّل كاملة؛ الإجماليات قد تكون ناقصة." });
  /* 2) آيبان غير صالح في السجل الحالي لمن في الكشف */
  const people = kind === "rh" ? RH.rows.filter(r => r.month === ym).map(r => ({ cid:String(r.cid), name:r.name }))
    : srSheet().map(p => ({ cid:String(p.pid || ""), name:p.name }));
  /* الآيبان الكامل إن وصل يُفحص بنفسه؛ وإلا فحكم الخادم iban_ok (الواجهة المقنّعة لغير المخولين) */
  const badIb = people.filter(p => { const k = p.cid && RH.kb.get(p.cid); return !k || !(k.iban && !/^[•×]/.test(k.iban) ? ibanOk(k.iban) : k.iban_ok === true || ibanOk(k.iban)); });
  if (badIb.length) I.push({ t:`${arCount(badIb.length, "خطيب")} بلا آيبان صالح في السجل الحالي`, d:badIb.slice(0, 5).map(p => p.name || p.cid || "بلا رقم مدني").join("، ") + (badIb.length > 5 ? "…" : "") + ". صحّحه من سجل الآيبان." });
  /* 3) طلبات تصحيح خطب معلّقة لهذا الشهر */
  const sc = await sbAll("sermon_corrections", { filter:q => q.eq("status", "pending") });
  if (sc.error || sc.complete !== true) I.push({ t:"تعذّر التحقق من طلبات تصحيح الخطب", d:"لم يكتمل جلب طلبات الإلغاء المعلّقة؛ أعد المحاولة." });
  else { const n = (sc.data || []).filter(c => String(c.snapshot?.fri || "").startsWith(ym)).length;
    if (n) I.push({ t:`${arCount(n, "طلب", { tail:"تصحيح خطب", adj:"معلق" })} لهذا الشهر`, d:"اعتمدها أو ارفضها من «طلبات إلغاء سجلات الخطب» قبل التصدير؛ قد تغيّر عدد الخطب والمبالغ." }); }
  /* 4) فجوة الشهر: أشهر سابقة غير محسومة في سجل المكافآت، وجُمَع مضت في الشهر بلا أي تسجيل */
  const g = await rpcList("finance_gaps", null, "ym");
  if (g.error) I.push({ t:"تعذّر التحقق من فجوات الأشهر", d:"لم يُقرأ سجل الفجوات المالية؛ أعد المحاولة." });
  else { const L = (g.data || []).filter(x => x.ym < ym && xpUnresolved(x.status)); FG.list = g.data || [];
    if (L.length) I.push({ t:`فجوة في سجل المكافآت قبل هذا الشهر (${arCount(L.length, "شهر")})`, d:L.slice(0, 4).map(x => `${monLabel(x.ym)}: ${x.status}`).join("، ") + ". احسمها من مراجعة الأشهر المالية." }); }
  if (kind === "sr") { const [y, m] = ym.split("-").map(Number), F = fridays(y, m - 1).filter(f => f <= TODAY);
    if (!SR.amtHidden && typeof srRewardMismatch === "function") { const n = srRewardMismatch(SR.rows.values(), F); if (n) I.push({ t:"مبالغ خطب تحتاج مراجعة", d:"لا يطابق مبلغ بعض الخطب القيمة المقررة 20 د.ك؛ راجع القيود يدويًا." }); }
    const seen = new Set([...SR.rows.values()].filter(r => !["auto","temp","swap","khatib"].includes(r.src)).map(r => r.fri)), miss = F.filter(f => !seen.has(f));
    if (miss.length) I.push({ t:`جُمع مضت بلا أي تسجيل خطب (${arCount(miss.length, N_FRI)})`, d:miss.map(f => fmt(f)).join("، ") + ". سجّل خطب هذه الجمع أو أكّد عدم إقامتها." }); }
  return I;
}
const xpCanDraft = () => !!(S.admin && canFinExport());
/* يعرض المشكلات؛ يعيد "ok" (لا مشكلات) أو "draft" (مسودة بسبب مكتوب) أو "cancel" */
async function xpGate(kind, ym, label){
  let I; try { I = await xpCheck(kind, ym); } catch (e) { logErr("add253.xpCheck", e); I = [{ t:"تعذّر إكمال فحص ما قبل التصدير", d:String(e?.message || e) }]; }
  if (!I.length) return "ok";
  const can = xpCanDraft() && RH.complete === true && (kind !== "sr" || SR.complete === true);   /* كشوف البنوك على جلب ناقص لا تُصدَّر ولو مسودة (rhGuard) */
  const html = `<ul class="xp-l">${I.map(x => `<li><b>${esc(x.t)}</b><span>${esc(x.d)}</span></li>`).join("")}</ul>
    ${can ? `<div class="xp-d"><label for="xp-why">تصدير مسودة موسومة «غير معتمدة» (للمدير المخوّل فقط)</label><textarea class="f" id="xp-why" maxlength="60" placeholder="سبب التصدير رغم المشكلات (إلزامي، 5 أحرف على الأقل)"></textarea><span class="xp-err" id="xp-err" role="alert"></span><span class="s">يُسجَّل السبب باسمك في سجل التصدير المالي، ويحمل الملف وسم «مسودة غير معتمدة، لا تُستخدم للصرف».</span></div>`
      : `<p class="xp-ok">صحّح ما سبق ثم صدّر الكشف. تصدير المسودة متاح لمدير القسم المخوّل بالتصدير المالي فقط.</p>`}`;
  const v = await uiDialog({ title:`لا يمكن تصدير ${label} الآن`, msg:`${arCount(I.length, N_ISSUE, { adj:"غير محسوم" })} لشهر ${monLabel(ym)}:`, html, tone:"warn", icon:"i-shield", wide:true,
    actions:can ? [{ v:"draft", label:"تصدير مسودة غير معتمدة", cls:"btn-ghost" }, { v:"cancel", label:"إغلاق", cls:"btn-primary" }] : [{ v:"cancel", label:"إغلاق", cls:"btn-primary" }],
    onAction:(a, d) => { if (a !== "draft") return true; const w = d.querySelector("#xp-why"), why = String(w?.value || "").trim();
      if (why.length < 5) { w?.focus(); w?.setAttribute("aria-invalid", "true"); const e = d.querySelector("#xp-err"); if (e) e.textContent = "اكتب سبب تصدير المسودة (5 أحرف على الأقل)";
        w?.addEventListener("input", () => { w.removeAttribute("aria-invalid"); if (e) e.textContent = ""; }, { once:true }); return false; }
      XP.why = why; XP.issues = I; return true; } });
  return v === "draft" ? "draft" : "cancel";
}
/* يسجّل تصدير المسودة بسببه (fin_export_log: p_scope حتى 80 حرفًا، p_rows = عدد المشكلات) */
async function xpLogDraft(scope){ const { error } = await sb.rpc("fin_export_log", { p_scope:`draft:${scope}:${XP.why}`.slice(0, 80), p_rows:XP.issues?.length || 0 });
  if (error) { logErr("add253.xpLogDraft", error); toast("تعذّر تسجيل سبب المسودة؛ لم يُصدَّر الملف"); return false; } return true; }
/* وسم الملف أثناء تصدير المسودة: ورقة تنبيه أولى بالأسباب، وسطر وسم في كل ورقة، واسم ملف يبدأ بـ«مسودة غير معتمدة» */
const XP_MARK = "مسودة غير معتمدة، لا تُستخدم للصرف";
function xpWrap(run){ const X = window.XLSX, _w = X.writeFile;
  X.writeFile = function(wb, name, o){
    try { for (const n of wb.SheetNames) { const ws = wb.Sheets[n], r = X.utils.decode_range(ws["!ref"] || "A1"); X.utils.sheet_add_aoa(ws, [[XP_MARK]], { origin:{ r:0, c:r.e.c + 2 } }); }
      const A = [[XP_MARK], [`السبب: ${XP.why}`], [`صدّرها: ${S.me?.name || ""} · ${fmtTime(new Date())}`], [], ["المشكلات غير المحسومة عند التصدير:"], ...(XP.issues || []).map(x => [x.t, x.d])];
      const ws = X.utils.aoa_to_sheet(A); ws["!cols"] = [{ wch:48 }, { wch:80 }]; ws["!views"] = [{ RTL:true }];
      wb.SheetNames.unshift("مسودة غير معتمدة"); wb.Sheets["مسودة غير معتمدة"] = ws; wb.Props = { ...(wb.Props || {}), Title:XP_MARK };
    } catch (e) { logErr("add253.xpWrap", e); throw e; }
    return _w.call(this, wb, "مسودة غير معتمدة - " + name, o); };
  return Promise.resolve().then(run).finally(() => { X.writeFile = _w; }); }
let xpWorking = false;
async function xpExport(kind, ym, label, scope, orig){
  if (xpWorking) return; xpWorking = true; const actor = srDataScope();
  const current = () => actor === srDataScope() && ym === (kind === "rh" ? RH.m : ymOf(...srMonth())) && canFinExport();
  try {
  if (!canFinExport()) return orig();                                         /* الحارس الأصلي يرد برسالة الصلاحية */
  const g = await xpGate(kind, ym, label); if (g === "cancel" || !current()) return;
  if (g === "ok") return orig();
  if (!(await xpLogDraft(scope))) return;
  if (kind === "rh") await loadXLSX(); else if (!window.XLSX?.__styled) { try { await loadScript(XLSX_STYLE); window.XLSX.__styled = true; } catch (e) { logErr("add253", e); return toast("تعذّر تحميل مكتبة الإكسل، أعد المحاولة"); } }
  if (!current()) return;
  await xpWrap(orig);
  } finally { xpWorking = false; XP.why = ""; XP.issues = []; } }
const _rhXls253 = rhXls;
rhXls = function(){ return xpExport("rh", RH.m, "كشوف البنوك المعتمدة", "rh", _rhXls253); };
const _srXls253 = srXls;
srXls = function(){ const [y, m] = srMonth(); return xpExport("sr", ymOf(y, m), "كشف المكافآت", "sr", _srXls253); };
