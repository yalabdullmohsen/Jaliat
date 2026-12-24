/* ================= v238: محرك الإجراءات ومساعد إكمال المعاملة وربط الرادار (المسار D/E) =================
   - الإجراءات تعريفات بيانات (PROC_DEFS، JSON خالص بلا دوال): لكل خطوة الاسم والدور المسؤول والمهلة وشرط الاكتمال وموضع المعالجة.
     الشرط لغة صغيرة تقرأ حقولًا من «سياق» الكيان: {f, in|nin|ok|gt|eq} و{all|any|not}. المهلة {key: مفتاح قاعدة في «إعدادات المهل» (slaGet في add246), from: حقل تاريخ أو {نقطة بدء: حقل}}؛ بلا key = الموعد محسوب سلفًا في السياق.
     موضع المعالجة قائمة رموز يُؤخذ أول ما اكتملت حقوله: رموز openLink القائمة (req: act: permit: pact: wq: doc: bk:) و«sc» و«view:صفحة».
   - السياق يُبنى من الحقول الحقيقية فقط لكل كيان (pcCtx)، ولا يُكتب شيء: قراءة صرفة من S المحمّلة.
   - procState(kind, entity) يعيد الخطوات والحالية والمتأخر والتالي ونهاية المعاملة. مكشوف على window لغيره من الوحدات.
   - «مساعد إكمال المعاملة»: شريط في درج النشاط والطلب والتصريح والحجز (أغلفة على دوال الفتح)، وزر ينقل لموضع الخطوة.
   - الرادار والإحاطة: «انتقل للمعالجة» يفتح الكيان في موضع خطوته عبر procState، مع المسؤول. لا تعديل لمنطق الرادار في الخادم.
   - لا أتمتة لاعتماد مالي ولا لمراسلة: الخطوات البشرية تُعلَّم human وزرها ينقل للشاشة فقط. */
/*PC-PURE*/
const PROC_DEFS = {
  activity: { title: "معاملة نشاط جالية", fallback: "permits",
    ends: [ { when: { f: "req.status", in: ["مرفوض"] }, label: "رُفض الطلب، لا خطوات بعده" },
            { when: { f: "act.status", in: ["ملغى", "مؤجل"] }, label: "النشاط ملغى أو مؤجل، لا خطوات بعده" } ],
    steps: [
      { id: "request", name: "استلام طلب المنسق ومراجعته", role: "موظف القسم (الوارد)", sla: { key: "req.reply", from: "req.created" },
        done: { any: [ { f: "req.status", nin: ["جديد"] }, { all: [ { f: "req", ok: false }, { f: "act.id", ok: true } ] } ] },
        open: ["req:{req.id}", "act:{act.id}"] },
      { id: "letter", name: "كتاب وثيقة", role: "موظف القسم (المراسلات)", sla: { key: "act.letter", from: "req.created" },
        done: { any: [ { f: "doc", ok: true }, { f: "wq.id", ok: true }, { f: "req.status", in: ["بانتظار الموافقة", "معتمد"] } ] },
        open: ["req:{req.id}", "act:{act.id}"] },
      { id: "approval", name: "تسجيل الموافقة", role: "موظف القسم بعد رد الجهة المختصة", sla: { key: "act.approval", from: "req.created" },
        done: { any: [ { f: "docReg", ok: true }, { f: "req.status", in: ["معتمد"] } ] },
        open: ["wq:{wq.id}", "req:{req.id}", "doc:{doc}", "act:{act.id}"] },
      { id: "permit", name: "إصدار التصريح", role: "مُصدر التصاريح", sla: { from: "permitDue" },
        done: { f: "permit.cover", ok: true },
        open: ["pact:{need.id}", "permit:{permit.id}", "permits"] },
      { id: "exec", name: "التنفيذ وتأكيده", role: "منسق الجالية وإمام المسجد", sla: { key: "act.exec", from: { start: "start", end: "end" } },
        done: { f: "exec.n", gt: 0 },
        open: ["act:{act.id}", "act:{first.id}"] } ] },
  sc: { title: "طلب تصحيح سجل خطبة", fallback: "view:rewards",
    ends: [ { when: { f: "sc.status", in: ["rejected"] }, label: "رُفض الطلب وبقي السجل" } ],
    steps: [
      { id: "request", name: "طلب التصحيح بسبب مكتوب", role: "موظف الخطب", done: { f: "sc.id", ok: true }, open: ["sc"] },
      { id: "decide", name: "قرار الاعتماد", role: "رئيس القسم أو مدير النظام", human: true, sla: { key: "sc.decide", from: "sc.requested" },
        done: { f: "sc.status", in: ["approved", "rejected"] }, open: ["sc"] } ] },
  booking: { title: "حجز قاعة", fallback: "view:halls",
    ends: [ { when: { f: "bk.status", in: ["ملغى"] }, label: "الحجز ملغى" } ],
    steps: [
      { id: "request", name: "طلب الحجز", role: "موظف القسم", done: { f: "bk.id", ok: true }, open: ["bk:{bk.id}"] },
      { id: "decide", name: "قرار الحجز (تأكيد أو إلغاء)", role: "مسؤول القاعات", sla: { key: "booking.decide", from: "bk.day" },
        done: { any: [ { f: "bk.status", in: ["مؤكد", "منتهٍ"] }, { f: "reviewed", ok: true } ] }, open: ["bk:{bk.id}"] } ] },
  rewards: { title: "اعتماد مكافآت شهر", fallback: "view:rewards",
    steps: [
      { id: "sheet", name: "تسجيل خطب الشهر", role: "موظف الخطب", sla: { key: "rewards.sheet", from: "ymEnd" },
        done: { any: [ { f: "approved", ok: true }, { f: "sermons", gt: 0 }, { f: "sermons", eq: null } ] }, open: ["view:rewards"] },
      { id: "corr", name: "حسم طلبات التصحيح", role: "رئيس القسم أو مدير النظام", human: true,
        done: { any: [ { f: "approved", ok: true }, { f: "pendingSC", eq: 0 } ] }, open: ["sc"] },
      { id: "approve", name: "اعتماد الكشف (بشري فقط)", role: "رئيس القسم أو مدير النظام", human: true, sla: { key: "rewards.approve", from: "ymEnd" },
        done: { f: "approved", ok: true }, open: ["view:rewards"] } ] } };
