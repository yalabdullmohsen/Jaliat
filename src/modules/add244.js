/* ================= v244: «منظومة واحدة» للتنبيهات + الإغلاق الإداري البشري في مركز المعاملات =================
   1) مفتاح موحد لكل حالة (النوع:المعرّف) عبر window.alertKey(item, src) لكل مصدر: الرادار (radar) والالتزامات (oblig)
      وصندوق عملي (inbox) والرئيسية (home) ومركز المعاملات (tx). البند نفسه يظهر مرة واحدة في كل شاشة ومعه وسم مصادره الأخرى،
      والتأجيل أو الإغلاق في الرادار (radar_state) يُحترم في البقية: لا يظهر فيها ويُذكر عدده. أغلفة على دوال الرسم فقط؛
      لا تعديل لمنطق الرادار أو الالتزامات في الخادم ولا لأي بيانات.
   2) مركز المعاملات يقرأ tx_list_cls (التصنيف: متأخرة فعليًا / تاريخية تحتاج إغلاقًا إداريًا / مغلقة إداريًا)، مع رجوع إلى tx_list.
      الإغلاق الإداري قرار بشري بسبب (5 أحرف فأكثر) عبر tx_admin_close، وإعادة الفتح للمدير عبر tx_admin_reopen. لا إصدار تصاريح
      ولا إغلاق تلقائي، ولا يتغير أي سجل أصلي.
   3) المساعد المحلي (add234): «الخطوة التالية» تبدأ بالحالة الموحدة، وأعلى بند يمر بمحرك الإجراءات procState لخطوته ومسؤوله. */

/*AK-PURE*/
const AK_SRC = { radar:"الرادار", oblig:"الالتزامات", inbox:"صندوق عملي", home:"الرئيسية", tx:"مركز المعاملات" };
/* المفتاح الموحد. ctx اختياري لحل المراجع غير المباشرة: { permitAct(no|id) ← act_id, reqId(ref) ← id, wqId(no|id) ← id, wqApproval(id) ← رقم الموافقة } */
function akKey(x, src, ctx){
  if (!x) return ""; ctx = ctx || {}; const s = v => String(v == null ? "" : v), ref = s(x.ref), id = s(x.id);
  if (src === "radar") {
    switch (x.kind) {
      case "permit_expiring": return "permit_end:" + ref;
      case "approval_no_permit": return "approval:" + ref;
      case "coord_request": return x.view === "inbox" ? "request:" + ref : (/تعديل|تحديث/.test(x.title || "") ? "pupd:" : "signup:") + ref.slice(0, 8);
      case "task_overdue": return "task:" + ref;
      case "booking_urgent": return "booking:" + ref;
      case "sermon_correction": return "sc:" + ref;
      case "finance_gap": return "month:" + ref;
      case "friday_no_khatib": return "khatib:" + ref;
      default: return "radar:" + x.kind + ":" + ref; } }
  if (src === "oblig") {
    switch (x.kind) {
      case "permit_expiry": { const a = ctx.permitAct && ctx.permitAct(ref); return a ? "permit_end:" + a : "permit:" + ref; }
      case "approval_no_permit": return "approval:" + ref;
      case "reward_month": return "month:" + ref;
      case "request_reply": if (x.view === "inbox") { const q = ctx.reqId && ctx.reqId(ref); return "request:" + (q || ref); }
        return (/تحديث|تعديل/.test(x.title || "") ? "pupd:" : "signup:") + ref.slice(0, 8);
      case "wq_no_follow": { const w = ctx.wqId && ctx.wqId(ref); return "wq:" + (w || ref); }
      default: return "oblig:" + x.kind + ":" + ref; } }
  if (src === "inbox") {
    switch (x.k) {
      case "task": return "task:" + id;
      case "req": return "request:" + id;
      case "pupd": return "pupd:" + id.slice(0, 8);
      case "sc": return "sc:" + id;
      case "bk": return "booking:" + id;
      case "permit": if (id.startsWith("wq")) { const n = ctx.wqApproval && ctx.wqApproval(id.slice(2)); return n ? "approval:" + n : "wq:" + id.slice(2); } return "grant:" + id;
      default: return "inbox:" + x.k + ":" + id; } }
  if (src === "home") {
    const o = s(x.open), i = o.indexOf(":"), p = i < 0 ? o : o.slice(0, i), v = i < 0 ? "" : o.slice(i + 1);
    if (p === "task") return "task:" + v; if (p === "req") return "request:" + v; if (p === "bk") return "booking:" + v;
    if (p === "doc") return "approval_end:" + v;
    if (p === "act") return /التصريح/.test(x.t || "") ? "permit_end:" + v : /تعارض/.test(x.t || "") ? "conflict" : "act:" + v;
    return "home:" + o + ":" + s(x.t); }
  if (src === "tx") {
    const r = s(x.ref), k = r.slice(0, 3), v = r.slice(3);
    return k === "ap:" ? "approval:" + v : k === "wq:" ? "wq:" + v : k === "rq:" ? "request:" + v : k === "pp:" ? "pupd:" + v.slice(0, 8) : "tx:" + r; }
  return ""; }
