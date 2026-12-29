/* ================= v49: smart pack، approvals register themselves, renewals ask the coordinator, lessons & sermons confirmed on site,
   activities without approval, monthly management summary, coordinators evaluation ================= */
Object.assign(TITLES, { coordeval:"تقييم المنسقين" });
S.renewAns = new Map(); S.checkins = []; S.khLinks = [];
async function loadSmart(){ const [a, b, c] = await Promise.all([sb.from("renew_answers").select("*"), sbAll("permit_checkins", { select:"id,permit_id,day,imam,phone,held,attend,note,at", filter:q => q.gte("day", addDays(TODAY, -120)) }), sb.from("khatib_links").select("*")]);
  if (a.data) S.renewAns = new Map(a.data.map(r => [r.doc_no, r])); S.checkins = b.data || S.checkins; S.khLinks = c.data || S.khLinks; }
hookOn("boot9", () => { loadSmart().then(() => { if ($("#drawer").hidden && ["home", "inbox", "renew", "rewards", "permits", "coordeval", "report"].includes(S.view)) render(); }); }, "add41:_boot9s49");

/* ---------- (1) an approval from Watheqa registers itself: approval + its activities, one tap ---------- */
function wqPlanBase(w){ const P = (() => { try { return parseActs(w.body || ""); } catch (_) { return { acts:[] }; } })();
  const comm = (typeof wqComm === "function" && wqComm(w)) || "";
  const top = wqParent(w) || w, one = wpOnce(top.body0 ?? top.body, wqDate(top)), once = one && w !== top && wpOnce(w.body0 ?? w.body, one) || one, six = addMonths(wqApDate(w) || TODAY, 6), end = once && once < six ? once : six, start = [wqApDate(w) || TODAY, end].sort()[0];
  const acts = (P.acts || []).map(a => { try { return tolAct(a, { comm }); } catch (_) { return null; } }).filter(a => a && (a.mosque || a.mosRaw));
  return { no:w.no, comm, start, end, once, acts }; }
