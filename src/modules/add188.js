/* ===== v188 JL-LINK (طلب يوسف 2026-12-01 «خل الربط مركزي وذكي»): «طلبات البوابة» صندوق واحد =====
   كل طلبات البوابة المعلّقة في مكان واحد (تبويب أول في صفحة البوابة): طلب حساب، تحديث بيانات، طلب عبر البوابة،
   رد تجديد «نستمر»، تقرير خطبة، تقرير شهري. البيانات من staff_portal_inbox (docs/migrations/2026-12-01_central_link.sql).
   الترتيب بالأولوية (الموافقة الأقرب انتهاءً ثم الأقدم انتظارًا)، وتنبيهات تكرار الحسابات وتعارض الإجراءات، وملخص «ما الذي تغيّر».
   «فتح» يذهب إلى شاشة الاعتماد القائمة لكل نوع (لا منطق اعتماد مكرر هنا). عدد واحد في الرئيسية بدل بنود البوابة المتفرقة،
   وشارة على زر «البوابة»، وتحديث حي: إشعارات الفريق وتغيّر الطلبات عبر realtime، ومزامنة كل 90 ثانية والصفحة ظاهرة.
   المنطق الصرف بين العلامتين يُختبر في tools/tests/portal-inbox.test.js */
/*PIN>*/
const PIN = {
  KIND: { signup:"طلب حساب", profile:"تحديث بيانات", request:"طلب", renew:"تجديد موافقة", creport:"تقرير شهري", pin:"نسيت الرمز السري", tell:"قرار لم يُبلَّغ صاحبه" },
  FIELD: { name:"الاسم", phone:"الهاتف", civil:"الرقم المدني", iban:"الآيبان" },
  /* أنواع الطلبات العامة المتعارضة إذا جاءت من الجالية نفسها معًا */
  CLASH: [["تجديد", "إيقاف"], ["تعديل", "إيقاف"], ["جديد", "إيقاف"]],
  days(a, b) { return Math.round((Date.parse(String(b).slice(0, 10)) - Date.parse(String(a).slice(0, 10))) / 864e5); },
  age(x, today) { return Math.max(0, PIN.days(x.at, today)); },
  ageTx(n) { return arAgoDays(n); },
  /* درجة الإلحاح 0..100: التجديد بقرب انتهاء الموافقة، والباقي بعمر الانتظار؛ التقارير أخف من الطلبات التي تنتظر قرارًا */
  score(x, today) {
    if (x.k === "renew" && x.sum?.two) return 96;
    if (x.k === "renew") { const d = x.due ? PIN.days(today, x.due) : 99; return d <= 0 ? 100 : d <= 14 ? 92 : d <= 30 ? 75 : 45; }
    if (x.k === "pin") return 90;   /* صاحبه لا يستطيع الدخول حتى يصله الرقم */
    const a = PIN.age(x, today);
    if (x.k === "creport") return Math.min(55, 20 + a * 2);
    return a >= 7 ? 85 : a >= 3 ? 65 : 35 + a * 8;
  },
  /* التكرار يُراجع في الحسابات وتحديثات الملف؛ الطلبات التشغيلية مستقلة حتى عند تطابق النوع أو مرجع الموافقة.
     التعارض: طلب حساب وتحديث بيانات للشخص نفسه، أو طلبان عامّان متضادّان من الجالية نفسها، أو «نستمر» مع طلب «إيقاف». */
  /* نص التكرار واضح: ماذا تكرّر وكم مرة (لا «مكرر» مجرّدة) */
  dupTx(x, n) { const c = typeof arCount === "function" ? arCount(n, { one:"طلب واحد", two:"طلبان", few:"طلبات", many:"طلبًا" }) : String(n);
    if (x.k === "signup") return `مكرر للشخص نفسه: ${c}، اعتمد واحدًا وارفض الباقي`;
    if (x.k === "profile") return `مكرر: ${typeof arCount === "function" ? arCount(n, "تحديث") : n} لبيانات الشخص نفسه، راجع الأحدث`;
    return `مكرر: ${c} من النوع نفسه للشخص نفسه`; },
  flags(L) {
    const out = new Map(L.map(x => [x, { dup:false, clash:"" }]));
    const by = new Map();
    for (const x of L) {
      if (x.k === "request" || x.k === "renew" || x.k === "creport") continue;
      const key = `${x.k}|${x.pk}`;
      if (!by.has(key)) by.set(key, []);
      by.get(key).push(x);
    }
    for (const g of by.values()) if (g.length > 1) g.forEach(x => { out.get(x).dup = PIN.dupTx(x, g.length); });
    for (const x of L) for (const y of L) { if (x === y) continue;
      if (x.k === "signup" && y.k === "profile" && x.pk === y.pk) { out.get(x).clash = out.get(y).clash = "طلب حساب وتحديث بيانات للشخص نفسه"; }
      if (x.k === "request" && y.k === "request" && x.comm === y.comm && PIN.CLASH.some(([a, b]) => x.sum?.kind === a && y.sum?.kind === b)) { out.get(x).clash = out.get(y).clash = `«${x.sum.kind}» و«${y.sum.kind}» من الجالية نفسها`; }
      if (x.k === "renew" && y.k === "request" && x.comm === y.comm && y.sum?.kind === "إيقاف") { out.get(x).clash = out.get(y).clash = "طلب تجديد وطلب إيقاف من الجالية نفسها"; } }
    return out; },
  rank(L, today) { const F = PIN.flags(L || []);
    return (L || []).map(x => ({ ...x, score:PIN.score(x, today), age:PIN.age(x, today), ...F.get(x) }))
      .sort((a, b) => (b.score - a.score) || String(a.at).localeCompare(String(b.at))); },
  /* «ما الذي تغيّر» أو خلاصة الطلب في سطر */
  what(x) { const s = x.sum || {};
    if (x.k === "profile") return (s.ch || []).map(c => `${PIN.FIELD[c.f] || c.f}: ${c.from || "—"} ← ${c.to || "—"}`).join(" · ");
    if (x.k === "signup") return s.kind === "sheikh" ? "خطيب أو محاضر" + (s.lang ? ` · ${s.lang}` : "") : s.kind === "coord" ? "منسق مسجّل لدى القسم" : "منسق ونائبه" + (s.new_comm ? " · جالية جديدة" : "");
    if (x.k === "request") return [s.kind, s.subj, s.status].filter(Boolean).join(" · ");
    if (x.k === "renew") return `الموافقة ${s.doc}` + (s.end ? ` · تنتهي ${fmt(s.end)}` : "");
    if (x.k === "creport") return `الفترة ${s.period || ""}`;
    if (x.k === "pin") return (s.role === "شيخ" ? "خطيب أو محاضر" : s.role === "نائب" ? "نائب منسق" : "منسق") + (s.ready ? " · يطلب رقمًا سريًا جديدًا" : " · لم يفعّل حسابه بعد");
    return ""; },
  /* إلى شاشة الاعتماد القائمة */
  link(x) { return { signup:{ pvt:"sign" }, profile:{ pvt:"upd" }, creport:{ pvt:"reps" }, request:{ open:"#req:" + x.id }, renew:{ open:"#doc:" + (x.sum?.doc || x.id) }, pin:{ pinset:x.aid } }[x.k] || {}; },
  hasReply(r) {
    const d=r?.data, v=typeof d?.reply==="string"?d.reply.trim():"";
    if (!v) return false;
    if (d.reply_at) return true;
    return !["تم استلام طلبكم، وجاري عمل اللازم.","تم اتخاذ اللازم ورُفع طلبكم للموافقة، وسيصلكم إشعار عند صدورها.","تم عمل اللازم لطلبكم، وجزاكم الله خيرًا.","تم عمل اللازم لطلبكم، بارك الله فيكم."].includes(v);
  },
  inquiryAnswered(r) { return r?.data?.src === "portal" && r.data.kind === "استفسار" && PIN.hasReply(r); },
  requestDone(r) {
    return r?.data?.src === "portal" && (["معتمد", "مكتمل", "مرفوض", "ملغى"].includes(r.status) || PIN.inquiryAnswered(r));
  },
  /* رُدّ على المنسق ولم يكتمل الإجراء: خانته «تم الرد». وإن عدّل المنسق طلبه بعد الرد عاد إلى «لم يُرد عليها» */
  replied(r) { const d = r?.data; return d?.src === "portal" && PIN.hasReply(r) && !PIN.requestDone(r) && r.status !== "بانتظار الموافقة" && !(String(d.portal_edit_at || "") > String(d.reply_at || r.updated_at || "")); },
  sentForApproval(r) { return r?.data?.src === "portal" && r.status === "بانتظار الموافقة" && !!r.data.done?.at; },
  requestState(r) {
    if (PIN.sentForApproval(r)) return PIN.hasReply(r) ? "تم الرد ورفع الطلب · بانتظار الموافقة" : "رُفع الطلب · بانتظار الموافقة";
    if (PIN.requestDone(r)) return PIN.hasReply(r) ? "تم الرد" : "انتهى الإجراء · لا رد نصّي";
    return PIN.hasReply(r) ? "تم الرد · الإجراء لم يكتمل" : "لم يُسجّل رد بعد";
  },
  partition(box, follow, reqs, dept, since) {
    const scoped = (reqs || []).filter(r => r.dept === dept && r.data?.src === "portal");
    const R = new Map(scoped.map(r => [String(r.id), r]));
    const open = (box || []).filter(x => {
      if (x.k !== "request") return true;
      const r = R.get(String(x.id));
      return r ? !PIN.requestDone(r) && !PIN.replied(r) && r.status !== "بانتظار الموافقة" : x.sum?.status !== "بانتظار الموافقة";
    });
    const done = scoped.filter(r => (PIN.requestDone(r) || PIN.sentForApproval(r)) && String(r.updated_at || r.created_at || "").slice(0,10) >= since);
    return { open, rep:scoped.filter(PIN.replied), done, followDone:(follow || []).filter(x => x.stage === "sent"), R };
  },
  counts(L) { const c = {}; for (const x of L || []) c[x.k] = (c[x.k] || 0) + 1; return c; },
};
if (typeof module !== "undefined") module.exports = PIN;
/*<PIN*/

