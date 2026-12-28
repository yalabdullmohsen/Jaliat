/* ================= v79: كتاب وثيقة بمسار واحد واضح: اقرأ الكتاب، سجّل الموافقة، أصدر التصاريح، أرسلها للمنسق.
   حلّت هذه الدالة محل عشر طبقات كانت تضيف أزرارها فوق بعض؛ والكتاب يُعرض كاملًا داخل النظام (ورقة + PDF) بدل فتح وثيقة الرسمية ================= */
const wqIsApproval = w => !!(w.approval || w.act_ok || wqKids(w).some(k => wqRes(k) === "ok"));
const wqActsOf = w => { const nos = new Set([w.no, wqParent(w)?.no, ...wqKids(w).map(k => k.no)].filter(Boolean)); return S.E.filter(e => nos.has(e.doc) && !["ملغى", "مكتمل"].includes(e.status)); };
/* الموافقة المجدَّدة ليست تسجيلًا للموافقة الجديدة */
const wqRegNo = w => { const ren = pRenOf(wqParent(w) || w); return [w.no, ...(w.refs || []), wqParent(w)?.no, ...wqKids(w).map(k => k.no)].find(r => r && r !== ren && docBy[r]) || ""; };
/* تصريح الكتاب: نشاطه مسجّل برقم الكتاب، أو التصريح نفسه يحمل رقمه (التجديد: يبقى النشاط على موافقته السابقة حتى تبدأ الجديدة) */
function wqPermitsOf(w, acts){ const ids = new Set(acts.map(e => e.id)), nos = new Set([w.no, wqParent(w)?.no].filter(Boolean)), rows = WC.kind(w.subj) === "add" ? [] : (wtRead(wqParent(w) || w) || wtRead(w))?.rows || [], cov = new Set(rows.map(r => pRowPermit(r, w)).filter(Boolean)); return S.permits.filter(p => !p.revoked && (cov.has(p) || (p.act_id && ids.has(p.act_id)) || nos.has(p.data?.book?.no) || String(p.data?.note || "").includes("كتاب " + w.no))); }

/* ---------- الكتاب الأصلي والردود عليه ---------- */
function wqLinksBox(w){
  if (wqDir(w) === "out") { const kids = wqKids(w);
    return `<div class="rq-sec wqk"><b>كتاب الموافقة</b>${kids.length ? kids.map(k => `<button type="button" class="as-i" data-wq="${esc(k.id)}"><span>${wqRes(k) === "ok" ? "✓ موافقة" : wqRes(k) === "no" ? "✕ اعتذار" : "رد"} · <span class="num">${esc(k.no || "")}</span> · ${fmt(wqDate(k))} · ${esc(wqFrom(k) || "")}</span></button>`).join("")
      : w.act_ok ? `<div class="check ok"><b>لا يوجد كتاب موافقة، الموافقة مكتوبة في الإجراءات</b><span>${esc(wqActSnip(w) || "«لا مانع»")}</span></div>`
      : `<span class="s">لا يوجد رد بعد${w.actions ? "، ولا موافقة مكتوبة في الإجراءات" : ""}.</span>`}</div>`; }
  const p = wqParent(w), ownActs = /بعد\s*صلا|الساعة|\d{1,2}[:.]\d{2}\s*(ص|م|مساء|صباح)/.test(w.body || "");
  return p ? `<div class="rq-sec wqk"><b>هذا ${wqRes(w) === "no" ? "اعتذار" : "رد"} على كتابنا الأصلي</b><span class="s">${ownActs ? "" : "كتاب الموافقة ليس فيه الأوقات ولا الجدول، التفاصيل من الكتاب الأصلي:"}</span>${wqDocBox(p, "الكتاب الأصلي", !ownActs)}</div>`
    : (w.approval || /موافق|رد/.test(w.kind || "")) ? `<div class="rq-sec wqk"><b>الكتاب الأصلي</b><span class="s">لم يُعثر على كتابنا الأصلي لهذا الرد في وثيقة.</span></div>` : ""; }