/* موافقة لموعد مؤرخ (جلسة أو محاضرة): يُقال قبل الاعتماد، والقاعدة تمنع التصريح بعده (permit_dates_guard) */
const wqOnceBox = d => { if (!d) return ""; const past = d < TODAY; return `<div class="check ${esc(past ? "bad" : "warn")}"><b>${esc((past ? "موعد هذه الموافقة مضى: " : "موافقة لموعد محدد: ") + fmt(d))}</b><span>${esc(past ? "تُسجَّل الموافقة فقط، ولا يصدر منها تصريح." : "لا يصدر منها تصريح بعد هذا التاريخ، ولا تصريح أسبوعي.")}</span></div>`; };
function wqApprove0(id){ const w = S.wq.find(x => x.id === id); if (!w) return; const P = wqPlan(w), C = wqCase(w); S.form = { kind:"wqap", id, plan:P, c:C };
  if (C.k === "add" && C.target) { P.have = [S.byId.get(C.target.id)].filter(Boolean); P.acts = []; P.bad = []; P.comm = P.have[0]?.comm || P.comm; const d = docBy[P.have[0]?.doc]; if (d?.end) P.end = d.end; }
  openDrawer(`اعتماد الموافقة ${w.no}`, `<div class="check ok"><b>${esc(w.subj || "")}</b><span>${esc(wqFrom(w) || "")} · ${fmt(wqDate(w))}</span></div>` + wqOnceBox(P.once) + `
    ${fld("ap-comm", "الجالية والمنسق", `<select class="f" id="ap-comm"><option value="">— اختر —</option>${S.comms.filter(c => !c.pending).map(c => `<option${c.name === P.comm ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select>`)}
    <div class="g2">${fld("ap-s", "من", `<input class="f" type="date" id="ap-s" value="${P.start}">`)}${fld("ap-e", "إلى (6 أشهر كحد أقصى)", `<input class="f" type="date" id="ap-e" value="${P.end}">`)}</div>
    <div class="rq-sec"><b>${P.have?.length ? (C.k === "add" ? "الدرس المسجّل" : `تجديد لأنشطة مسجّلة (${P.have.length})`) : `الأنشطة التي قرأها النظام من الكتاب (${P.acts.length})`}</b>${P.have?.length ? P.have.map(e => `<span class="s">${esc([e.lect, e.mosName, daysText(e), e.time].filter(Boolean).join(" · "))}</span>`).join("") + `<span class="s">لا تُضاف أنشطة جديدة، ${C.k === "add" ? "ويُحدَّث تصريحه القائم بالاسم الجديد" : "وتصاريحها من «إصدار التصاريح»"}.</span>` : P.acts.length ? P.acts.map((a, i) => `<label class="ap-a"><input type="checkbox" data-api="${i}" checked><span><b>${esc(a.type || "درس")}</b> · ${esc(mosBy[a.mosque]?.name || a.mosRaw || "")} · ${esc(daysText(a) || "")} ${esc(a.time || "")}${a.lect ? " · " + esc(a.lect) : ""}</span></label>`).join("") : `<span class="s">لم يتعرّف النظام على جدول في نص الكتاب، تُسجَّل الموافقة وتضيف الأنشطة لاحقًا من «إضافة نشاط».</span>`}${P.bad?.length ? `<div class="check warn"><b>لم تُقرأ بيانات ${arCount(P.bad.length, "درس")} كاملة</b><span>${esc(P.bad.map(a => a.lect || a.mosRaw || "درس").join("، "))}: أضفها من «إضافة نشاط» بعد مراجعة الكتاب.</span></div>` : ""}</div>` + wcFixBox(C) + `
    <span class="hint">بعد الاعتماد: تُسجَّل الموافقة في «الموافقات»، وتُضاف الأنشطة المختارة، ويُجهَّز إبلاغ المنسق.</span>`,
    `<button class="btn btn-primary" type="button" data-apgo>اعتماد وتسجيل</button><button class="btn btn-ghost" data-close>إلغاء</button>`);
  $(".drawer-f [data-apgo]")?.insertAdjacentHTML("beforebegin", `<button class="btn btn-ok" type="button" data-apgowa>اعتماد وإبلاغ المنسق</button>`);
  const P2 = S.form?.plan; if (P2?.from) $(".drawer-b .rq-sec b")?.insertAdjacentHTML("afterend", `<span class="chip gold">الأوقات والمساجد من الكتاب الأصلي ${esc(P2.from)}</span>`); }
async function wqApproveGo(){ const shut = drawerNow(); const F = S.form; if (F?.kind !== "wqap" || F.busy) return; const w = S.wq.find(x => x.id === F.id); const comm = $("#ap-comm").value; if (!comm) return toast("اختر الجالية");
  F.busy = true; document.querySelectorAll(".drawer-f .btn").forEach(b => { b.disabled = true; });   /* v692: ضغطتان سجّلتا الموافقة ونشاطها مرتين */
  let s = $("#ap-s").value || TODAY, e = $("#ap-e").value || addMonths(s, 6); if (e > addMonths(s, 6)) e = addMonths(s, 6);
  const pick = [...document.querySelectorAll("[data-api]")].filter(x => x.checked).map(x => F.plan.acts[+x.dataset.api]);
  try { if (!wqRegNo(w)) { const D = [...S.docs, { no:w.no, date:wqApDate(w) || s, subj:w.subj || "موافقة", comm, start:s, end:e, notes:"من نظام وثيقة، " + (wqFrom(w) || "") }]; await T.ref("docs", D); S.docs = D; }   /* فورًا: موافقة ثانية قبل وصول التحديث الحي كانت تُسقط الأولى */
    const fx = F.c ? await wcFixApply(F.c) : 0; let n = Math.max(0, ...[...S.acts.values()].map(a => a.n || 0));
    for (const a of pick) { if ([...S.acts.values()].some(x => x.doc === w.no && x.mosque === a.mosque && x.lect === a.lect && x.time === a.time && String(x.days) === String(a.days))) continue; n++; const { mosRaw, ...x } = a; await T.put("acts", null, { ...x, comm, doc:w.no, start:"", end:"", status:"مجدول", n, notes:[x.notes, mosRaw && !x.mosque ? "المسجد كما ورد: " + mosRaw : ""].filter(Boolean).join(" · ") }, nidOf(a)); }
    shut(); toast(`سُجّلت الموافقة ${w.no}${pick.length ? ` و${arCount(pick.length, "نشاط")}` : ""}${fx ? ` وحُدّث ${arCount(fx, "درس")}` : ""} ✓`); setTimeout(() => { if ($("#drawer").hidden) wqForm(w.id); }, 400); } catch (er) { F.busy = false; document.querySelectorAll(".drawer-f .btn").forEach(b => { b.disabled = false; }); writeFail(er); } }

/* ---------- (3) renewals: the coordinator answers from the portal, the letter is prepared in one tap ---------- */

/* ---------- (5) lessons confirmed by the imam's scan ---------- */
const chkFor = id => S.checkins.filter(c => c.permit_id === id);
hookOn("permitView", id => { const L = chkFor(id).sort((a, b) => b.day.localeCompare(a.day)); const b = $(".drawer-b"); if (!b) return;
  b.insertAdjacentHTML("afterbegin", `<div class="rq-sec imr"><b>تقارير إمام المسجد (${L.length})</b>${L.length ? capRows(L.map(r => `<div class="imr-i"><span class="chip ${r.held === false ? "bad" : "ok"}">${r.held === false ? "لم يُقم" : "أُقيم"}</span><span><b>${fmt(r.day)}</b>${r.attend ? ` · الحضور ${r.attend}` : ""}<br><span class="s">${esc(r.imam || "")}${r.phone ? ` · <span class="num">${esc(r.phone)}</span>` : ""}</span>${r.note ? `<br>${esc(r.note)}` : ""}</span>${r.phone ? `<button type="button" class="btn btn-ghost" data-imwa="${esc(r.phone)}|${esc(r.imam || "")}">تواصل</button>` : ""}</div>`), 8) : `<span class="s">لم يصل تقرير بعد، إمام المسجد يمسح الباركود ويكتب تقريره (أُقيم الدرس أم لا، الحضور، الملاحظات).</span>`}</div>`); }, "add41:permitView");
document.addEventListener("click", ev => { const t = ev.target.closest("[data-imwa]"); if (!t) return; const [ph, nm] = t.dataset.imwa.split("|"); waOpen(ph, `السلام عليكم ورحمة الله وبركاته\n${waTo(nm)}\n\n`); });

/* ---------- (6) every khatib confirms his own sermon from a personal link ---------- */
const sermonURL = t => `${location.origin}${location.pathname.replace(/[^/]*$/, "")}sermon.html#${t}`;
async function khLinksMake(){ const rows = []; for (const [id, k] of S.khatibs) { for (const who of ["pri", "bak"]) { if (!(who === "pri" ? k.pri : k.bak)) continue; if (!S.khLinks.some(l => l.kh_id === String(id) && l.who === who)) rows.push({ kh_id:String(id), who }); } }
  if (rows.length) { const { error } = await sb.from("khatib_links").insert(rows); if (error) return writeFail(error); } await loadSmart(); khLinksOpen(); }
function khLinksOpen(){ const L = S.khLinks.filter(l => l.active).map(l => { const k = S.khatibs.get(l.kh_id) || S.khatibs.get(+l.kh_id) || {}; return { l, k, name:l.who === "pri" ? k.pri : k.bak, ph:l.who === "pri" ? k.pph : k.bph }; }).filter(x => x.name);
  openDrawer("روابط تأكيد خطبة الجمعة", `<div class="check"><b>كل خطيب يؤكد خطبته بنفسه يوم الجمعة</b><span>أرسل لكل خطيب رابطه مرة واحدة. يضغطه بعد الخطبة فتظهر إفادته كمقترح للمراجعة، ويُنبَّه القسم إذا سُجّل نفس الخطيب في مسجدين لنفس الجمعة.</span></div>
    ${S.canWrite ? `<button type="button" class="btn" data-khmake>${L.length ? "إضافة روابط للخطباء الجدد" : "إنشاء الروابط لكل الخطباء"}</button>` : ""}
    <div class="list">${L.map(x => `<div class="li"><span class="t"><b>${esc(x.name)}</b><br><span class="s">${esc(x.k.mosque || "")} · ${x.l.who === "pri" ? "أساسي" : "احتياط"}</span></span>${x.ph ? `<button type="button" class="btn" data-khwa="${esc(x.l.token)}">إرسال بالواتساب</button>` : `<button type="button" class="btn btn-ghost" data-cpy="${esc(sermonURL(x.l.token))}">نسخ الرابط</button>`}</div>`).join("") || `<div class="empty s">لا توجد روابط بعد</div>`}</div>`, `<button class="btn btn-ghost" data-close>إغلاق</button>`); }
function khWa(token){ const l = S.khLinks.find(x => x.token === token); if (!l) return; const k = S.khatibs.get(l.kh_id) || S.khatibs.get(+l.kh_id) || {}; const name = l.who === "pri" ? k.pri : k.bak, ph = l.who === "pri" ? k.pph : k.bph;
  waOpen(ph, waMsg({ t:"رابط تأكيد الخطبة", who:waTo(name), s:"هذا رابطكم الخاص لتأكيد خطبة الجمعة بعد إلقائها.", d:[["المسجد", waMos(k.mosque)], ["التأكيد", "يوم الجمعة أو السبت"]], l:["رابط التأكيد", sermonURL(token)], n:"احفظوا الرابط، ويراجع القسم التأكيد قبل احتسابه." })); }

/* ---------- (7) activities running without a valid approval ---------- */
function actsNoDoc(){ return S.E.filter(e => !["ملغى", "مكتمل", "مؤجل", "منتهي"].includes(e.status) && (!e.doc || !docBy[e.doc])); }
hookOn("priorities", P0 => { const P = P0; const L = actsNoDoc(); if (L.length && S.canWrite) P.push({ w:93, k:"bad", t:`${arCount(L.length, "نشاط", { adj:"جارٍ" })} بلا موافقة مسجلة`, s:"اكتب رقم موافقته أو أوقف النشاط", act:{ open:"nodoc", l:"عرضها" } }); return P.sort((a, b) => b.w - a.w); }, "add41:_prio49");
function noDocOpen(){ const L = actsNoDoc(); openDrawer(`أنشطة بلا موافقة مسجلة (${L.length})`, `<div class="list">${L.map(e => { return `<button type="button" class="li" data-prio-open="act:${e.id}"><span class="t"><b>${esc(e.comm || "")}</b> · ${esc(e.mosName || "")}<br><span class="s">${esc(e.type || "")} · ${esc(daysText(e))} · ${e.doc ? `الموافقة ${esc(e.doc)} غير مسجلة` : "بلا رقم موافقة"}</span></span></button>`; }).join("") || `<div class="empty">لا يوجد ✓</div>`}</div>`, `<button class="btn btn-ghost" data-close>إغلاق</button>`); }

/* ---------- (8) monthly report: a management summary on top ---------- */

/* ---------- (9) coordinators evaluation ---------- */
function coordScores(){ return S.comms.filter(c => !c.pending && c.coord).map(c => {
    const docs = S.docs.filter(d => d.comm === c.name), live = docs.filter(d => !d.end || d.end >= TODAY), lapsed = docs.filter(d => d.end && d.end < TODAY && d.end >= addDays(TODAY, -180) && !docs.some(x => x !== d && (x.start || x.date || "") >= addDays(d.end, -45)));
    const acts = S.E.filter(e => e.comm === c.name && !["ملغى", "مكتمل"].includes(e.status));
    const ans = docs.map(d => S.renewAns.get(d.no)).filter(Boolean), reqs = (S.reqs || []).filter(r => r.data?.comm === c.name);
    const permits = S.permits.filter(p => (p.data?.comm || "") === c.name), conf = permits.filter(p => chkFor(p.id).length).length;
    let score = 60 + Math.min(20, acts.length * 2) + Math.min(10, ans.length * 5) + (permits.length ? Math.round(10 * conf / permits.length) : 5) - lapsed.length * 15 - actsNoDoc().filter(e => e.comm === c.name).length * 5;
    score = Math.max(0, Math.min(100, score));
    return { c, live:live.length, lapsed:lapsed.length, acts:acts.length, ans:ans.length, reqs:reqs.length, score }; }).sort((a, b) => b.score - a.score); }
function vCoordEval(){ const L = coordScores(); const q = String(S.f.ceq || "").trim();
  const h = `<div class="check"><b>تقييم المنسقين</b><span>مؤشر تقريبي من 100: نشاط الجالية، والرد على التجديد، وتأكيد الدروس من المساجد، ويُخصم للموافقات التي انتهت دون تجديد والأنشطة بلا موافقة.</span></div>
    <div class="toolbar"><div class="search"><svg><use href="#i-search"/></svg><input type="search" class="f" id="ceq" data-fk="ceq" placeholder="ابحث باسم المنسق أو الجالية…" value="${esc(S.f.ceq || "")}"></div></div>
    <div class="panel"><div class="table-wrap"><table class="stbl ce-t"><thead><tr><th>المنسق والجالية</th><th class="c">التقييم</th><th class="c">أنشطة جارية</th><th class="c">موافقات سارية</th><th class="c">انتهت دون تجديد</th><th class="c">ردود التجديد</th><th class="c">طلبات</th></tr></thead><tbody>
    ${L.filter(x => !q || qhas(x.c.name + " " + x.c.coord, q)).map(x => `<tr><td class="nm"><b>${esc(x.c.coord)}</b><span class="s">${esc(x.c.name)}</span></td><td class="c"><span class="ce-s ${x.score >= 80 ? "ok" : x.score >= 60 ? "warn" : "bad"}">${x.score}</span></td><td class="c num">${x.acts}</td><td class="c num">${x.live}</td><td class="c num">${x.lapsed || "—"}</td><td class="c num">${x.ans || "—"}</td><td class="c num">${x.reqs || "—"}</td></tr>`).join("")}</tbody></table></div></div>`;
  const top = coordScores().slice(0, 3), m = ym0(), done = S.awards.filter(a => a.month === m);
  if (!top.length && !done.length) return h;
  return `<div class="panel ft"><div class="ft-h"><div><b>شهادات الشكر لهذا الشهر</b><span class="s">تصدر للمنسق المتميز وتصله في البوابة، ويمكن طباعتها.</span></div></div>
    <div class="pv-list">${top.map(x => { const d = done.find(a => a.kind === "coord" && a.comm === x.c.name); return `<div class="pv-r"><div class="pv-n"><b>${esc(x.c.coord)}</b><span>${esc(x.c.name)} · تقييم ${x.score}</span></div>${d ? `<span class="chip ok">صدرت</span><div class="pv-b"><button type="button" class="btn btn-ghost" data-awprint="${d.id}">طباعة</button></div>` : S.canWrite ? `<div class="pv-b"><button type="button" class="btn btn-ghost" data-awmk="coord|${esc(x.c.name)}|${esc(x.c.coord)}|تميّزه في متابعة أنشطة الجالية وتجديد موافقاتها وتقاريرها بتقييم ${x.score} من 100">إصدار شهادة</button></div>` : ""}</div>`; }).join("")}</div>
    ${done.filter(a => a.kind === "khatib").map(a => `<div class="pv-r"><div class="pv-n"><b>${esc(a.person)}</b><span>خطيب ${esc(a.comm)}</span></div><span class="chip ok">صدرت</span><div class="pv-b"><button type="button" class="btn btn-ghost" data-awprint="${a.id}">طباعة</button></div></div>`).join("")}</div>` + h; }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-wqap],[data-apgo],[data-khmake],[data-khlinks],[data-khwa],[data-prio-open='nodoc']"); if (!t) return; const D = t.dataset;
  if (D.wqap) { ev.stopPropagation(); return wqApprove(D.wqap); } if (D.apgo !== undefined) return wqApproveGo();
  if (D.khmake !== undefined) return khLinksMake(); if (D.khlinks !== undefined) return khLinksOpen(); if (D.khwa) return khWa(D.khwa);
  if (D.prioOpen === "nodoc") { ev.stopPropagation(); return noDocOpen(); } }, true);