S.pin = []; S.pinAt = 0;
S.pfu = [];
async function pinLoad(){ const [{ data, error }, F] = await Promise.all([sb.rpc("staff_portal_inbox"), sb.rpc("staff_portal_followup")]);
  S.pinErr = !!error; if (error) { if (!/غير مصرح/.test(error.message || "")) writeFail(error); return; } /* v385: ما رُفع وينتظر الموافقة لا ينتظر الموظف: مكانه «المعاملات المؤكدة» وحدها */
  S.pin = (data || []).filter(x => !(x.k === "request" && x.sum?.status === "بانتظار الموافقة"));
  /* v405: نسيت الرقم وما لم يُبلَّغ صاحبه من مصدر المتابعة، ولا يخرج من العدّاد حتى يُعلَّم */
  if (F.error) logErr("add188:followup", F.error); else { S.pfu = Array.isArray(F.data) ? F.data : []; S.pin = S.pin.filter(x => x.k !== "pin").concat(S.pfu.filter(x => x.stage !== "sent").map(x => ({ ...x, pk:x.aid || x.id }))); } S.pinAt = Date.now();
  /* جواب التجديد الواصل بعد فتح الصفحة: اسم مقدمه ورقمه ووقته من سجله لا من الموافقة */
  const late = S.pin.filter(x => x.k === "renew" && +new Date(S.renewAns.get(String(x.id))?.at || 0) !== +new Date(x.at || 0)).map(x => String(x.id));
  if (late.length) { const A = await sb.from("renew_answers").select("*").in("doc_no", late); if (A.error) logErr("add188:renewAns", A.error); else for (const a of A.data || []) S.renewAns.set(a.doc_no, a); }
  pinBadge(); }