const pcGet = (o, p) => String(p).split(".").reduce((v, k) => v == null ? undefined : v[k], o);
function pcCond(c, x){
  if (!c) return false;
  if (c.all) return c.all.every(k => pcCond(k, x));
  if (c.any) return c.any.some(k => pcCond(k, x));
  if (c.not) return !pcCond(c.not, x);
  const v = pcGet(x, c.f);
  if ("in" in c) return c.in.includes(v);
  if ("nin" in c) return v != null && v !== "" && !c.nin.includes(v);
  if ("gt" in c) return v != null && Number(v) > c.gt;
  if ("eq" in c) return v === c.eq;
  if ("ok" in c) return !!v === c.ok;
  return false; }
const pcDay = (iso, n) => { const d = new Date(String(iso || "").slice(0, 10) + "T12:00:00Z"); if (isNaN(d)) return ""; d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const pcDiff = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
const pcFill = (t, x) => { let miss = false; const s = String(t).replace(/\{([\w.]+)\}/g, (m, p) => { const v = pcGet(x, p); if (v == null || v === "") miss = true; return v == null ? "" : String(v); }); return miss ? "" : s; };
/* تقييم تعريف على سياق: الحالية أول خطوة غير مكتملة، والمتأخر ما تجاوز مهلته منها فصاعدًا، والتالية ما بعد الحالية */
function procEval(kind, x){
  const D = PROC_DEFS[kind]; if (!D || !x) return null;
  const today = x.today, end = (D.ends || []).find(e => pcCond(e.when, x));
  const steps = D.steps.map((s, i) => { const R = s.sla && s.sla.key ? slaGet(s.sla.key) : null;
    /* نقطة البدء من القاعدة إن كانت قابلة للاختيار (مثل بدء النشاط أو انتهائه) */
    const from = !s.sla ? "" : typeof s.sla.from === "object" ? s.sla.from[R && R.start] || Object.values(s.sla.from)[0] : s.sla.from;
    const base = from ? pcGet(x, from) : "", due = !base ? "" : R ? slaAddIn(R, base) : String(base).slice(0, 10);
    return { i, id: s.id, name: s.name, role: s.role, human: !!s.human, sla: s.sla ? s.sla.key || "" : "", op: slaIsOp(R), done: pcCond(s.done, x), due, open: (s.open || []).map(t => pcFill(t, x)).find(Boolean) || D.fallback || "" }; });
  const ci = end ? -1 : steps.findIndex(s => !s.done), cur = ci < 0 ? null : steps[ci];
  for (const s of steps) { s.late = !end && ci >= 0 && s.i >= ci && !s.done && !!s.due && s.due < today; s.lateDays = s.late ? pcDiff(s.due, today) : 0; }
  return { kind, title: D.title, steps, cur, next: ci < 0 ? null : steps[ci + 1] || null, late: steps.filter(s => s.late),
    end: end ? end.label : "", complete: !end && ci < 0, n: steps.length, nDone: steps.filter(s => s.done).length }; }

/* ---------- السياقات: من الحقول الحقيقية للكيانات القائمة؛ V بيئة القراءة (pcEnv في التطبيق، ومصطنعة في الاختبار) ---------- */
const PC_OFF = ["ملغى", "مؤجل"];
function pcActivityCtx(ent, V){
  const today = V.today; let req = ent.req || null, act = ent.act || null;
  if (!act && ent.permit) act = V.byId.get(ent.permit.act_id) || null;
  const doc = (act && act.doc) || (req && req.data && req.data.doc) || "";
  if (!req && doc) req = V.reqs.find(r => r.data && r.data.doc === doc) || null;
  const acts = act ? [act] : doc ? V.E.filter(e => e.doc === doc) : [];
  const live = acts.filter(e => !PC_OFF.includes(e.status));
  const permsOf = e => V.permits.filter(p => p.act_id === e.id && !p.revoked);
  /* التصريح يغطي النشاط: منتهٍ صدر له تصريح، أو تصريح ساري حتى نهايته أو نافذة تنبيه التجديد القادمة على الأقل (قاعدة permit.renew كالرادار) */
  const win = pcDay(today, slaWarn("permit.renew"));
  const cover = e => { const P = permsOf(e); if (!P.length) return false; if (e.end && e.end < today) return true;
    const need = e.end && e.end < win ? e.end : win; return P.some(p => p.until >= need); };
  const need = live.filter(e => !cover(e)), focus = act || live[0] || acts[0] || null;
  const P = focus ? permsOf(focus).sort((a, b) => String(b.until).localeCompare(String(a.until))) : [];
  const wq = doc ? (V.wq || []).find(w => w.no === doc || (w.refs || []).includes(doc)) || null : null;
  const reg = doc ? V.docBy[doc] : null;
  const ex = acts.map(e => V.exec(e.id)).filter(Boolean), start = (act && act.start) || acts.map(e => e.start).filter(Boolean).sort()[0] || (req && req.data && req.data.start) || "";
  const end = (act && act.end) || acts.map(e => e.end).filter(Boolean).sort().pop() || (req && req.data && req.data.end) || "";
  /* موعد التصريح: قبل انتهاء التصريح الساري غير الكافي (تجديد)، وإلا مدة permit.issue من تاريخ الموافقة (كالرادار) */
  const nf = need[0] ? permsOf(need[0]).filter(p => p.until >= today).sort((a, b) => String(b.until).localeCompare(String(a.until)))[0] : null;
  const permitDue = nf ? nf.until : reg && reg.date ? slaAdd("permit.issue", reg.date) : "";
  return { today, doc, docReg: !!reg, docDate: (reg && reg.date) || "", permitDue, start, end,
    req: req ? { id: req.id, status: req.status || "جديد", created: String(req.created_at || "").slice(0, 10) } : null,
    act: act ? { id: act.id, status: act.status || "", st: act.st || "" } : null, first: focus ? { id: focus.id } : null,
    wq: wq ? { id: wq.id } : null, need: need[0] ? { id: need[0].id } : null,
    permit: { cover: live.length > 0 && !need.length, id: P[0] ? P[0].id : "", n: P.length },
    exec: { n: ex.reduce((s, x) => s + (x.n || 0), 0), last: ex.map(x => x.last).sort().pop() || "" } }; }
const pcScCtx = (c, V) => ({ today: V.today, sc: c ? { id: c.id, status: c.status || "pending", requested: String(c.requested_at || "").slice(0, 10) } : null });
const pcBkCtx = (b, V) => ({ today: V.today, bk: b ? { id: b.id, status: b.status || "", day: b.day || "" } : null, reviewed: !!(b && (V.reviewed || []).includes(b.id)) });
function pcRwCtx(m, V){ const ym = String(m.ym || m || "").slice(0, 7), y = +ym.slice(0, 4), mo = +ym.slice(5, 7);
  const ymEnd = y && mo ? new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10) : "";
  return { today: V.today, ym, ymEnd, approved: (V.rh || []).some(r => r.month === ym), sermons: V.sermons ? V.sermons(ym) : null,
    pendingSC: (V.sc || []).filter(c => (c.status || "pending") === "pending" && String((c.snapshot || {}).fri || "").startsWith(ym)).length }; }