/* حالة البند في الرادار: snoozed/closed تُخفيه من بقية الشاشات */
const akMutedSt = r => !!r && (r.st === "snoozed" || r.st === "closed");
/* بلا تكرار: يبقى أول ظهور لكل مفتاح، ويُسقط المكتوم (مؤجل/مغلق في الرادار) */
function akDedupe(L, keyOf, muted){ const seen = new Set(), out = []; let hid = 0;
  for (const x of L) { const k = keyOf(x); if (k && muted && muted(k)) { hid++; continue; } if (k && seen.has(k)) continue; if (k) seen.add(k); out.push(x); }
  return { list:out, hidden:hid }; }
/* الوسوم: المصادر الأخرى غير الشاشة الحالية، بترتيب ثابت */
const akOthers = (srcs, here) => Object.keys(AK_SRC).filter(s => s !== here && srcs && (srcs.has ? srcs.has(s) : srcs.includes(s)));
/*AK-PURE-END*/

/* ---------- الربط بالبيانات المحمّلة ---------- */
const AK = { at:0, idx:null, busy:false };
function akCtx(){ return {
  permitAct: r => { const p = (S.permits || []).find(x => x.no === r || x.id === r); return p ? p.act_id : ""; },
  reqId: r => { const q = (S.reqs || []).find(x => `ط-${x.no}` === r || String(x.id) === r || String(x.id).startsWith(r)); return q ? q.id : ""; },
  wqId: r => { const w = (S.wq || []).find(x => x.no === r || x.id === r); return w ? w.id : ""; },
  wqApproval: id => { const w = (S.wq || []).find(x => x.id === id); if (!w) return ""; try { return (typeof wqRegNo === "function" && wqRegNo(w)) || w.no || ""; } catch (e) { return w.no || ""; } } }; }
function alertKey(x, src){ try { return akKey(x, src, akCtx()); } catch (e) { return ""; } }
const akRadarAll = () => typeof RD2 === "object" && RD2.all && RD2.all.length ? RD2.all : (typeof RD === "object" ? RD.list || [] : []);
/* الفهرس الموحد: مفتاح ← { src: مصادره، radar: بند الرادار وحالته } من كل ما هو محمّل أصلًا (لا جلب جديد)، يُخزَّن ثانية واحدة */
function alertIndex(force){
  if (!force && AK.idx && Date.now() - AK.at < 1000) return AK.idx;
  if (AK.busy) return AK.idx || new Map(); AK.busy = true;
  const M = new Map(), c = akCtx(), put = (k, s, it) => { if (!k) return; let e = M.get(k); if (!e) M.set(k, e = { src:new Set(), items:{} }); e.src.add(s); if (!e.items[s]) e.items[s] = it; };
  try {
    for (const r of akRadarAll()) { const k = akKey(r, "radar", c); put(k, "radar", r); const e = M.get(k); if (e && (!e.radar || r.st === "open")) e.radar = r; }
    for (const r of (typeof OB === "object" ? OB.all || OB.list || [] : [])) put(akKey(r, "oblig", c), "oblig", r);
    try { for (const x of (typeof _ibCollect244 === "function" ? _ibCollect244() : [])) put(akKey(x, "inbox", c), "inbox", x); } catch (e) { logErr("add244:82", e); }
    try { for (const f of [_wsTasks244, _wsActions244, _wsDates244]) for (const x of f()) put(akKey(x, "home", c), "home", x); } catch (e) { logErr("add244:83", e); }
    for (const r of (typeof TX === "object" ? TX.all || [] : [])) if (r.open || r.cls === "closed") put(akKey(r, "tx", c), "tx", r);
  } finally { AK.busy = false; }
  AK.idx = M; AK.at = Date.now(); return M; }
