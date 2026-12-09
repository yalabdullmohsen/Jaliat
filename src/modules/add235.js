/* ================= v235: البحث المؤسسي + منشئ التقارير =================
   (1) البحث العام (الشريط العلوي «ابحث في كل شيء» ولوحة الأوامر Ctrl K):
       فهرس في الذاكرة يُبنى مرة ويُعاد بناؤه فقط حين تتغيّر البيانات المحمّلة (أو عند فتح اللوحة)، مع تطبيع كل عنصر مسبقًا
       (الهمزات، التاء المربوطة، الياء والألف المقصورة، التشكيل، الأرقام العربية والهندية) فلا يُعاد الحساب مع كل حرف.
       تُضاف المهام كلها والحجوزات كلها (لا الأولى فقط)، وتُبرز المطابقة داخل النتيجة، وتُخفى الأرقام المدنية والآيبان من كل نص معروض.
   (2) «منشئ التقارير» تبويب في «التقارير»: مصدر (أنشطة/تصاريح/خطب الجمعة/حجوزات/مهام) وفترة وفلاتر وتجميع، ومقارنة بالفترة السابقة،
       وكل رقم يفتح سجلاته الأصلية. الجلب كامل بـ sbAll، ويُرفض الإصدار إن لم يكتمل. لا أعمدة مالية ولا شخصية (لا آيبان ولا رقم مدني ولا مبالغ ولا هواتف).
       الحفظ إعدادات فقط في localStorage لكل مستخدم، والتصدير بـ loadXLSX، والطباعة بـ printArea بترويسة الجهة. */