const PC_CTX = { activity: pcActivityCtx, sc: pcScCtx, booking: pcBkCtx, rewards: pcRwCtx };
const procStateIn = (kind, ent, V) => PC_CTX[kind] && ent ? procEval(kind, PC_CTX[kind](ent, V)) : null;
/*PC-PURE-END*/

/* بيئة القراءة الحية من بيانات التطبيق المحمّلة (بلا جلب جديد) */
function pcEnv(){
  return { today: TODAY, reqs: S.reqs || [], E: S.E || [], byId: S.byId || new Map(), docBy: typeof docBy === "object" ? docBy : {}, permits: S.permits || [], wq: S.wq || [],
    exec: id => (typeof actExec === "function" ? actExec(id) : null), sc: typeof SC === "object" ? SC.list : [], rh: typeof RH === "object" ? RH.rows : [],
    reviewed: typeof RD2 === "object" && RD2.board ? RD2.board.filter(b => b.cls === "reviewed").map(b => b.id) : [],
    sermons: ym => { if (typeof SR !== "object" || !SR.loaded || SR.y === null) return null; const k = `${SR.y}-${String(SR.m + 1).padStart(2, "0")}`; return k === ym ? SR.rows.size : null; } }; }
function procState(kind, ent){ try { return procStateIn(kind, ent, pcEnv()); } catch (e) { return null; } }
/* فتح موضع المعالجة: رمز openLink أو صفحة أو طلبات تصحيح الخطب */
function pcGo(tok){ if (!tok) return;
  if (tok.startsWith("view:")) { closeDrawer(); return go(tok.slice(5)); }
  if (tok === "sc") return typeof scOpen === "function" ? scOpen() : go("rewards");
  if (tok === "permits") { closeDrawer(); return go("permits"); }
  return openLink(tok); }