function alertState(k){ const e = alertIndex().get(k); return e ? { key:k, sources:[...e.src], radar:e.radar || null, muted:akMutedSt(e.radar) } : { key:k, sources:[], radar:null, muted:false }; }
const akMuted = k => akMutedSt(alertIndex().get(k)?.radar);
const akTags = (k, here) => { const e = alertIndex().get(k); const o = e ? akOthers(e.src, here) : [];
  return o.length ? `<span class="ak-tags" title="البند نفسه يظهر أيضًا في: ${esc(o.map(s => AK_SRC[s]).join("، "))}"><span class="ak-l">أيضًا في</span>${o.map(s => `<span class="ak-t ak-${s}">${esc(AK_SRC[s])}</span>`).join("")}</span>` : ""; };
const akMutedNote = (n, what) => n ? `<p class="ak-muted">${ei("hourglass")}${arCount(n, "بند")} مؤجل أو مغلق في الرادار لا ${n === 1 ? "يظهر" : "تظهر"} في ${esc(what)}. <button type="button" class="lnk" data-go="radar">عرضها في الرادار</button></p>` : "";

/* ---------- صندوق عملي ---------- */
const _ibCollect244 = ibCollect;
ibCollect = function(){ const c = akCtx(), r = akDedupe(_ibCollect244.apply(this, arguments), x => (x._ak = akKey(x, "inbox", c)), akMuted); WB.muted = r.hidden; return r.list; };
const _vMyInbox244 = vMyInbox;
vMyInbox = function(){ const h = _vMyInbox244.apply(this, arguments), by = new Map((WB.list || []).map(x => [x.key, x]));
  return h.replace(/<article class="ib-row([^"]*)">([\s\S]*?)<\/article>/g, (m, cl, inner) => { const k = (inner.match(/data-ibo="([^"]*)"/) || [])[1], x = k && by.get(k.replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
      if (!x || !x._ak) return m; return `<article class="ib-row${cl}" data-ak="${esc(x._ak)}">${inner.replace(/(<span class="ib-kind">[\s\S]*?<\/span>)/, `$1${akTags(x._ak, "inbox")}`)}</article>`; })
    .replace(`<div class="ib-list">`, akMutedNote(WB.muted, "صندوق عملي") + `<div class="ib-list">`); };

/* ---------- الالتزامات: القائمة الخام OB.all، والظاهر OB.list بلا تكرار ولا مكتوم (الفهرس والعدّاد يقرآن الظاهر نفسه) ---------- */
const _obLoad244 = obLoad;
obLoad = async function(){ await _obLoad244.apply(this, arguments); OB.all = (OB.list || []).slice(); akObFilter(); };
function akObFilter(){ if (!OB.all) OB.all = (OB.list || []).slice(); const c = akCtx(), r = akDedupe(OB.all, x => (x._ak = akKey(x, "oblig", c)), akMuted); OB.list = r.list; OB.muted = r.hidden; }
const _vOblig244 = vOblig;
vOblig = function(){ if (OB.loaded) akObFilter(); const h = _vOblig244.apply(this, arguments);
  return h.replace(/<article class="ob-card">([\s\S]*?)<\/article>/g, (m, inner) => { const i = (inner.match(/data-obo="(\d+)"/) || [])[1], x = i != null ? OB.list[+i] : null;
      if (!x || !x._ak) return m; return `<article class="ob-card" data-ak="${esc(x._ak)}">${inner.replace(/(<span class="ob-kind">[\s\S]*?<\/span>)/, `$1${akTags(x._ak, "oblig")}`)}</article>`; })
    .replace(`<div class="ob-grid">`, akMutedNote(OB.muted, "الالتزامات") + `<div class="ob-grid">`); };

/* ---------- الرئيسية: «ماذا عليّ اليوم» أولًا بلا تكرار، والإحاطة لا تعيد ما ظهر فوقها ---------- */
const _wsTasks244 = wsTasks, _wsActions244 = wsActions, _wsDates244 = wsDates;
const WSK = { seen:new Set(), muted:0 };
const akWs = orig => function(){ const c = akCtx(), out = [];
  for (const x of orig.apply(this, arguments)) { const k = x._ak = akKey(x, "home", c); if (akMuted(k)) { WSK.muted++; continue; } if (WSK.seen.has(k)) continue; WSK.seen.add(k); out.push(x); }
  return out; };