/* ---------- المسار ---------- */
function wqStep(n, title, state, sub, btn){ return `<div class="wqstep ${state}"><i>${state === "done" ? "✓" : n}</i><div><b>${title}</b><span>${sub}</span></div>${btn || ""}</div>`; }
function wqPath(w, acts, inSys){
  if (!S.canWrite) return "";
  const nt = S.wqn.get(w.id);
  if (!wqIsApproval(w)) {
    const oc = wqOutcome(w); if (!oc) return "";
    return `<div class="wqpath"><div class="wqpath-h">المسار</div>${wqStep(1, "إبلاغ المنسق بالرد", nt ? "done" : "now", nt ? `${esc(nt.coord || "")} · ${fmtTime(nt.sent_at)}` : "رد بلا موافقة، أبلغه بالواتساب من الرسالة أدناه")}${wqNotifyBox(w)}</div>`; }
  const target = w.approval ? w : (wqKids(w).find(k => k.approval) || w), perms = wqPermitsOf(w, acts), pend = pWqItems(w).length, can = canPermit();
  const s1 = inSys ? wqStep(1, "تسجيل الموافقة في النظام", "done", `مسجّلة برقم ${esc(inSys)}`) : wqStep(1, "تسجيل الموافقة في النظام", "now", "تُسجَّل الموافقة وأنشطتها من الكتاب بضغطة", `<button class="btn btn-primary" type="button" data-wqap="${esc(target.id)}">اعتماد وتسجيل</button>`);
  const s2done = inSys && perms.length && !pend && !pRevOf(w).length;
  const allCut = !perms.length && wqAllCut(w), hold = pauHeldW(w), rev = pend || allCut || hold ? [] : pRevOf(w), issueBtn = !can || allCut || hold ? "" : rev.length ? pRevBtn : pend > 1 ? `<button class="btn btn-primary" type="button" data-pwball="${esc(w.id)}">إصدار كل التصاريح (${pend})</button>` : pend === 1 ? `<button class="btn btn-primary" type="button" data-pwball="${esc(w.id)}">إصدار التصريح</button>` : "";
  const cutN = wqAns(w)?.cut.length || 0, s2 = wqStep(2, "إصدار التصاريح", s2done ? "done" : inSys && !allCut ? "now" : "wait", !inSys ? "بعد تسجيل الموافقة" : hold ? esc(hold.reason) : allCut ? "استثنت الجهة كل دروس هذا الكتاب، فلا يصدر لها تصريح" : rev.length ? esc(pRevAsk(rev, w)) : perms.length ? esc((pend ? `صدر ${perms.length}، بقي ${pend}` : `تم إصدار كل التصاريح (${perms.length})`) + (cutN ? `، والمستثنى (${cutN}) لا يصدر له تصريح` : "")) : "لكل درس تصريح برقمه وباركوده وملف PDF", inSys ? issueBtn : "");
  const sendBtn = !perms.length ? "" : perms.length === 1 ? `<button class="btn btn-ok" type="button" data-permit="${esc(perms[0].id)}">إرسال التصريح للمنسق</button>` : `<button class="btn btn-ok" type="button" data-wqsendall="${esc(w.id)}">إرسال التصاريح (${perms.length})</button>`;
  const s3 = wqStep(3, "إرسال التصريح للمنسق", nt ? "done" : perms.length ? "now" : "wait", nt ? `${esc(nt.coord || "")} · ${fmtTime(nt.sent_at)}` : perms.length ? "إرسال التصريح PDF هو إبلاغ المنسق بالموافقة" : "بعد إصدار التصريح",
    nt ? `<button class="btn btn-ghost" type="button" data-wnunmark="${esc(w.id)}">إلغاء علامة «أُبلغ»</button>` : sendBtn);
  const mark = !nt && perms.length ? `<div class="wqmark"><span class="s">بعد ما ترسل التصريح في واتساب:</span><button class="btn" type="button" data-wqmk="${esc(w.id)}">✓ تم الإبلاغ</button></div>` : "";
  return `<div class="wqpath" id="wn"><div class="wqpath-h">المسار</div>${s1}${s2}${s3}${mark}</div>`; }