function procOpen(kind, ent){ const st = procState(kind, ent); const t = st && (st.cur ? st.cur.open : ""); if (t) pcGo(t); return st; }

/* ---------- مساعد إكمال المعاملة: شريط الخطوات ---------- */
const pcDue = s => !s.due ? "" : s.late ? `<b class="pc-late">${esc(slaLate(s.sla || { kind: s.op ? "" : "رسمية" }, s.lateDays))}</b>` : `${esc(slaDueWord(s.sla || { kind: s.op ? "" : "رسمية" }))} ${esc(fmt(s.due))}`;
function pcBar(st, here){
  if (!st) return "";
  const li = st.steps.map(s => { const c = s.done ? "done" : st.cur && s.i === st.cur.i ? (s.late ? "now late" : "now") : "wait";
    return `<li class="pc-s ${c}"${st.cur && s.i === st.cur.i ? ' aria-current="step"' : ""}><i aria-hidden="true">${s.done ? "✓" : s.i + 1}</i><span>${esc(s.name)}</span></li>`; }).join("");
  const c = st.cur, self = c && here && c.open === here;
  const btn = c && c.open && !self ? `<button type="button" class="btn btn-primary pc-go" data-pcgo="${esc(c.open)}">انتقل للمعالجة</button>` : "";
  const info = st.end ? `<span class="pc-end">${esc(st.end)}</span>`
    : !c ? `<span class="pc-ok">اكتملت خطوات المعاملة ✓</span>`
    : `<span class="pc-cur">الخطوة الحالية: <b>${esc(c.name)}</b></span><span class="pc-who">المسؤول: ${esc(c.role)}</span>${c.due ? `<span class="pc-due">${pcDue(c)}</span>` : ""}${st.next ? `<span class="pc-nx">التالية: ${esc(st.next.name)}</span>` : ""}${self ? `<span class="pc-here">تُعالَج من هذه النافذة</span>` : ""}`;
  return `<section class="pc-bar${c && c.late ? " is-late" : ""}" aria-label="مساعد إكمال المعاملة">
    <div class="pc-h"><b>${esc(st.title)}</b><span class="pc-n num">${st.nDone}/${st.n}</span></div>
    <ol class="pc-steps">${li}</ol>
    <div class="pc-info">${info}${btn}</div>${c && c.human ? `<p class="pc-hum">قرار بشري فقط، لا يُنفَّذ آليًا.</p>` : ""}</section>`; }