/* RB-PURE-START: دوال نقية بلا اعتماد على الصفحة (تُختبر في tools/tests/reports-search.test.js) */
const SX_DIG = { "٠":"0", "١":"1", "٢":"2", "٣":"3", "٤":"4", "٥":"5", "٦":"6", "٧":"7", "٨":"8", "٩":"9", "۰":"0", "۱":"1", "۲":"2", "۳":"3", "۴":"4", "۵":"5", "۶":"6", "۷":"7", "۸":"8", "۹":"9" };
/* تطبيع حرف واحد بالقواعد نفسها للبحث؛ "" للتشكيل والتطويل */
function sxCh(c){
  if (/[ً-ٰٟۖ-ۭـ]/.test(c)) return "";
  if (SX_DIG[c]) return SX_DIG[c];
  if (/[أإآٱ]/.test(c)) return "ا"; if (c === "ة") return "ه"; if (c === "ى" || c === "ئ") return "ي"; if (c === "ؤ") return "و";
  return c.toLowerCase();
}
/* إبراز المطابقة: يطابق على النص المطبَّع ثم يعيد المواضع إلى النص الأصلي */
function sxHighlight(text, toks, escf){
  const s = String(text ?? ""), E = escf || (x => x); if (!s || !toks || !toks.length) return E(s);
  let n = ""; const pos = [];
  for (let i = 0; i < s.length; i++) { const c = sxCh(s[i]); for (const ch of c) { n += ch; pos.push(i); } }
  const mark = new Array(s.length).fill(false);
  for (const t of toks) { if (!t || t.length < 1) continue; let k = n.indexOf(t);
    while (k >= 0) { const a = pos[k], b = pos[k + t.length - 1]; for (let j = a; j <= b; j++) mark[j] = true; k = n.indexOf(t, k + t.length); } }
  let out = "", on = false, buf = "";
  for (let i = 0; i <= s.length; i++) { const m = i < s.length && mark[i];
    if (i === s.length || m !== on) { if (buf) out += on ? `<mark class="sx-hl">${E(buf)}</mark>` : E(buf); buf = ""; on = m; }
    if (i < s.length) buf += s[i]; }
  return out;
}
/* إخفاء الرقم المدني (12 رقمًا) والآيبان من أي نص معروض أو مصدَّر */
function sxMask(v){
  if (v == null) return v; let s = String(v);
  s = s.replace(/\b([A-Za-z]{2}\d{2})[ ]?(?:[A-Za-z0-9][ ]?){10,30}/g, m => { const c = m.replace(/\s/g, ""); return c.length >= 15 ? c.slice(0, 2).toUpperCase() + "•• •••• " + c.slice(-4) : m; });
  s = s.replace(/(^|[^0-9٠-٩۰-۹])([0-9٠-٩۰-۹]{12})(?![0-9٠-٩۰-۹])/g, (m, p) => p + "••••••••••••");
  return s;
}
const rbIso = d => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
const rbD = iso => { const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const rbAdd = (iso, n) => { const d = rbD(iso); d.setUTCDate(d.getUTCDate() + n); return rbIso(d); };
const rbMonthEnd = (y, m) => rbIso(new Date(Date.UTC(y, m + 1, 0)));
/* الفترة الحالية والسابقة: الشهر يقابله الشهر السابق، والربع الربع السابق، والسنة السابقة، والمخصص مدة مساوية قبله مباشرة */
function rbPeriod(cfg, today){
  const t = rbD(today), y = t.getUTCFullYear(), m = t.getUTCMonth();
  const mon = (yy, mm) => { const d = new Date(Date.UTC(yy, mm, 1)); return [rbIso(d), rbMonthEnd(d.getUTCFullYear(), d.getUTCMonth())]; };
  let from, to, pfrom, pto;
  if (cfg.preset === "month") { [from, to] = mon(y, m); [pfrom, pto] = mon(y, m - 1); }
  else if (cfg.preset === "lastmonth") { [from, to] = mon(y, m - 1); [pfrom, pto] = mon(y, m - 2); }
  else if (cfg.preset === "quarter") { const q = Math.floor(m / 3) * 3; from = mon(y, q)[0]; to = mon(y, q + 2)[1]; pfrom = mon(y, q - 3)[0]; pto = mon(y, q - 1)[1]; }
  else if (cfg.preset === "year") { from = `${y}-01-01`; to = `${y}-12-31`; pfrom = `${y - 1}-01-01`; pto = `${y - 1}-12-31`; }
  else { from = cfg.from || today; to = cfg.to || today; if (to < from) [from, to] = [to, from];
    const days = Math.round((rbD(to) - rbD(from)) / 864e5) + 1; pto = rbAdd(from, -1); pfrom = rbAdd(pto, -(days - 1)); }
  return { from, to, pfrom, pto };
}
/* r: { d1, d2?, comm, place, status, kind?, who?, txt } — يدخل الفترة إن تقاطع مداه معها */
const rbIn = (r, a, b) => !!r.d1 && r.d1 <= b && (r.d2 || r.d1) >= a;
function rbKey(r, grp, a){
  if (grp === "month") return (r.d1 < a ? a : r.d1).slice(0, 7);
  const v = r[grp]; return v == null || v === "" ? "غير محدد" : String(v);
}
function rbFilter(rows, cfg, nrm){
  const N = nrm || (s => String(s || "").toLowerCase()), q = N(cfg.q || "").trim();
  return rows.filter(r => (!cfg.comm || r.comm === cfg.comm) && (!cfg.st || r.status === cfg.st) && (!q || N(r.txt || "").includes(q)));
}
function rbCompute(rows, cfg, P, nrm){
  const L = rbFilter(rows, cfg, nrm), G = new Map();
  const put = (k, side, r) => { if (!G.has(k)) G.set(k, { k, cur:[], prev:[] }); G.get(k)[side].push(r); };
  for (const r of L) {
    if (rbIn(r, P.from, P.to)) put(rbKey(r, cfg.grp, P.from), "cur", r);
    /* الشهر في الفترة السابقة يُقابَل بترتيبه (الشهر الأول بالأول) فيظهر في الصف نفسه */
    if (rbIn(r, P.pfrom, P.pto)) { let k = rbKey(r, cfg.grp, P.pfrom);
      if (cfg.grp === "month") { const off = (rbD(k + "-01").getUTCFullYear() - rbD(P.pfrom).getUTCFullYear()) * 12 + rbD(k + "-01").getUTCMonth() - rbD(P.pfrom).getUTCMonth();
        const d = rbD(P.from); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + off); k = rbIso(d).slice(0, 7); }
      put(k, "prev", r); }
  }
  const groups = [...G.values()].sort((a, b) => cfg.grp === "month" ? a.k.localeCompare(b.k) : (b.cur.length - a.cur.length) || (b.prev.length - a.prev.length) || a.k.localeCompare(b.k, "ar"));
  const cur = groups.reduce((s, g) => s + g.cur.length, 0), prev = groups.reduce((s, g) => s + g.prev.length, 0);
  return { groups, cur, prev, P };
}
const rbPct = (c, p) => p ? Math.round((c - p) / p * 1000) / 10 : (c ? null : 0);
/* الحفظ: إعدادات فقط، أنواع وحدود صارمة، ولا بيانات */
const RB_SRC_KEYS = ["acts", "permits", "sermons", "bookings", "tasks"], RB_GRP_KEYS = ["comm", "month", "status", "place", "kind", "who"], RB_PRESETS = ["month", "lastmonth", "quarter", "year", "custom"];
function rbClean(x){
  if (!x || typeof x !== "object") return null; const s = (v, n) => typeof v === "string" ? v.slice(0, n) : "";
  const iso = v => /^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : "";
  if (!RB_SRC_KEYS.includes(x.src)) return null;
  return { name:s(x.name, 60) || "تقرير", src:x.src, preset:RB_PRESETS.includes(x.preset) ? x.preset : "month", from:iso(x.from), to:iso(x.to),
    grp:RB_GRP_KEYS.includes(x.grp) ? x.grp : "comm", comm:s(x.comm, 80), st:s(x.st, 40), q:s(x.q, 80) };
}
function rbParseSaved(raw){ try { const A = JSON.parse(raw || "[]"); return Array.isArray(A) ? A.map(rbClean).filter(Boolean).slice(0, 20) : []; } catch (e) { return []; } }
/* RB-PURE-END */