/* العلامة يضعها المستخدم بنفسه فقط، والمنسق يُؤخذ من جالية التصريح لا من تخمين النص */
async function wqMarkSent0(id){ const w = wqById(id); if (!w) return; const acts = wqActsOf(w), cm = (acts.find(e => e.comm) || {}).comm || wqPermitsOf(w, acts).map(p => p.data?.comm).find(Boolean) || "";
  const c = coFor(cm).sort((a, b) => (a.role === "منسق" ? 0 : 1) - (b.role === "منسق" ? 0 : 1))[0]; if (!c) return toast("ما لقيت منسقًا بهاتف لهذه الجالية");
  if (await wnSave(w, c, "موافقة", c.comm || cm)) wqForm(w.id); }

/* ---------- نافذة الكتاب ---------- */
/* PERF31: actions لا تُحمَّل مع القائمة؛ تُجلب عند فتح الكتاب ثم تُعاد النافذة نفسها إن بقيت مفتوحة */
function wqForm(id){ return hookPipe("wqForm", wqFormBase, ...arguments); }
function wqFormBase(id){ const w = wqById(id); wqForm0(id); if (w && w.actions === undefined) wqLoadActions(w).then(ok => { if (ok && S.form?.kind === "wq" && S.form.id === id) wqForm(id); }); }
function wqForm0(id){
  const w = wqById(id); if (!w) return; S.form = { kind:"wq", id };
  const acts = wqActsOf(w), inSys = wqRegNo(w), linked = S.E.filter(e => e.doc && (e.doc === w.no || (w.refs || []).includes(e.doc))), d = WQ_DIR[w.dir] || ["كتاب", ""], no = String(w.no || "").trim();
  const reply = wqIndex(), st = wqStage(w, reply), tr = S.wqt.get(id), r = reply.get(id);
  const more = [`<button class="btn btn-ghost" type="button" data-ext="${WQ_VIEW(w.id)}">فتح في وثيقة الرسمية</button>`,
    S.admin ? `<button class="btn btn-ghost" type="button" data-wqtask="${esc(w.id)}">إسناد متابعة لموظف</button>` : "",
    S.admin && canPermit() ? (() => { const { lect, mos } = wqLectMos(w); return `<button class="btn btn-ghost" type="button" data-pgfrom="1" data-pd='${esc(JSON.stringify({ sheikh:lect, mosque:mos, topic:w.subj || "", source:`#wq:${w.id}` }))}'>تفويض موظف بالتصريح</button>`; })() : "",
    S.canWrite ? (st === "done" ? `<button class="btn btn-ghost" type="button" data-wqts="follow:${esc(id)}">↺ إرجاع لقيد المتابعة</button>` : `<button class="btn btn-ok" type="button" data-wqts="done:${esc(id)}">✓ تم الإنجاز</button>`) : ""].filter(Boolean).join("");
  if (!PAU.L && !PAU.off) pauLoad().then(() => { if (PAU.L && S.form?.kind === "wq" && S.form.id === id && wqAns(w)) wqForm(id); });   // قرار كل درس يصل مرة واحدة ثم يبقى
  openDrawer(`كتاب وثيقة ⁦${no}⁩`, wqAnsBox(w) + `
    <div class="wq-id ${esc(w.dir || "")}"><div class="wq-dir"><b>${d[0]}</b><span>${d[1]}${w.kind ? (d[1] ? " · " : "") + esc(w.kind) : ""}</span></div>${no ? `<button type="button" class="btn wq-cp" data-cpno="${esc(no)}" title="نسخ رقم الكتاب"><bdi dir="ltr">${esc(no)}</bdi><span>نسخ رقم الكتاب</span></button>` : ""}</div>
    <div class="wqs ${st || ""}"><b>${st === "done" ? "✓ منجز" : st === "follow" ? "" + ei("hourglass") + "قيد المتابعة" : "كتاب وارد"}</b><span>${wqDir(w) === "out" ? (r ? `وصل الرد ${esc(r.no || "")} بتاريخ ${fmt(wqDate(r))}` : `أُرسل ${fmt(wqDate(w))}، بانتظار رد ${esc(wqClean(w.to_whom).replace(/^مدير\s+/, "") || "الجهة")}`) : esc(wqFrom(w) || "")}${tr?.note ? ` · ملاحظة: ${esc(tr.note)}` : ""}</span>${r ? `<button type="button" class="lnk" data-wq="${esc(r.id)}">فتح الرد</button>` : ""}</div>
    <div class="q-meta"><b>${esc(w.subj)}</b><span class="s">${esc([fmt(wqDate(w)), w.sender, w.status].filter(Boolean).join(" · "))}</span><span class="s">${esc(w.to_whom || "")}</span></div>
    ${wqPath(w, acts, inSys)}
    ${wqLinksBox(w)}
    ` + wqBody(w) + `
    ${w.signer ? `<span class="s">التوقيع: ${esc(w.signer)}</span>` : ""}
    ${(w.refs || []).length ? `<span class="s">كتب مشار إليها: ${w.refs.map(x => docBy[x] ? `<button type="button" class="chip t1" data-wqdoc="${esc(x)}">${esc(x)} ✓</button>` : `<span class="chip">${esc(x)}</span>`).join(" ")}</span>` : ""}
    ${linked.length ? `<div class="rq-sec"><b>أنشطة مرتبطة (${linked.length})</b>${linked.map(e => `<button type="button" class="as-i" data-prio-open="act:${e.id}"><span>#${e.n} · ${esc(e.comm || "")} · ${esc(e.mosName || "")}</span></button>`).join("")}</div>` : ""}
    <details class="wq-more"><summary>خيارات أخرى</summary><div class="wq-more-b">${more}${S.canWrite && st !== "done" ? fld("wqt-n", "ملاحظة المتابعة (اختياري)", `<input class="f" id="wqt-n" placeholder="مثال: تم الاتصال بالإدارة وأفادوا بالموافقة" value="${esc(tr?.note || "")}">`) : ""}</div></details>`,
    `<button class="btn btn-primary" type="button" data-wqview="${esc(id)}">${icon("i-doc")} عرض الكتاب كاملًا (PDF)</button><button class="btn btn-ghost" data-close>إغلاق</button>`);
  if (S.canWrite && typeof wqNeeds === "function" && wqNeeds(w) && !document.querySelector(".drawer-b .wt-ans")) setTimeout(() => { const b = $("#wn"); if (b) { b.scrollIntoView({ behavior:"smooth", block:"start" }); b.classList.add("wn-hot"); } }, 150); }

/* ---------- الكتاب كاملًا داخل النظام ---------- */
function wqPaper(w){ const row = (k, v) => v ? `<tr><th>${k}</th><td>${esc(v)}</td></tr>` : "", d = WQ_DIR[w.dir]?.[0] || "كتاب";
  return `<div class="wqpaper" id="wq-paper"><div class="wqp-top"><b>${d}${w.kind ? " · " + esc(w.kind) : ""}</b><span dir="ltr">${esc(w.no || "")}</span></div>
    <table class="wqp-t">${row("التاريخ", fmt(wqDate(w)))}${row("من", wqFrom(w) || w.sender || "")}${row("إلى", wqClean(w.to_whom))}${row("الحالة", w.status || "")}</table>
    <h2>${esc(w.subj || "")}</h2><div class="wqp-body">` + wqBody(w) + `</div>
    ${w.signer ? `<div class="wqp-sg">${esc(w.signer)}</div>` : ""}${(w.refs || []).length ? `<div class="wqp-rf">كتب مشار إليها: ${w.refs.map(esc).join("، ")}</div>` : ""}</div>`; }
function wqViewer(id){ const w = wqById(id); if (!w) return; S.form = { kind:"wqview", id };
  openDrawer(`الكتاب ⁦${w.no || ""}⁩`, wqPaper(w), `<button class="btn btn-primary" type="button" data-wqpdf="${esc(id)}">${icon("i-doc")} تنزيل / مشاركة PDF</button><button class="btn" type="button" data-wqback="${esc(id)}">رجوع للكتاب</button><button class="btn btn-ghost" data-close>إغلاق</button>`); }
async function wqPdf(id){ const w = wqById(id), src = $("#wq-paper"); if (!w || !src) return null;
  await loadScript("https://cdn.jsdelivr.net/npm/html2canvas-pro@1.5.8/dist/html2canvas-pro.min.js"); await loadScript("vendor/jspdf@2.5.1/jspdf.umd.min.js");
  await Promise.all(['700 40px Cairo', '400 16px Cairo'].map(f => document.fonts.load(f, "كتاب"))).catch(() => {});
  const host = document.createElement("div"); host.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#fff;z-index:-1"; const el = src.cloneNode(true); el.removeAttribute("id"); el.style.cssText = "width:794px;max-width:none;margin:0;box-sizing:border-box;min-height:1123px;box-shadow:none;border:0"; host.appendChild(el); document.body.appendChild(host);
  const cv = await html2canvas(el, { scale:2, width:794, windowWidth:794, backgroundColor:"#ffffff", useCORS:true, logging:false }).finally(() => host.remove());
  const { jsPDF } = window.jspdf, pdf = new jsPDF({ unit:"mm", format:"a4", compress:true }), m = 8, pw = 210 - 2 * m, k = pw / cv.width, pagePx = Math.floor((297 - 2 * m) / k);
  for (let y = 0, i = 0; y < cv.height; y += pagePx, i++) { const h = Math.min(pagePx, cv.height - y), c = document.createElement("canvas"); c.width = cv.width; c.height = h; c.getContext("2d").drawImage(cv, 0, y, cv.width, h, 0, 0, cv.width, h); if (i) pdf.addPage(); pdf.addImage(c.toDataURL("image/jpeg", .92), "JPEG", m, m, pw, h * k); }
  return new File([pdf.output("blob")], `Watheqa-${String(w.no || id).replace(/[^A-Za-z0-9-]/g, "")}.pdf`, { type:"application/pdf" }); }

document.addEventListener("click", async ev => { const t = ev.target.closest("[data-wqview],[data-wqback],[data-wqpdf],[data-wqsendall],[data-wqmk]"); if (!t) return; const D = t.dataset;
  if (D.wqview) { ev.preventDefault(); return wqViewer(D.wqview); }
  if (D.wqback) { ev.preventDefault(); return wqForm(D.wqback); }
  if (D.wqmk) { ev.preventDefault(); return wqMarkSent(D.wqmk); }
  if (D.wqsendall) { ev.preventDefault(); const w = wqById(D.wqsendall); if (w) { const P = wqPermitsOf(w, wqActsOf(w)); closeDrawer(); setTimeout(() => pBulkSummary(w, P, 0), 60); } return; }
  if (D.wqpdf) { ev.preventDefault(); const old = t.innerHTML; t.disabled = true; t.textContent = "يجهّز PDF…";
    try { const f = await wqPdf(D.wqpdf); if (!f) throw new Error("no pdf");
      const touch = isTouch();
      if (touch && navigator.canShare && navigator.canShare({ files:[f] })) { try { await navigator.share({ files:[f] }); return; } catch (_) { return; } }
      const bu = URL.createObjectURL(f), a = document.createElement("a"); a.href = bu; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(bu), 8000); toast("نزل ملف PDF"); }
    catch (_) { toast("تعذّر تجهيز PDF، حاول مرة ثانية"); }
    finally { t.disabled = false; t.innerHTML = old; } } });

/* ---------- «المطلوب منك الآن»: أعلى صفحة وثيقة، لكل كتاب خطوته التالية وزرها ---------- */
function wqTodo0(){ if (!S.canWrite) return []; const out = [];
  for (const w of S.wq) { if (wqDate(w) < WQ_FROM || S.wqn.has(w.id) || wqDir(w) !== "in") continue;
    const comm = (typeof wqComm === "function" && wqComm(w)) || "";
    if (!wqIsApproval(w)) { if (wqOutcome(w) === "اعتذار") out.push({ w, comm, k:3, step:wqPermitsOf(w, wqActsOf(w)).some(p => !p.revoked && p.until >= TODAY) ? "اعتذار وله تصريح ساري: راجع التصريح ثم أبلغ المنسق" : "اعتذار: أبلغ المنسق", btn:`<button class="btn btn-ok" type="button" data-wnq="${esc(w.id)}">أبلغ المنسق</button>` }); continue; }
    const acts = wqActsOf(w), inSys = wqRegNo(w), perms = wqPermitsOf(w, acts), can = canPermit(), pend = can && inSys ? pWqItems(w).length : 0;
    if (!inSys) out.push({ w, comm, k:0, step:"١. تسجيل الموافقة", btn:`<button class="btn btn-primary" type="button" data-wqap="${esc((w.approval ? w : (wqKids(w).find(k => k.approval) || w)).id)}">سجّل الموافقة</button>` });
    else if (!perms.length && wqAllCut(w)) { if (wqAns(w).cut.some(x => x.state === "excluded")) out.push({ w, comm, k:3, step:"استثنته الجهة: أبلغ المنسق", btn:`<button class="btn btn-ok" type="button" data-go="permits">أبلغ المنسق</button>` }); }
    else if (!perms.length && pauHeldW(w)) continue;   /* ينتظر رجوع الكتاب، ويصدر وحده أو يُحسم من لوحة التصاريح */
    else if (!perms.length || pend || pRevOf(w).length && perms.every(plvOf)) out.push({ w, comm, k:1, step:"٢ إصدار التصريح", btn: !can ? `<span class="s">بانتظار من يصدر التصريح</span>` : pend > 1 ? `<button class="btn btn-primary" type="button" data-pwball="${esc(w.id)}">أصدر التصاريح (${pend})</button>` : `<button class="btn btn-primary" type="button" data-pwball="${esc(w.id)}">أصدر التصريح</button>` });
    else if (wqDelivered(w)) continue;
    else out.push({ w, comm, k:2, step:"٣ إرسال التصريح للمنسق", btn: perms.length === 1 ? `<button class="btn btn-ok" type="button" data-permit="${esc(perms[0].id)}">أرسله للمنسق</button>` : `<button class="btn btn-ok" type="button" data-wqsendall="${esc(w.id)}">أرسلها للمنسق (${perms.length})</button>` }); }
  return wqCaseTodo(out).sort((a, b) => a.k - b.k || wqDate(b.w).localeCompare(wqDate(a.w))); }
function wqTodoBox(){ const L = wqTodo(); if (!S.canWrite) return "";
  if (!L.length) return wqSyncInfo().late ? `<div class="wqtodo ok wait">${ei("hourglass")}<b>لا يمكن التأكد من الكتب الجديدة قبل اكتمال المزامنة</b></div>` : `<div class="wqtodo ok">${ei("check")}<b>لا يوجد كتاب ينتظر إجراءً منك</b></div>`; wqCaseTimes(L);
  return `<section class="wqtodo" aria-label="المطلوب منك الآن"><h2 class="wqtodo-h">المطلوب منك الآن <span class="num">${L.length}</span></h2>${L.slice(0, 12).map((t, i) => t.c ? wqCaseCard(t, i) : `<div class="wqt-r"><button type="button" class="wqt-t" data-wq="${esc(t.w.id)}"><b>${esc(t.w.subj || "")}</b><span class="s">${esc(t.step)}</span></button>` + t.btn + `</div>`).join("")}${L.length > 12 ? `<span class="s">و${arCount(L.length - 12, "كتاب", { adj:"آخر" })} تظهر بعد إنجاز ما فوق.</span>` : ""}</section>`; }