/* مصدر واحد للعدد والقائمة والشارة والرئيسية: ما أكّده الموظف أو حذفه من القائمة (add341) لا يُعدّ ولا يُعرض (v663)، إلا جوابين متعارضين ينتظران حسمه (v722) */
const pinView = () => {
  return PIN.partition((S.pin || []).filter(x => x.sum?.two || !rrmHas(rrmKey(x.k, String(x.id)))), S.pfu, S.reqs, S.me ? jlSec() : "", addDays(TODAY,-90));
};
function pinDoneRequest(r){
  const d=r.data||{}, state=PIN.requestState(r), status=(r.status==="مرفوض"||r.status==="ملغى")?r.status:PIN.inquiryAnswered(r)&&!["معتمد","مكتمل"].includes(r.status)?"مكتمل":r.status;
  return `<article class="pv-r"><div class="pv-n"><b><span class="num">${esc(rqNo(r))}</span> · ${esc(rq5Kind(r))} · ${esc(d.by?.name || d.coord || "")}</b><span>${esc(d.subj || d.comm || "")}</span><span><span class="chip ${PIN.hasReply(r) ? "ok" : ""}">${esc(state)}</span> · ${esc(status)} · ${esc(fmtTime(r.updated_at || r.created_at))}</span></div><div class="pv-b"><button type="button" class="btn btn-ghost" data-pin="request|${esc(r.id)}">عرض الطلب</button></div></article>`;
}
function pinBadge(){ const b = document.querySelector('#nav [data-nav="portal"]'); if (!b) return; const n = pinView().open.length;
  let s = b.querySelector(".nb"); if (!s) { s = document.createElement("span"); s.className = "nb"; b.appendChild(s); } s.textContent = n || ""; s.hidden = !n; }