function pcInject(kind, ent, here){
  const b = $("#drawer:not([hidden]) .drawer-b"); if (!b || !ent) return;
  b.querySelector(":scope > .pc-bar")?.remove();
  const h = pcBar(procState(kind, ent), here); if (h) b.insertAdjacentHTML("afterbegin", h); }
/* خطوات المعاملة أعلى النافذة: بعد فتح الدرج مباشرة، وبعد اكتمال الدوال غير المتزامنة، ما دام الدرج للكيان نفسه */
function pcWrap(orig, kind, fk, ent, tok){
  return function(id){ const r = orig.apply(this, arguments);
    const put = () => { if (S.form && S.form.kind === fk && S.form.id === id) { const e = ent(id); if (e) pcInject(kind, e, tok + id); } };
    put(); if (r && typeof r.then === "function") r.then(put, () => {}); return r; }; }
const actFormPc = pcWrap(actFormAll, "activity", "act", id => id && S.byId?.get(id) ? { act: S.byId.get(id) } : null, "act:");
const reqFormPc = pcWrap(reqDrawer, "activity", "req", id => { const r = (S.reqs || []).find(x => x.id === id); return r ? { req: r } : null; }, "req:");
const permitPc = pcWrap(permitSheet, "activity", "permitv", id => { const p = (S.permits || []).find(x => x.id === id); return p && p.act_id && S.byId?.get(p.act_id) ? { permit: p } : null; }, "permit:");
const bkFormPc = pcWrap(bkFormAll, "booking", "bk", id => id ? (S.bks || []).find(x => x.id === id) || null : null, "bk:");

/* ---------- ربط الرادار والإحاطة: البند ← الكيان ← الخطوة ---------- */
function procFromRadar(r){
  if (!r) return null; const ref = r.ref || "";
  if (r.kind === "permit_expiring" && S.byId?.get(ref)) return { kind: "activity", ent: { act: S.byId.get(ref) } };
  if (r.kind === "approval_no_permit") { const L = (S.E || []).filter(e => e.doc === ref && !PC_OFF.includes(e.status));
    const a = L.find(e => !(S.permits || []).some(p => p.act_id === e.id && !p.revoked)) || L[0]; return a ? { kind: "activity", ent: { act: a } } : null; }
  if (r.kind === "coord_request" && r.view === "inbox") { const q = (S.reqs || []).find(x => String(x.id) === ref); return q ? { kind: "activity", ent: { req: q } } : null; }
  if (/^booking_/.test(r.kind) && ref) { const b = (S.bks || []).find(x => String(x.id) === ref); return b ? { kind: "booking", ent: b } : null; }
  if (r.kind === "sermon_correction") { const c = (typeof SC === "object" ? SC.list : []).find(x => String(x.id) === ref) || { id: ref, status: "pending", requested_at: r.at }; return { kind: "sc", ent: c }; }
  if (r.kind === "finance_gap" && ref) return { kind: "rewards", ent: { ym: ref } };
  return null; }