wsTasks = akWs(_wsTasks244); wsActions = akWs(_wsActions244); wsDates = akWs(_wsDates244);
const _wsCol244 = wsCol;
wsCol = function(title, ic, L){ const h = _wsCol244.apply(this, arguments); let i = 0;
  return h.replace(/<li class="ws-i([^"]*)">([\s\S]*?)<\/li>/g, (m, cl, inner) => { const x = (L || [])[i++]; if (!x || !x._ak) return m;
    return `<li class="ws-i${cl}" data-ak="${esc(x._ak)}">${inner.replace(/(<b>[\s\S]*?<\/b>)/, `$1${akTags(x._ak, "home")}`)}</li>`; }); };
const _vHome244 = vHome;
vHome = function(){ WSK.seen = new Set(); WSK.muted = 0; AK.at = 0;
  let h = _vHome244.apply(this, arguments);
  /* الإحاطة: سطر الرادار الذي ظهر في «ماذا عليّ اليوم» يُحذف منها، والباقي يحمل مفتاحه */
  const c = akCtx(); let dup = 0;
  h = h.replace(/<button type="button" class="rd-li( sm)?"([^>]*?)data-(pcrd|rdgo)="([^"]*)"([^>]*)>([\s\S]*?)<\/button>/g, (m, sm, a1, attr, k, a2, inner) => {
    const rk = k.replace(/&quot;/g, '"').replace(/&amp;/g, "&"), r = akRadarAll().find(x => rdKey(x) === rk); if (!r) return m;
    const ak = akKey(r, "radar", c); if (WSK.seen.has(ak)) { dup++; return ""; }
    return `<button type="button" class="rd-li${sm || ""}"${a1}data-${attr}="${k}"${a2} data-ak="${esc(ak)}">${inner}</button>`; });
  if (dup) h = h.replace(/(<div class="rd-col rd-main"><div class="rd-ch"><span>الأهم الآن<\/span><\/div>)/, `$1<div class="ak-dupn">${arCount(dup, "بند")} من الرادار ${dup === 1 ? "مذكور" : "مذكورة"} أعلاه في «ماذا عليّ اليوم» بوسم «الرادار»</div>`);
  if (WSK.muted) h = h.replace(/(<section class="panel ws-today"[\s\S]*?<div class="ws-g">)/, m => m.replace(`<div class="ws-g">`, akMutedNote(WSK.muted, "الرئيسية") + `<div class="ws-g">`));
  return h; };

/* ---------- الرادار: وسم المصادر الأخرى على البطاقة ---------- */
const _rd2Card244 = rd2Card;
rd2Card = function(r){ const h = _rd2Card244.apply(this, arguments), k = alertKey(r, "radar"); if (!k) return h;
  return h.replace(/(<span class="rd-kind">[\s\S]*?<\/span>)/, `$1${akTags(k, "radar")}`).replace(/^<article class="rd-card([^"]*)"/, `<article class="rd-card$1" data-ak="${esc(k)}"`); };

/* ---------- مركز المعاملات: التصنيف والإغلاق الإداري ---------- */
const TX_CLS = [["late", "متأخرة فعليًا"], ["hist", "تاريخية تحتاج إغلاقًا"], ["closed", "مغلقة إداريًا"]];
TX.f.cls = TX.f.cls || "";
txLoad = async function(){
  const my = ++TX.seq, f = TX.f, on = txFilterOn(f) || !!f.cls; TX.busy = true;
  const call = p => rpcList(TX.fn || "tx_list_cls", { p_filter:p }, "ref");
  const fresh = TX.loaded && Date.now() - TX.at < 3e5;
  let all = fresh ? { data:TX.all, error:null } : await call({ closed:true });
  if (((all.error && !all.error.incomplete) || (!all.error && !Array.isArray(all.data))) && !TX.fn) { TX.fn = "tx_list"; all = await call({}); } /* الترحيل غير مطبّق بعد: السلوك السابق */
  const p = txPayload(f); if (f.cls) p.cls = f.cls;
  const flt = on ? await call(p) : null;
  if (my !== TX.seq) return;
  TX.busy = false; TX.loaded = true;
  const e = all.error || flt?.error; TX.err = e ? rpcErr(e, "تعذّر تحميل المعاملات الآن، وبقية الصفحات تعمل كالمعتاد") : "";
  if (!all.error) { if (all.data !== TX.all) TX.at = Date.now(); TX.all = all.data || []; }
  TX.list = on ? (flt?.data || []) : TX.all.filter(r => r.cls !== "closed");
  AK.at = 0;
  if (matchMedia("(min-width: 761px)").matches && !TX.list.some(r => r.ref === TX.sel)) TX.sel = TX.list[0]?.ref || "";
  if (TX.sel) txTimeline(TX.sel); };