/* صف الطلب بكل أزراره في مكان واحد (v664، كانت ست وحدات تعدّله بعد الرسم): التجديد: نسخ الكتاب (add328)، تم التأكيد (add341)، لا يرغب (add335)، حذف (add343). والطلب: من أنجزه (add333) و«تم عمل اللازم» (add336) */
/* أزرار طلب التجديد في «طلبات البوابة» و«طلبات المنسقين»: نسخ الكتاب، والحسم عند جوابين، وتم التأكيد، ولا يرغب، وحذف من القائمة */
function pinRenewBtns(x, v){ const id = String(x.id), two = x.k === "renew" && x.sum?.two, rn = !two && pinRenewScope(x.k, id, v), key = rn ? rrmKey(x.k, id) : "";
  return (rn && x.k === "renew" ? `<button type="button" class="btn" data-rn2no="${esc(id)}">نسخ كتاب التجديد</button>` : "")
    + (two && S.canWrite ? `<button type="button" class="btn" data-rndec="نعم|${esc(id)}">يُجدَّد</button><button type="button" class="btn" data-rndec="لا|${esc(id)}">لا يُجدَّد</button>` : "")
    + (key && S.canWrite ? rrmBtn(key, x.comm) + `<button type="button" class="btn btn-ghost rt-no" data-pinno="${esc(x.k + "|" + id)}">لا يرغب بالتجديد</button>` + rn343Btn(key, x.comm) : ""); }
function pinRow(x, v){ const w = PIN.what(x), hot = x.score >= 85, id = String(x.id), pin = x.k + "|" + id, r = x.k === "request" ? v.R.get(id) : null, rk = r || (x.k === "request" ? (S.reqs || []).find(q => String(q.id) === id) : null);
  const two = x.k === "renew" && x.sum?.two, rn = !two && pinRenewScope(x.k, id, v), key = rn ? rrmKey(x.k, id) : "", done = rqDoneTx(rk);
  /* 21/12/2026 (تسهيل «تحتاج إجراء»): الصف كله يفتح الطلب، والشارة نوع الطلب الفعلي، وحالة الرد تظهر فقط إن رُدّ ولم يكتمل الإجراء */
  return `<div class="pv-r pin-r${hot ? " pv-new" : ""}" data-pin="${esc(pin)}"><div class="pv-n"><b><span class="chip ${hot ? "bad" : x.score >= 60 ? "warn" : ""}">${esc(rk ? rq5Kind(rk) : PIN.KIND[x.k] || x.k)}</span> ${esc(x.comm || "")}${x.who ? ` · ${esc(x.who)}` : ""}</b>${x.no ? `<span class="pin-no">رقم الطلب <b class="num">ط-${esc(x.no)}</b></span>` : ""}
      ${w ? `<span dir="auto" class="pin-w">${esc(w)}</span>` : ""}${r && PIN.hasReply(r) ? `<span class="chip ok">${esc(PIN.requestState(r))}</span>` : ""}
      <span class="s">${esc(x.k !== "renew" && x.at && String(x.at).length > 10 ? `أُرسل ${fmtTime(x.at)} · ` : "")}${PIN.ageTx(x.age)}${x.k === "renew" && x.due ? ` · ${PIN.days(TODAY, x.due) < 0 ? "انتهت الموافقة" : `بقي ${arCount(PIN.days(TODAY, x.due), "يوم")}`}` : ""}</span>`
    + (key ? rn343Line(rn343Src(x.k === "renew" ? id : "", rk)) : "")
    + (two ? `<span class="chip bad">جوابان مختلفان</span>${two.map(y => `<span>${esc(y.comm)}: <b>${y.answer === "نعم" ? "يريد التجديد" : "لا يريد التجديد"}</b></span>`).join("")}` : "")
    + (x.dup ? `<span class="chip warn">${esc(x.dup)}</span>` : "") + (x.clash ? `<span class="chip bad">متعارض: ${esc(x.clash)}</span>` : "") + (done ? `<span class="chip ok rq-dn">${esc(done)}</span>` : "")
    + `</div><div class="pv-b"><button type="button" class="btn btn-primary" data-pin="${esc(pin)}">فتح</button>`
    + pinRenewBtns(x, v) + `</div>` + (rk && rqDqOk(rk) ? rqDqBtn(rk) : "") + `</div>`; }