/* ما أكّده الخطباء من روابطهم هذا الشهر، فوق أرقام سجل الخطب (vRewards) */
function khProofBar(){ const fromKh = [...SR.rows.values()].filter(r => r.src === "khatib" && fridays(...srMonth()).includes(r.fri)).length, dup = [...SR.rows.values()].filter(r => r.note && /مكرر|مسجد آخر/.test(r.note)).length;
  return `<div class="kh-bar"><button type="button" class="btn" data-khlinks>روابط تأكيد الخطبة للخطباء</button><span class="s">${arCount(fromKh, "خطبة")} قدّمها الخطباء للمراجعة هذا الشهر</span>${dup ? `<span class="chip bad">${arCount(dup, "تسجيل", { adj:"مكرر" })} للمراجعة</span>` : ""}</div>`; }
/* ملخص الإدارة أعلى التقرير الشهري (vReport) */
function repAdminBox(){ const ym = S.repMonth || TODAY.slice(0, 7);
  const rh = (typeof RH !== "undefined" ? RH.rows : []).filter(r => r.month === ym), rew = rh.reduce((s, r) => s + +r.amount, 0);
  const wqM = S.wq.filter(w => wqDate(w).startsWith(ym)), sent = wqM.filter(w => wqDir(w) === "out").length, ok = wqM.filter(w => wqDir(w) === "in" && w.approval).length;
  const tasksDone = S.tasks.filter(t => t.status === "منجزة" && (t.done_at || "").startsWith(ym));
  const per = S.profiles.filter(p => p.active).map(p => [p, tasksDone.filter(t => t.assignee === p.id).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  const docsNew = S.docs.filter(d => (d.date || d.start || "").startsWith(ym)).length, chk = S.checkins.filter(c => c.day.startsWith(ym)).length;
  return `<div class="panel ms"><div class="panel-h"><h3>ملخص الإدارة للشهر</h3></div><div class="ms-g">
    ${[["كتب أرسلناها في وثيقة", sent], ["موافقات وصلت", ok], ["موافقات سُجّلت", docsNew], ["دروس أكّدتها المساجد", chk], ["مكافآت الخطباء المعتمدة", rh.length ? kd(rew) + " د.ك" : "—"], ["مهام أُنجزت", tasksDone.length], ["أنشطة بلا موافقة سارية", actsNoDoc().length]].map(([a, b]) => `<div><span>${a}</span><b class="num">${b}</b></div>`).join("")}</div>
    ${per.length ? `<div class="ms-p"><b>إنجاز الموظفين</b>${per.map(([p, n]) => `<span>${esc(p.name || p.username)} <b class="num">${n}</b></span>`).join("")}</div>` : ""}</div>`; }