const _txFilters244 = txFilters;
txFilters = function(){ const A = TX.all; TX.all = A.filter(r => r.cls !== "closed"); let h; try { h = _txFilters244.apply(this, arguments); } finally { TX.all = A; }
  if (!A.some(r => r.cls)) return h; /* tx_list القديمة بلا تصنيف */
  const n = k => A.filter(r => r.cls === k).length;
  const seg = `<div class="seg tx-cls" role="group" aria-label="التصنيف">${TX_CLS.map(([k, l]) => `<button type="button" data-txcls="${k}" aria-pressed="${TX.f.cls === k}" class="tx-c-${k}">${l} <span class="num">${n(k)}</span></button>`).join("")}</div>`;
  h = h.replace(`<div class="tx-f2">`, seg + `<div class="tx-f2">`);
  return TX.f.cls && !/data-txclear/.test(h) ? h.replace(/<\/div><\/div>$/, `<button type="button" class="btn btn-ghost" data-txclear>مسح التصفية</button></div></div>`) : h; };
const _txListHTML244 = txListHTML;
txListHTML = function(){ const h = _txListHTML244.apply(this, arguments), by = new Map(TX.list.map(r => [r.ref, r]));
  return h.replace(/<button type="button" class="tx-row([^"]*)" data-txsel="([^"]*)"([^>]*)>([\s\S]*?)<\/button>/g, (m, cl, ref, rest, inner) => {
    const r = by.get(ref.replace(/&quot;/g, '"').replace(/&amp;/g, "&")); if (!r) return m; const k = alertKey(r, "tx"), t = r.open ? akTags(k, "tx") : "";
    return `<button type="button" class="tx-row${cl}${r.cls ? " tx-k-" + esc(r.cls) : ""}" data-txsel="${ref}"${rest} data-ak="${esc(k)}">${t ? inner.replace(/(<span class="tx-subj">)/, `<span class="tx-akr">${t}</span>$1`) : inner}</button>`; }); };
const txCanClose = () => !!S.me && S.canWrite && (S.admin || S.role === "editor" || S.me.role === "editor" || S.me.role === "admin");
const txIsAdmin = () => !!S.admin || S.role === "admin" || S.me?.role === "admin";
function txAcBox(r){
  if (!r || !r.cls) return "";
  if (r.cls === "closed") { const c = r.closed || {}, who = c.by ? txOwner(c.by) : "";
    return `<section class="tx-ac closed"><h4>مغلقة إداريًا</h4><p class="tx-acw">السبب: ${esc(c.reason || "")}${who ? ` · ${esc(who)}` : ""}${c.at ? ` · ${esc(fmtTime(c.at))}` : ""}</p>
      ${txIsAdmin() ? `<label class="tx-acl">سبب إعادة الفتح<textarea class="f" id="tx-ror" rows="2" maxlength="400" placeholder="لماذا تُعاد المعاملة للمتابعة؟"></textarea></label><div class="tx-acts"><button type="button" class="btn" data-txro="${esc(r.ref)}">إعادة فتح</button></div>` : `<p class="tx-hint">إعادة الفتح للمدير.</p>`}</section>`; }
  if (!txCanClose() || !(r.cls === "hist" || r.cls === "late")) return "";
  return `<section class="tx-ac ${r.cls}"><h4>إغلاق إداري</h4>
    <p class="tx-acw">${r.cls === "hist" ? "معاملة سابقة لبدء التتبع في النظام. إن تحققت أنها لا تحتاج إجراءً الآن فأغلقها إداريًا بسبب واضح، وإن كان النشاط قائمًا فنفّذ خطوتها أعلاه." : "قرار بشري فقط: لا يُصدر تصريحًا ولا يغيّر الكتاب أو الموافقة، بل يخرج المعاملة من المتأخر مع سببك."}</p>
    <label class="tx-acl">السبب (5 أحرف على الأقل)<textarea class="f" id="tx-acr" rows="2" maxlength="400" placeholder="مثال: النشاط انتهى قبل بدء نظام التصاريح، والتصريح صدر ورقيًا"></textarea></label>
    <div class="tx-acts"><button type="button" class="btn" data-txac="${esc(r.ref)}">إغلاق إداري</button></div></section>`; }