/* جوابان مختلفان من جاليتين على موافقة مشتركة: الموظف يحسم، والخادم يحفظ من حسم والجوابين (v721) */
async function rnDecide(t){ const [ans, no] = t.dataset.rndec.split("|"); if (!S.canWrite || t.disabled) return;
  if (!(await uiConfirm(`الموافقة ${no}: ${ans === "نعم" ? "تُجدَّد" : "لا تُجدَّد"}. يظهر القرار للمنسقَين في البوابة.`, { title:"حسم التجديد", ok:ans === "نعم" ? "يُجدَّد" : "لا يُجدَّد" }))) return;
  t.disabled = true; const { data, error } = await sb.rpc("renew_decide", { p_doc:no, p_answer:ans }); if (error) { t.disabled = false; return writeFail(error); }
  if (data) S.renewAns.set(no, data); await pinLoad(); render(); toast(ans === "نعم" ? "حُسم: تُجدَّد الموافقة" : "حُسم: لا تُجدَّد الموافقة"); }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-rndec]"); if (!t) return; ev.stopImmediatePropagation(); rnDecide(t); }, true);
function pinBody(){ const v = pinView(), A = PIN.rank(v.open, TODAY), C = A.filter(x => x.stage), L = A.filter(x => !x.stage), D = v.followDone.concat(v.done.map(r => ({request:r,sat:r.updated_at || r.created_at}))).sort((a, b) => String(b.sat).localeCompare(String(a.sat))), tab = ["rep", "done"].includes(S.f.pft) ? S.f.pft : "open";
  const tabs = `<nav class="rk-k pin3" role="tablist">${[["open", "لم يُرد عليها", A.length, "hand", "act"], ["rep", "تم الرد", v.rep.length, "chat", "wait"], ["done", "تم الإجراء", D.length, "checksq", "ok"]].map(([k, l, n, ic, cls]) => `<button type="button" role="tab" aria-selected="${k === tab}" class="rk-t ${esc(cls)}${k === tab ? " on" : ""}" data-pft="${k}"><span class="rk-ic">${ei(ic)}</span><b class="num">${n}</b><span class="rk-l">${esc(l)}</span></button>`).join("")}</nav>`;
  if (tab === "rep") return tabs + `<div class="sg-list">${v.rep.map(pinDoneRequest).join("") || `<div class="panel empty">لا طلبات رُدّ عليها وبقي إجراؤها.</div>`}</div>`;
  if (tab === "done") return tabs + `<div class="sg-list">${D.map(x => x.request ? pinDoneRequest(x.request) : pfCard(x)).join("") || `<div class="panel empty">لا إجراءات منجزة في آخر 90 يومًا.</div>`}</div>`;
  const top = tabs + (C.length ? `<div class="sg-list pf-l">${C.map(pfCard).join("")}</div>` : "");
  if (S.pinErr) return top + `<div class="check warn"><b>تعذّر تحميل الطلبات</b><span>قد لا تكون القائمة كاملة. اضغط «تحديث» أو أعد المحاولة بعد قليل.</span></div>` + (L.length ? `<div class="pv-list pin-list">` + L.map(x => pinRow(x, v)).join("") + `</div>` : "");
  if (!L.length) return C.length ? top : top + `<div class="rk-0"><b>كل الطلبات منجزة ✓</b><span>بارك الله في جهودكم، لا طلب ينتظركم الآن. أي طلب جديد يظهر هنا فورًا.</span></div>`;
  return top + `<div class="pv-list pin-list">` + L.map(x => pinRow(x, v)).join("") + `</div>`; }