const pcRdFind = k => [...(typeof RD2 === "object" ? RD2.all : []), ...RD.list].find(r => rdKey(r) === k);
/* المسؤول: اسم الموظف من البند إن وُجد، وإلا دور الخطوة الحالية من التعريف */
function pcRdInfo(r){ const m = procFromRadar(r), st = m ? procState(m.kind, m.ent) : null, o = rdOwner(r);
  return { st, cur: st && st.cur, name: o, owner: o || (st && st.cur ? st.cur.role : "") }; }
function pcRdGo(r){ const m = procFromRadar(r), st = m ? procState(m.kind, m.ent) : null;
  if (st && st.cur && st.cur.open) return pcGo(st.cur.open); return rdOpen(r); }
/* البطاقة: زر واحد «انتقل للمعالجة» بدل «معالجة/عرض»، وسطر الخطوة والمسؤول فوق الإجراء */
function rd2Card(r){ let h = rd2CardBase(r); if (r.kind !== "booking_stale") {
  const k = esc(rdKey(r)), I = pcRdInfo(r);
  /* البطاقة تعرض اسم المسؤول في تفاصيلها إن وُجد، فالسطر يضيف دور الخطوة فقط بلا تكرار */
  const line = I.cur ? `<div class="pc-rd"><span>الخطوة: <b>${esc(I.cur.name)}</b>${I.cur.late ? ` · <b class="pc-late">${esc(slaLate(I.cur.sla || { kind: I.cur.op ? "" : "رسمية" }, I.cur.lateDays))}</b>` : ""}</span><span>${I.name ? "الدور" : "المسؤول"}: <b>${esc(I.cur.role)}</b></span></div>` : "";
  h = h.replace(new RegExp(`data-rdgo="${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}">(?:معالجة|عرض)</button>`), `data-pcrd="${k}">انتقل للمعالجة</button>`)
    .replace(/<div class="rd-act">/, line + `<div class="rd-act">`); }
  const ak = alertKey(r, "radar"); if (!ak) return h;
  return h.replace(/(<span class="rd-kind">[\s\S]*?<\/span>)/, `$1${akTags(ak, "radar")}`).replace(/^<article class="rd-card([^"]*)"/, `<article class="rd-card$1" data-ak="${esc(ak)}"`); };
/* الإحاطة: كل سطر يمر بـ procState، ويعرض المسؤول والخطوة، ونص «انتقل للمعالجة» بدل السهم */
function rdBrief238(h){
  return h.replace(/<button type="button" class="rd-li( sm)?" data-rdgo="([^"]*)">([\s\S]*?)<\/button>/g, (m, sm, k, inner) => {
    if (/^booking_stale:/.test(k)) return m; const r = pcRdFind(k.replace(/&quot;/g, '"').replace(/&amp;/g, "&")); if (!r) return m;
    const I = pcRdInfo(r), who = [I.cur ? "الخطوة: " + I.cur.name : "", I.owner ? "المسؤول: " + I.owner : ""].filter(Boolean).join(" · ");
    if (sm) return `<button type="button" class="rd-li sm" data-pcrd="${k}" title="${esc(who ? who + " · انتقل للمعالجة" : "انتقل للمعالجة")}">${inner}</button>`;
    return `<button type="button" class="rd-li" data-pcrd="${k}" aria-label="${esc(r.title + "، انتقل للمعالجة")}">${inner
      .replace(/<\/span><\/span>(<span class="rd-ar")/, `</span>${who ? `<span class="pc-bw">${esc(who)}</span>` : ""}</span>$1`)
      .replace(/<span class="rd-ar" aria-hidden="true">‹<\/span>/, `<span class="pc-goi"><span>انتقل للمعالجة</span> ‹</span>`)}</button>`; }); }
function rdBrief(){ return rdBrief238(rdBrief230(rdBrief218(rdBriefBase.apply(this, arguments)))); }

document.addEventListener("click", ev => { const t = ev.target.closest("[data-pcgo],[data-pcrd]"); if (!t) return; ev.preventDefault(); ev.stopPropagation();
  if (t.dataset.pcgo !== undefined) return pcGo(t.dataset.pcgo);
  const r = pcRdFind(t.dataset.pcrd); if (r) pcRdGo(r); });
Object.assign(window, { PROC_DEFS, procState, procOpen, procFromRadar });