const _txDetailHTML244 = txDetailHTML;
txDetailHTML = function(){ const h = _txDetailHTML244.apply(this, arguments), r = txFind(TX.sel); if (!r) return h;
  const k = alertKey(r, "tx"), t = r.open ? akTags(k, "tx") : "", st = r.open ? alertState(k) : null;
  const rd = st?.radar && st.radar.st !== "open" ? `<span class="chip">${st.radar.st === "snoozed" ? "مؤجلة في الرادار" : "مغلقة في الرادار"}</span>` : "";
  let o = h.replace(/(<\/header>)/, `${t || rd ? `<div class="tx-akd">${t}${rd}</div>` : ""}$1`).replace(/(<section class="tx-sec">)/, txAcBox(r) + "$1");
  /* التاريخية: الزر الأساسي ينقل لنموذج الإغلاق، والخطوة الأصلية (مثل إصدار التصريح) زر ثانوي بعد التحقق */
  if (r.cls === "hist" && r.next_tok && txCanClose()) o = o.replace(/<button type="button" class="btn btn-primary" data-txdo="([^"]*)">[^<]*<\/button>/,
    (m, tok) => `<button type="button" class="btn btn-primary" data-txfocus>مراجعة وإغلاق إداري</button><button type="button" class="btn btn-ghost" data-txdo="${tok}">${/^pact:/.test(r.next_tok) ? "إصدار التصريح بعد التحقق" : "فتح الخطوة الأصلية"}</button>`);
  return o; };
async function txAdminAct(kind, ref){
  const el = $(kind === "close" ? "#tx-acr" : "#tx-ror"), why = String(el?.value || "").trim();
  if (why.length < 5) { el?.focus(); return toast(kind === "close" ? "اكتب سبب الإغلاق (5 أحرف على الأقل)" : "اكتب سبب إعادة الفتح (5 أحرف على الأقل)"); }
  if (kind === "close" && !(await uiConfirm("لا يُصدر تصريحًا ولا يغيّر أي سجل، ويُحفظ السبب باسمك.", { title:"إغلاق إداري لهذه المعاملة؟", ok:"إغلاق المعاملة", tone:"warn" }))) return;
  const { error } = await sb.rpc(kind === "close" ? "tx_admin_close" : "tx_admin_reopen", { p_ref:ref, p_reason:why });
  if (error) return toast(error.message || "تعذّر الحفظ");
  toast(kind === "close" ? "أُغلقت المعاملة إداريًا" : "أُعيد فتح المعاملة");
  TX.at = 0; TX.loaded = false; TX.tl[ref] = null; await txLoad();
  if (!TX.list.some(x => x.ref === ref) && kind === "close" && !matchMedia("(min-width: 761px)").matches) TX.mob = "list";
  txPaint(); const f = $(".tx-f"); if (f) f.outerHTML = txFilters(); }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-txcls],[data-txac],[data-txro],[data-txfocus]"); if (!t) return; ev.preventDefault(); ev.stopPropagation();
  const d = t.dataset;
  if (d.txfocus !== undefined) { const a = $("#tx-acr"); if (a) { a.scrollIntoView({ block:"center", behavior:"smooth" }); a.focus({ preventScroll:true }); } return; }
  if (d.txcls !== undefined) { TX.f.cls = TX.f.cls === d.txcls ? "" : d.txcls; TX.more = 0; return txLoad().then(() => { txPaint(); const f = $(".tx-f"); if (f) f.outerHTML = txFilters(); }); }
  t.disabled = true; txAdminAct(d.txac !== undefined ? "close" : "reopen", d.txac ?? d.txro).finally(() => { t.disabled = false; }); }, true);