function pinOpenN(){ return pinView().open.length; }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-pin],[data-pvt='inbox']"); if (!t || ev.target.closest("[data-rn2no],[data-pinno]")) return;
  if (t.dataset.pvt) { pinLoad().then(() => { if (S.view === "portal" && S.f.pvt === "inbox") render(); }); return; }
  const [k, ...r] = t.dataset.pin.split("|"), x = [...pinView().open, ...[...pinView().rep, ...pinView().done].map(q => ({k:"request",id:q.id}))].find(y => y.k === k && String(y.id) === r.join("|")); if (!x) return;
  const L = PIN.link(x);
  if (k === "request" && S.view === "portal" && S.reqs.some(q => String(q.id) === String(x.id))) return reqForm(x.id);
  if (L.pvt) { S.f.pvt = L.pvt; render(); window.scrollTo(0, 0); }
  else if (L.open) openLink(L.open);
  else if (L.go) go(L.go);
  else if (L.pinset) paPinOpen(L.pinset, x.who); });
/* الرئيسية: عدد واحد لطلبات البوابة بدل البنود المتفرقة (حسابات، تحديث بيانات، تقارير) */
hookOn("priorities", P0 => { const P = P0.filter(p => p.act?.go !== "portal"), L = pinView().open;
  if (L.length) { const c = PIN.counts(L), hot = PIN.rank(L, TODAY).filter(x => x.score >= 85).length;
    P.push({ w:hot ? 96 : 86, k:hot ? "bad" : "gold", t:`${arCount(L.length, "طلب")} من البوابة بانتظاركم${hot ? ` (${hot} عاجل)` : ""}`,
      s:Object.keys(c).map(k => `${c[k]} ${PIN.KIND[k]}`).join(" · "), act:{ go:"portal", f:{ pvt:"inbox" }, l:"فتح طلبات البوابة" } }); }
  return P.sort((a, b) => b.w - a.w); }, "add188:_prio188");
/* تحديث حي: إشعارات البوابة للفريق، وأي تغيّر في الطلبات، ومزامنة دورية والصفحة ظاهرة */
const PIN_NT = ["portal_signup", "portal_profile", "renew_answer", "sermon_report", "coord_report", "request_new", "sermon_rec", "portal_pin"];
let pinCh = null, pinT = 0;
/* بصمة ما يُعرض: مزامنة بلا جديد لا ترسم شيئًا */
const pinSig = () => JSON.stringify([S.pin, S.pfu, S.psign, S.pacc, S.pupd, (S.reqs || []).map(r => [r.id, r.status, r.updated_at])]);
let pinDrawn = "";
function pinSoon(){ clearTimeout(pinT); pinT = setTimeout(() => paLoad().then(() => { if (pinSig() === pinDrawn) return; if ($("#drawer").hidden && ["home", "portal", "inbox"].includes(S.view)) render(); else if (!$("#drawer").hidden) S.cmDirty = true; }), 250); }
function pinLive(){ if (!S.me || pinCh) return;
  pinCh = sb.channel("pin-" + S.me.id).on("postgres_changes", { event:"INSERT", schema:"public", table:"notifications", filter:`user_id=eq.${S.me.id}` }, p => { if (PIN_NT.includes(p.new?.kind)) pinSoon(); })
    .on("postgres_changes", { event:"*", schema:"public", table:"requests" }, p => { if ((p.new || p.old)?.data?.src === "portal" || p.eventType === "DELETE") pinSoon(); }).subscribe(); }
setInterval(() => { if (S.me && !document.hidden && Date.now() - S.pinAt > 85e3) pinSoon(); }, 30e3);
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.me && Date.now() - S.pinAt > 20e3) pinSoon(); });
hookOn("boot9", () => { pinLive(); }, "add188:_boot9s188");
/* ARC-02: سجل hooks بدل الغلاف (_after188) */ hookOn("afterRender:chain", function(v){ pinBadge(); if (["home", "portal", "inbox"].includes(v)) pinDrawn = pinSig(); }, "add188:ar1");