/* ---------- (1) البحث المؤسسي ---------- */
const SX = { cache:null, sig:"", builds:0 };
const sxRef = new WeakMap(); let sxSeq = 0;
const sxId = o => o && typeof o === "object" ? (sxRef.get(o) || (sxRef.set(o, ++sxSeq), sxSeq)) : 0;
function sxSig(){
  const L = [S.E, S.permits, S.tasks, S.bks, S.wq, S.pacc, S.psign, S.reqs, S.coords, S.mosques, S.comms, S.docs, S.profiles];
  return L.map(o => sxId(o) + "." + (o?.length ?? "")).join("|") + "|" + [S.khatibs?.size, S.notes?.size, S.canWrite, S.admin, S.view, typeof isDark === "function" && isDark()].join("|");
}
const _palAll235 = palAll;
palAll = function(){
  const sig = sxSig(); if (SX.cache && SX.sig === sig) return SX.cache;
  const A = _palAll235(); SX.builds++;
  /* المهام: كلها لا الأولى فقط، برقمها للفتح المباشر */
  const tSeen = new Set();
  for (const x of A) if (x.g === "المهام") { const t = (S.tasks || []).find(k => x.t.startsWith(`م-${k.no} `)); if (t) { tSeen.add(t.id); x.ids = [`م-${t.no}`, `م${t.no}`]; x.s = ["مهمة", x.s, t.due ? "الاستحقاق " + fmt(t.due) : ""].filter(Boolean).join(" · "); } }
  for (const t of (S.tasks || []).filter(t => !tSeen.has(t.id)))
    A.push({ g:"المهام", t:`م-${t.no} ${t.title || ""}`, s:["مهمة", t.status, typeof pname === "function" ? pname(t.assignee) : "", t.due ? "الاستحقاق " + fmt(t.due) : ""].filter(Boolean).join(" · "), ic:"i-list", run:() => openLink("task:" + t.id), txt:[t.title, t.details, t.status, t.no, typeof pname === "function" ? pname(t.assignee) : ""].join(" "), ids:[`م-${t.no}`, `م${t.no}`] });
  /* الحجوزات: كل المحمّل (السابق والملغى أيضًا)، ورقم كتاب وثيقة للفتح المباشر */
  const bSeen = new Set();
  for (const x of A) if (x.g === "حجوزات القاعات") { const b = (S.bks || []).find(k => x.t.startsWith(`${k.data?.title || "حجز"}، `) && x.s.startsWith(fmt(k.day))); if (b) { bSeen.add(b.id); x.ids = [b.data?.watheqa_no].filter(Boolean); x.s = ["حجز", x.s, b.status].filter(Boolean).join(" · "); } }
  for (const b of (S.bks || []).filter(b => !bSeen.has(b.id)))
    A.push({ g:"حجوزات القاعات", t:`${b.data?.title || "حجز"}، ${typeof hallName === "function" ? hallName(b.hall) : b.hall}`, s:["حجز", fmt(b.day), b.status].filter(Boolean).join(" · "), ic:"i-hall", run:() => openLink("bk:" + b.id), txt:[b.data?.title, b.data?.comm, b.data?.type, b.data?.watheqa_no, b.status, typeof hallName === "function" ? hallName(b.hall) : ""].join(" "), ids:[b.data?.watheqa_no].filter(Boolean) });
  /* لا رقم مدني ولا آيبان في أي نص معروض (المطابقة بالأرقام تبقى في ids غير المعروضة) */
  for (const x of A) { x.t = sxMask(x.t); if (x.s) x.s = sxMask(x.s); x._n = null; }
  SX.cache = A; SX.sig = sig; return A;
};
/* تطبيع كل عنصر مرة واحدة ويُحفظ معه */
function sxPrep(x){
  const tw = sWords(x.t), all = sWords(x.t + " " + (x.txt || "") + " " + (x.s || ""));
  return { t:sNorm(x.t), tw, tj:tw.join(" "), all, hay:" " + all.join(" ") + " ", core:tw.filter(w => !/^(مسجد|جامع|شيخ|تصريح|موافقه|نشاط)$/.test(w)).join(" "),
    idn:(x.ids || []).filter(Boolean).map(v => [sNorm(v), sDigits(v)]) };
}
palScore = function(x, q, toks, dq){
  const n = x._n || (x._n = sxPrep(x)), tj = toks.join(" ");
  if (n.idn.some(([a, d]) => a === q || (dq.length >= 4 && d === dq && /^[\d\s+-]+$/.test(q)))) return [1000, 0];
  if (x.n !== undefined && String(x.n) === q) return [900, 0];
  if (n.t === q || n.tj === tj || n.core === tj) return [500, 0];
  if (toks.every(k => n.hay.includes(" " + k))) return [300 + (n.tw.some(w => w.startsWith(toks[0])) ? 20 : 0), 1];
  if (toks.every(k => n.hay.includes(k))) return [100, 2];
  const fz = toks.every(k => k.length >= 3 && (subseq(n.hay, k) || n.all.some(w => w.length >= 3 && lev1(w, k))));
  return fz ? [20, 3] : [0, -1];
};
/* العرض: نسخة add97 نفسها مع إبراز المطابقة */
palRender = function(q){
  clearTimeout(palT); const L = $("#pal-l"); if (!L) return;
  const draw = () => {
    PAL.dym = null; PAL.direct = null; PAL.items = palSearch(q); PAL.sel = 0; PAL.q = q;
    const toks = sWords(sNorm(q).replace(/^#/, "")), H = s => sxHighlight(s, toks, esc);
    const rec = !String(q || "").trim() ? palRecent() : [];
    let g = "", h = rec.length ? `<div class="pal-g">آخر عمليات البحث</div><div class="pal-rec">${rec.map(r => `<button type="button" class="chip" data-palq="${esc(r)}">${esc(r)}</button>`).join("")}</div>` : "";
    if (PAL.direct) h += `<div class="pal-g">فتح مباشر</div>`;
    const cnt = {}; for (const x of PAL.items) cnt[x.g] = (cnt[x.g] || 0) + 1;
    h += PAL.items.map((x, i) => { const head = x.g !== g && !(PAL.direct && i === 0) ? `<div class="pal-g sx-g">${esc(g = x.g)}${String(q || "").trim() ? ` <span class="sx-n">${cnt[x.g]}</span>` : ""}</div>` : (PAL.direct && i === 0 ? (g = "", "") : "");
      const tier = x._tier >= 0 && String(q || "").trim() ? `<span class="pal-tier t${x._tier}">${PAL_TIER[x._tier]}</span>` : "";
      return head + `<button class="pal-i" role="option" data-pi="${i}" aria-selected="${i === 0}"><span class="ic">${icon(x.ic)}</span><span style="min-width:0"><span class="t">${H(x.t)}</span>${x.s ? `<span class="s">${H(x.s)}</span>` : ""}</span>${tier}${i === 0 ? `<span class="kbd">Enter</span>` : ""}</button>`; }).join("");
    if (!PAL.items.length) h += `<div class="empty">لا نتائج لـ«${esc(q)}»${PAL.dym ? `<br><button type="button" class="btn btn-ghost" data-palq="${esc(PAL.dym.t)}">هل تقصد: ${esc(PAL.dym.t)}؟</button>` : `<br><span class="s">جرّب كلمة أقصر، أو رقم الموافقة أو التصريح أو المهمة أو الهاتف.</span>`}</div>`;
    L.innerHTML = h; };
  if (!String(q || "").trim()) return draw();
  palT = setTimeout(draw, 90);
};
/* فتح اللوحة يعيد بناء الفهرس مرة (تحديثات في المكان نفسه كتعديل منسق) */
const _openPal235 = openPal;
openPal = function(){ SX.sig = ""; return _openPal235.apply(this, arguments); };

/* ---------- (2) منشئ التقارير ---------- */
TITLES.rbuild = "منشئ التقارير";
{ const g = VGROUPS.find(x => x.title === "التقارير"); if (g && !g.tabs.some(t => t[0] === "rbuild")) g.tabs.push(["rbuild", "منشئ التقارير"]); }
const RB_SRC = {
  acts:{ l:"الأنشطة", place:"المسجد", kind:"النوع", who:"المحاضر" },
  permits:{ l:"التصاريح", place:"المسجد", kind:"اللغة", who:"الشيخ" },
  sermons:{ l:"خطب الجمعة", place:"المسجد", kind:"المحافظة", who:"الخطيب" },
  bookings:{ l:"حجوزات القاعات", place:"القاعة", kind:"نوع الفعالية", who:"" },
  tasks:{ l:"المهام", place:"", kind:"الأولوية", who:"الموظف" } };
const RB_GRP = { comm:"الجالية", month:"الشهر", status:"الحالة", place:"المسجد", kind:"النوع", who:"الشخص" };
const RB_PRE = { month:"هذا الشهر", lastmonth:"الشهر الماضي", quarter:"هذا الربع", year:"هذه السنة", custom:"فترة مخصصة" };
const RB = { src:"acts", preset:"month", from:"", to:"", grp:"comm", comm:"", st:"", q:"", busy:false, err:"", cache:{}, res:null, name:"" };
const rbGrpLabel = (src, g) => g === "place" || g === "kind" || g === "who" ? (RB_SRC[src][g] || RB_GRP[g]) : RB_GRP[g];
const rbGrps = src => Object.keys(RB_GRP).filter(g => !["place", "kind", "who"].includes(g) || RB_SRC[src][g]);
const rbSavedKey = () => "jl-rb:" + (S.me?.id || "");
/* v248: مفتاح المستخدم والقسم عبر LSP (add248)، والقائمة القديمة jl-rb:<uid> تُتبنّى مرة واحدة */
const rbSaved = () => { try { const v = LSP.get("p", "jl-rb", null, rbSavedKey()); return rbParseSaved(v == null ? null : typeof v === "string" ? v : JSON.stringify(v)); } catch (e) { return []; } };
function rbStore(L){ try { return LSP.set("p", "jl-rb", L.map(rbClean).filter(Boolean).slice(0, 20)); } catch (e) { console.warn("rb-save", e); return false; } }
/* الأعمدة المجلوبة صريحة: لا آيبان ولا رقم مدني ولا مبالغ ولا هواتف */
const RB_Q = {
  acts:{ t:"acts", select:"id,data" },
  permits:{ t:"permits", select:"id,no,data,until,revoked,issued_at", order:[["issued_at", false]] },
  sermons:{ t:"sermons", select:"id,fri,kh_id,who", order:[["fri", false]] },
  bookings:{ t:"bookings", select:"id,hall,day,status,data", order:[["day", false]] },
  tasks:{ t:"tasks", select:"id,no,title,assignee,due,prio,status,created_at,done_at", order:[["created_at", false]] } };
const rbMos = id => (typeof mosBy !== "undefined" && mosBy[id]) ? "مسجد " + mosBy[id].name : (id || "");
function rbMap(src, x){
  if (src === "acts") { const e = S.byId?.get(x.id) || (typeof effAct === "function" ? effAct(x.id, x.data || {}) : x.data || {});
    return { id:x.id, d1:e.start || "", d2:e.end || e.start || "", comm:e.comm || "", place:e.mosName || rbMos(e.mosque), status:e.st || e.status || "", kind:e.type || "", who:e.lect || "", link:"act:" + x.id,
      cols:{ "الرقم":e.n ?? "", "الجالية":e.comm || "", "المسجد":e.mosName || "", "النوع":e.type || "", "المحاضر":e.lect || "", "من":e.start || "", "إلى":e.end || "", "الحالة":e.st || "" } }; }
  if (src === "permits") { const d = x.data || {}, st = typeof pStatus === "function" ? pStatus(x)[0] : (x.revoked ? "ملغى" : "ساري"), day = String(x.issued_at || "").slice(0, 10);
    return { id:x.id, d1:day, comm:d.comm || "", place:d.mosque || "", status:st, kind:d.lang || "", who:d.sheikh || "", link:"permit:" + x.id,
      cols:{ "رقم التصريح":x.no || "", "الشيخ":d.sheikh || "", "الجالية":d.comm || "", "المسجد":d.mosque || "", "تاريخ الإصدار":day, "ساري حتى":x.until || "", "الحالة":st } }; }
  if (src === "sermons") { const k = S.khatibs?.get(x.kh_id) || {}, st = (typeof WHO !== "undefined" && WHO[x.who]?.[0]) || x.who || "";
    const who = x.who === "pri" ? k.pri : x.who === "bak" ? k.bak : x.who === "other" ? "بديل" : "";
    return { id:x.id, d1:x.fri, comm:k.comm || k.label || "", place:k.mosque || "", status:st, kind:k.gov || "", who:who || "", link:x.kh_id ? "kh:" + x.kh_id : "",
      cols:{ "الجمعة":x.fri || "", "المسجد":k.mosque || "", "الجالية":k.comm || k.label || "", "الخطيب":who || "", "الحالة":st } }; }
  if (src === "bookings") { const d = x.data || {}, hall = typeof hallName === "function" ? hallName(x.hall) : x.hall;
    return { id:x.id, d1:x.day, comm:d.comm || "", place:hall, status:x.status || "", kind:d.type || "", who:"", link:"bk:" + x.id,
      cols:{ "اليوم":x.day || "", "القاعة":hall, "الفعالية":d.title || "", "الجالية":d.comm || "", "النوع":d.type || "", "الحالة":x.status || "" } }; }
  if (src === "tasks") { const day = String(x.created_at || "").slice(0, 10), who = typeof pname === "function" ? pname(x.assignee) : "";
    return { id:x.id, d1:day, comm:"", place:"", status:x.status || "", kind:x.prio || "", who, link:"task:" + x.id,
      cols:{ "رقم المهمة":x.no ?? "", "العنوان":x.title || "", "الموظف":who, "الأولوية":x.prio || "", "تاريخ الإسناد":day, "الاستحقاق":x.due || "", "الحالة":x.status || "" } }; }
  return null;
}
const rbTitle = r => sxMask(Object.values(r.cols).filter(v => v !== "" && v != null).slice(0, 4).join(" · "));
/* الجلب: كامل أو لا تقرير */
async function rbFetch(src, force){
  const c = RB.cache[src]; if (c && !force && Date.now() - c.at < 5 * 60e3) return c;
  const Q = RB_Q[src], r = await sbAll(Q.t, { select:Q.select, order:Q.order });
  if (r.error) throw new Error("تعذّر جلب " + RB_SRC[src].l + ": " + (r.error.message || r.error));
  if (r.complete === false) throw new Error(`لا يمكن إصدار التقرير: بيانات ${RB_SRC[src].l} لم تُجلب كاملة (وصل ${r.data.length} من ${r.count ?? "؟"}). أعد المحاولة بعد قليل حتى لا تُبنى الأرقام على بيانات ناقصة.`);
  const rows = (r.data || []).map(x => rbMap(src, x)).filter(Boolean);
  for (const x of rows) x.txt = sNorm([x.comm, x.place, x.status, x.kind, x.who, ...Object.values(x.cols)].join(" "));
  return (RB.cache[src] = { rows, at:Date.now(), count:r.count ?? rows.length });
}
const rbCfg = () => ({ src:RB.src, preset:RB.preset, from:RB.from, to:RB.to, grp:RB.grp, comm:RB.comm, st:RB.st, q:RB.q });
async function rbRun(force){
  if (RB.busy) return; RB.busy = true; RB.err = ""; RB.res = null; render();
  try { const c = await rbFetch(RB.src, force); const P = rbPeriod(rbCfg(), TODAY); RB.res = { ...rbCompute(c.rows, rbCfg(), P, sNorm), src:RB.src, grp:RB.grp, total:c.rows.length, at:c.at }; }
  catch (e) { RB.err = e.message || String(e); RB.res = null; }
  RB.busy = false; if (S.view === "rbuild") render();
}
/* إعادة الحساب محليًا عند تغيير الفلاتر والتجميع (البيانات المجلوبة نفسها) */
function rbRecalc(){ const c = RB.cache[RB.src]; if (!c || !RB.res || RB.res.src !== RB.src) { RB.res = null; return; } RB.res = { ...rbCompute(c.rows, rbCfg(), rbPeriod(rbCfg(), TODAY), sNorm), src:RB.src, grp:RB.grp, total:c.rows.length, at:c.at }; }
const rbFmtPct = (c, p) => { const v = rbPct(c, p); return v == null ? "جديد" : (v > 0 ? "+" : "") + v + "%"; };
const rbKeyLabel = (grp, k) => grp === "month" && /^\d{4}-\d{2}$/.test(k) ? `${MONTHS[+k.slice(5) - 1]} ${k.slice(0, 4)}` : k;
function rbStatuses(){ const c = RB.cache[RB.src]; return c ? [...new Set(c.rows.map(r => r.status).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ar")) : []; }
function rbComms(){ const c = RB.cache[RB.src]; const A = new Set((S.comms || []).map(x => x.name)); if (c) c.rows.forEach(r => r.comm && A.add(r.comm)); return [...A].sort((a, b) => a.localeCompare(b, "ar")); }
const rbHead = () => `<div class="rb-ph only-print"><div class="rb-ph-org"><b>وزارة الشؤون الإسلامية</b><span>إدارة العلاقات الخارجية</span><span>قسم الجاليات ورعاية المهتدين وطلبة البعوث</span></div>
  <div class="rb-ph-t"><h2>${esc(RB.name || "تقرير " + RB_SRC[RB.src].l)}</h2><span>${esc(RB.res ? `من ${fmt(RB.res.P.from)} إلى ${fmt(RB.res.P.to)} م` : "")}</span><span>تاريخ الإصدار ${fmt(TODAY)} م</span></div></div>`;
function vRbuild(){
  const sel = (id, cur, opts, lab) => `<label class="rb-f"><span>${lab}</span><select class="f" id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  if (!rbGrps(RB.src).includes(RB.grp)) RB.grp = "comm";
  const P = rbPeriod(rbCfg(), TODAY), saved = rbSaved(), R = RB.res;
  const ctrl = `<div class="panel rb-ctl no-print"><div class="rb-row">
    ${sel("rb-src", RB.src, Object.entries(RB_SRC).map(([k, v]) => [k, v.l]), "المصدر")}
    ${sel("rb-pre", RB.preset, Object.entries(RB_PRE), "الفترة")}
    ${RB.preset === "custom" ? `<label class="rb-f"><span>من</span><input class="f" type="date" id="rb-from" value="${esc(RB.from || P.from)}"></label><label class="rb-f"><span>إلى</span><input class="f" type="date" id="rb-to" value="${esc(RB.to || P.to)}"></label>` : ""}
    ${sel("rb-grp", RB.grp, rbGrps(RB.src).map(g => [g, rbGrpLabel(RB.src, g)]), "التجميع حسب")}
    ${RB.src !== "tasks" ? sel("rb-comm", RB.comm, [["", "كل الجاليات"], ...rbComms().map(c => [c, c])], "الجالية") : ""}
    ${sel("rb-st", RB.st, [["", "كل الحالات"], ...rbStatuses().map(s => [s, s])], "الحالة")}
    <label class="rb-f rb-fq"><span>بحث داخل السجلات</span><input class="f" id="rb-q" value="${esc(RB.q)}" placeholder="مسجد، شيخ، عنوان…" autocomplete="off"></label></div>
    <div class="rb-row rb-act"><span class="rb-per">${icon("i-cal")} الفترة: <b class="num">${fmt(P.from)}</b> إلى <b class="num">${fmt(P.to)}</b><span class="s">تُقارن بـ ${fmt(P.pfrom)} إلى ${fmt(P.pto)}</span></span>
      <button class="btn btn-primary" type="button" data-rbrun${RB.busy ? " disabled" : ""}>${icon("i-chart")} ${RB.busy ? "جارٍ الجلب الكامل…" : "إصدار التقرير"}</button>
      <button class="btn" type="button" data-rbsave${R ? "" : " disabled"}>${icon("i-note")} حفظ</button>
      <button class="btn" type="button" data-rbxlsx${R ? "" : " disabled"}>${icon("i-down")} Excel</button>
      <button class="btn" type="button" data-rbprint${R ? "" : " disabled"}>${icon("i-doc")} طباعة</button></div>
    ${saved.length ? `<div class="rb-saved"><span class="s">التقارير المحفوظة:</span>${saved.map((x, i) => `<span class="rb-sv"><button type="button" class="chip" data-rbload="${i}" title="${esc(RB_SRC[x.src].l + " · " + RB_PRE[x.preset])}">${esc(x.name)}</button><button type="button" class="rb-x" data-rbdel="${i}" aria-label="حذف ${esc(x.name)}">×</button></span>`).join("")}</div>` : ""}</div>`;
  let body;
  if (RB.err) body = `<div class="panel rb-err" role="alert"><b>${icon("i-lock")} لم يُصدر التقرير</b><p>${esc(RB.err)}</p><button class="btn" type="button" data-rbrun="force">إعادة المحاولة</button></div>`;
  else if (RB.busy) body = `<div class="panel rb-empty">جارٍ جلب كل سجلات ${esc(RB_SRC[RB.src].l)} على دفعات للتأكد من اكتمالها…</div>`;
  else if (!R || R.src !== RB.src) body = `<div class="panel rb-empty"><b>اختر المصدر والفترة ثم «إصدار التقرير».</b><span class="s">الأرقام تُحسب من كل السجلات بعد التأكد من اكتمال جلبها، وكل رقم يفتح سجلاته.</span></div>`;
  else {
    const gl = rbGrpLabel(R.src, R.grp), cell = (k, side, n) => n ? `<button type="button" class="rb-n" data-rbc="${esc(k)}" data-rbs="${side}" title="عرض ${arCount(n, "سجل", { acc:1 })}">${n}</button>` : `<span class="rb-z">0</span>`;
    const dif = (c, p) => { const d = c - p; return `<bdi class="rb-d ${d > 0 ? "up" : d < 0 ? "dn" : ""}" dir="ltr">${d > 0 ? "+" : ""}${d}</bdi>`; };
    body = `<div class="panel rb-out print-area" id="rb-sheet">${rbHead()}
      <div class="rb-kpis"><button type="button" class="rb-kpi" data-rbc="*" data-rbs="cur"><span>الفترة الحالية</span><b class="num">${R.cur}</b></button>
        <button type="button" class="rb-kpi" data-rbc="*" data-rbs="prev"><span>الفترة السابقة</span><b class="num">${R.prev}</b></button>
        <div class="rb-kpi"><span>التغير</span><b class="num">${dif(R.cur, R.prev)} <small><bdi dir="ltr">${rbFmtPct(R.cur, R.prev)}</bdi></small></b></div>
        <div class="rb-kpi"><span>المجموعات</span><b class="num">${R.groups.length}</b></div></div>
      <div class="table-wrap"><table class="rb-t"><thead><tr><th>${esc(gl)}</th><th>الفترة الحالية</th><th>الفترة السابقة</th><th>الفرق</th><th>التغير</th></tr></thead>
      <tbody>${R.groups.map(g => `<tr><th scope="row">${esc(sxMask(rbKeyLabel(R.grp, g.k)))}</th><td>${cell(g.k, "cur", g.cur.length)}</td><td>${cell(g.k, "prev", g.prev.length)}</td><td>${dif(g.cur.length, g.prev.length)}</td><td class="num"><bdi dir="ltr">${rbFmtPct(g.cur.length, g.prev.length)}</bdi></td></tr>`).join("") || `<tr><td colspan="5" class="rb-z">لا سجلات في الفترتين بهذه الفلاتر</td></tr>`}</tbody>
      <tfoot><tr><th>الإجمالي</th><td>${cell("*", "cur", R.cur)}</td><td>${cell("*", "prev", R.prev)}</td><td>${dif(R.cur, R.prev)}</td><td class="num"><bdi dir="ltr">${rbFmtPct(R.cur, R.prev)}</bdi></td></tr></tfoot></table></div>
      <p class="rb-note s">المصدر: ${esc(RB_SRC[R.src].l)} (${arCount(R.total, "سجل", { adj:"مجلوب" })} كاملًا) · ${esc(RB_PRE[RB.preset])}${RB.comm ? " · الجالية: " + esc(RB.comm) : ""}${RB.st ? " · الحالة: " + esc(RB.st) : ""}${RB.q ? " · بحث: " + esc(RB.q) : ""} · لا يتضمن بيانات مالية أو شخصية.</p></div>`;
  }
  return ctrl + body;
}
function rbRows(k, side){ const R = RB.res; if (!R) return []; return k === "*" ? R.groups.flatMap(g => g[side]) : (R.groups.find(g => g.k === k)?.[side] || []); }
function rbOpen(k, side){
  const L = rbRows(k, side), R = RB.res, lab = k === "*" ? "الإجمالي" : rbKeyLabel(R.grp, k), per = side === "cur" ? `${fmt(R.P.from)} إلى ${fmt(R.P.to)}` : `${fmt(R.P.pfrom)} إلى ${fmt(R.P.pto)}`;
  const shown = L.slice(0, 500);
  openDrawer(`${RB_SRC[R.src].l}: ${lab} (${L.length})`, `<p class="s">${esc(side === "cur" ? "الفترة الحالية" : "الفترة السابقة")}: ${esc(per)}</p>
    <div class="list rb-recs">${shown.map(r => `<button type="button" class="li" data-rbo="${esc(r.link)}"${r.link ? "" : " disabled"}><span><span class="t">${esc(rbTitle(r))}</span><br><span class="s">${esc(sxMask([r.status, fmt(r.d1)].filter(Boolean).join(" · ")))}</span></span></button>`).join("")}</div>
    ${L.length > shown.length ? `<p class="s">يُعرض أول ${shown.length}؛ صدّر Excel لكل السجلات.</p>` : ""}`, `<button class="btn btn-ghost" data-close>إغلاق</button>`);
}
async function rbXlsx(){
  const R = RB.res; if (!R) return toast("أصدر التقرير أولًا");
  try { await loadXLSX(); } catch (e) { return toast("تعذّر تحميل أداة Excel، تحقق من الاتصال"); }
  const gl = rbGrpLabel(R.src, R.grp), head = [["وزارة الشؤون الإسلامية — إدارة العلاقات الخارجية — قسم الجاليات ورعاية المهتدين وطلبة البعوث"], [RB.name || "تقرير " + RB_SRC[R.src].l], [`الفترة: ${fmt(R.P.from)} إلى ${fmt(R.P.to)} · المقارنة: ${fmt(R.P.pfrom)} إلى ${fmt(R.P.pto)}`], []];
  const sum = [...head, [gl, "الفترة الحالية", "الفترة السابقة", "الفرق", "التغير"], ...R.groups.map(g => [sxMask(rbKeyLabel(R.grp, g.k)), g.cur.length, g.prev.length, g.cur.length - g.prev.length, rbFmtPct(g.cur.length, g.prev.length)]), ["الإجمالي", R.cur, R.prev, R.cur - R.prev, rbFmtPct(R.cur, R.prev)]];
  const recs = side => R.groups.flatMap(g => g[side].map(r => { const o = { [gl]:sxMask(rbKeyLabel(R.grp, g.k)) }; for (const [c, v] of Object.entries(r.cols)) o[c] = sxMask(v); return o; }));
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views:[{ RTL:true }] };
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sum), "الملخص");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(recs("cur")), "سجلات الفترة");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(recs("prev")), "سجلات الفترة السابقة");
  XLSX.writeFile(wb, `تقرير-${RB_SRC[R.src].l}-${R.P.from}-${R.P.to}.xlsx`);
}
function rbSaveNow(){
  if (!RB.res) return toast("أصدر التقرير أولًا");
  const name = (prompt("اسم التقرير المحفوظ:", RB.name || `${RB_SRC[RB.src].l} حسب ${rbGrpLabel(RB.src, RB.grp)}`) || "").trim(); if (!name) return;
  const L = rbSaved().filter(x => x.name !== name); L.unshift(rbClean({ ...rbCfg(), name })); RB.name = name;
  toast(rbStore(L) ? "حُفظ التقرير (الإعدادات فقط) في هذا الجهاز" : "تعذّر الحفظ في هذا المتصفح"); render();
}
const _render235 = render;
render = function(){
  rbNav();
  if (S.view !== "rbuild") return _render235.apply(this, arguments);
  $("#title").textContent = "التقارير"; const aa = $("#add-act"); if (aa) aa.hidden = true;
  $("#view").innerHTML = vRbuild();
  const g = typeof vgOf === "function" && vgOf("rbuild"), A = g ? vgAllowed(g) : [];
  if (A.length > 1) $("#view").insertAdjacentHTML("afterbegin", `<div class="vg-bar" role="tablist" aria-label="التقارير">${A.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === "rbuild"}" class="${k === "rbuild" ? "on" : ""}" data-vgtab="${k}">${esc(l)}</button>`).join("")}</div>`);
  if (typeof afterRender === "function") afterRender("rbuild");
};
/* زر في القائمة بجانب «الإحصائيات» (يُطوى في مجموعة «التقارير» وتظهر الصفحة تبويبًا فيها) */
function rbNav(){ const nav = $("#nav"); if (!nav || nav.querySelector('[data-nav="rbuild"]')) return; const st = nav.querySelector('button[data-nav="stats"]'); if (!st) return;
  st.insertAdjacentHTML("afterend", `<button data-nav="rbuild">${icon("i-chart")}<span>منشئ التقارير</span></button>`); }
const _afterRender235 = afterRender;
afterRender = function(v){ rbNav(); return _afterRender235.apply(this, arguments); };
const _openLink235 = openLink;
openLink = function(h){ const s = String(h || "").replace(/^#/, ""); if (s === "rbuild") return go("rbuild"); return _openLink235(h); };
document.addEventListener("change", ev => { const t = ev.target; if (!t.id || !t.id.startsWith("rb-") || S.view !== "rbuild") return;
  const k = { "rb-src":"src", "rb-pre":"preset", "rb-from":"from", "rb-to":"to", "rb-grp":"grp", "rb-comm":"comm", "rb-st":"st" }[t.id]; if (!k) return;
  RB[k] = t.value; if (k === "src") { RB.st = ""; RB.res = null; RB.err = ""; RB.name = ""; if (!rbGrps(RB.src).includes(RB.grp)) RB.grp = "comm"; }
  if (k === "preset" && t.value === "custom" && !RB.from) { const P = rbPeriod({ preset:"month" }, TODAY); RB.from = P.from; RB.to = P.to; }
  rbRecalc(); render(); });
let rbQT = 0;
document.addEventListener("input", ev => { if (ev.target.id !== "rb-q" || S.view !== "rbuild") return; RB.q = ev.target.value; clearTimeout(rbQT);
  rbQT = setTimeout(() => { rbRecalc(); S.focus = "rb-q"; render(); S.focus = null; }, 250); });
document.addEventListener("click", ev => {
  const t = ev.target.closest("[data-rbrun],[data-rbsave],[data-rbxlsx],[data-rbprint],[data-rbc],[data-rbo],[data-rbload],[data-rbdel]"); if (!t) return;
  const D = t.dataset;
  if (D.rbrun !== undefined) return rbRun(true);
  if (D.rbsave !== undefined) return rbSaveNow();
  if (D.rbxlsx !== undefined) return rbXlsx();
  if (D.rbprint !== undefined) return RB.res && printArea("#rb-sheet");
  if (D.rbc !== undefined) return rbOpen(D.rbc, D.rbs || "cur");
  if (D.rbo !== undefined) { if (!D.rbo) return; closeDrawer(); return openLink(D.rbo); }
  if (D.rbload !== undefined) { const x = rbSaved()[+D.rbload]; if (!x) return; Object.assign(RB, { src:x.src, preset:x.preset, from:x.from, to:x.to, grp:x.grp, comm:x.comm, st:x.st, q:x.q, name:x.name }); RB.res = null; return rbRun(false); }
  if (D.rbdel !== undefined) { const L = rbSaved(); const x = L[+D.rbdel]; if (!x) return; if (!confirm(`حذف التقرير المحفوظ «${x.name}»؟ (الإعدادات فقط، لا تُحذف أي بيانات)`)) return; L.splice(+D.rbdel, 1); rbStore(L); render(); }
});
const _palAll235b = palAll;
palAll = function(){ const A = _palAll235b(); if (!A.some(x => x._rb)) A.unshift({ g:"إجراءات", t:"منشئ التقارير", s:"تقرير حسب الجالية أو الشهر أو الحالة مع مقارنة وتصدير", ic:"i-chart", run:() => go("rbuild"), txt:"منشئ التقارير تقرير مخصص مقارنه تصدير اكسل طباعه احصاء", _rb:true }); return A; };