/* «مسح التصفية» في add221 يعيد TX.f بلا cls: نعيد الحقل */
document.addEventListener("click", ev => { if (ev.target.closest("[data-txclear]")) TX.f.cls = ""; }, true);

/* ---------- الشاشات خارج الرئيسية تحتاج حالة الرادار لاحترام التأجيل/الإغلاق ---------- */
/* ARC-02: سجل hooks بدل الغلاف (_afterRender244) */
hookOn("afterRender:chain", function(v){ if (["myinbox", "oblig", "txc"].includes(v) && typeof RD === "object" && !RD.loaded && !RD.busy && typeof rdLoad === "function")
    rdLoad().then(() => { AK.at = 0; if (S.view === v && $("#drawer").hidden) { if (v === "txc") txPaint(); else render(); } }).catch(e => (logErr("add244", e))); }, "add244:ar1");

/* ---------- المساعد المحلي: الحالة الموحدة + procState ---------- */
const _axNext244 = axNext;
axNext = function(c){ const o = _axNext244.apply(this, arguments); let L = [], src = [];
  try {
    const M = alertIndex(true), all = [...M.entries()], open = all.filter(([, e]) => !akMutedSt(e.radar) && [...e.src].some(s => s !== "tx")), muted = all.filter(([, e]) => akMutedSt(e.radar)).length;
    const cnt = s => open.filter(([, e]) => e.src.has(s)).length, multi = open.filter(([, e]) => [...e.src].filter(s => s !== "tx").length > 1).length;
    const ent = c && c.ent && c.ent.kind === "act" ? c.ent.rec : null;
    if (ent) { const keys = ["permit_end:" + ent.id, ent.doc ? "approval:" + ent.doc : ""].filter(Boolean), hit = keys.map(k => [k, M.get(k)]).filter(x => x[1]);
      const st = typeof procState === "function" ? procState("activity", { act:ent }) : null;
      if (hit.length) L.push(`الحالة الموحدة: هذا النشاط ظاهر في ${[...new Set(hit.flatMap(([, e]) => [...e.src]))].map(s => AK_SRC[s]).join("، ")}${hit.some(([, e]) => akMutedSt(e.radar)) ? " (مؤجل أو مغلق في الرادار)" : ""}.`);
      if (st && st.cur) L.push(`محرك الإجراءات: الخطوة الحالية «${st.cur.name}»، المسؤول: ${st.cur.role}${st.cur.late ? "، متأخرة" : ""}.`); }
    else {
      L.push(`الحالة الموحدة: ${arCount(open.length, "بند")} مفتوح بلا تكرار (الرادار ${cnt("radar")}، الالتزامات ${cnt("oblig")}، صندوق عملي ${cnt("inbox")}، الرئيسية ${cnt("home")})${multi ? `، منها ${multi} ظاهرة في أكثر من شاشة` : ""}${muted ? `، و${muted} مؤجلة أو مغلقة في الرادار` : ""}.`);
      const top = akRadarAll().filter(r => r.st === "open" || !r.st)[0];
      if (top && typeof procFromRadar === "function") { const m = procFromRadar(top), st = m && typeof procState === "function" ? procState(m.kind, m.ent) : null;
        L.push(`ابدأ بـ: ${top.title}${st && st.cur ? `، الخطوة «${st.cur.name}» والمسؤول: ${st.cur.role}` : top.action ? `، ${top.action}` : ""}.`); }
      if (typeof TX === "object" && TX.loaded && TX.all.some(r => r.cls)) { const n = k => TX.all.filter(r => r.cls === k).length;
        L.push(`مركز المعاملات: ${n("late")} متأخرة فعليًا، و${n("hist")} تاريخية تحتاج إغلاقًا إداريًا بقرار بشري (لا تُعد متأخرة)${n("closed") ? `، و${n("closed")} مغلقة إداريًا` : ""}.`); } }
    if (L.length) src = ["الحالة الموحدة (window.alertKey): الرادار والالتزامات وصندوق عملي والرئيسية ومركز المعاملات", "محرك الإجراءات procState"];
  } catch (e) { L = []; }
  if (!L.length) return o;
  const body = (o.body || []).filter(x => !/^لا شيء عاجل|^لا إجراء تقترحه/.test(x));
  return { ...o, body:[...L, ...body], src:[...src, ...(o.src || [])] }; };

Object.assign(window, { alertKey, alertState, alertIndex });
