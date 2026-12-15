/* ================= v223 JL-ACT-VIEWS: عرض الأنشطة بحسب حالتها المشتقة (قرار المالك 10/12/2026) =================
   - لا تُخفى المنتهية نهائيًا: القوائم تعرض «الحالية والقادمة» افتراضيًا، مع فلاتر واضحة: الحالية، القادمة، المنتهية، الملغاة والمؤجلة، والكل.
   - التقويم (الشهر والأسبوع) يُبقي المنتهية في أيامها الأصلية بتمييز باهت وشارة «منتهٍ».
   - «انتهى موعده» ليس «نُفّذ»: تأكيد التنفيذ من مصادر حقيقية فقط (تحقق الإمام عبر التصريح، تسجيل الدرس)، وإلا «لم يُؤكد التنفيذ».
   - منطق واحد: actGroup هنا = act_group في الخادم = PC.grp في البوابة (docs/migrations/2026-12-10_act_views.sql)، ويُختبر تطابقها في tools/tests/act-views.test.js.
   - لا تعديل لبيانات acts المخزنة؛ المجموعة تُشتق من الحالة المشتقة e.st (effAct). */
const ACT_GRP = { now:"الحالية", next:"القادمة", past:"المنتهية", off:"الملغاة والمؤجلة" };
function actGroup(st){
  if (["جارٍ", "ينتهي قريباً", "بلا تاريخ"].includes(st)) return "now";
  if (st === "قادم") return "next";
  if (["منتهٍ", "مكتمل"].includes(st)) return "past";
  if (["ملغى", "مؤجل"].includes(st)) return "off";
  return "now";
}
/* قيم فلتر الحالة الجديدة ← المجموعات المقبولة (القيم القديمة run/قادم/منتهٍ/cf/miss/ap_* تبقى كما هي) */
const AV_SETS = { active:["now", "next"], now:["now"], next:["next"], past:["past"], off:["off"] };
const AV_OPTS = [["active", "الحالية والقادمة"], ["now", "الحالية"], ["ينتهي قريباً", "تنتهي قريبًا"], ["next", "القادمة"], ["past", "المنتهية"],
  ["past_ok", "المنتهية: نُفّذ (مؤكد)"], ["past_no", "المنتهية: لم يُؤكد التنفيذ"], ["off", "الملغاة والمؤجلة"], ["ملغى", "الملغاة"], ["مؤجل", "المؤجلة"]];

/* ---------- تأكيد التنفيذ ---------- */
S.aexec = null; S.aexecAt = 0; S.aexecBusy = false;
const AV_SRC = { checkin:"تحقق إمام المسجد عبر التصريح", rec:"تسجيل الدرس في البوابة" };
/* البديل المحلي من البيانات المحمّلة أصلًا (المصادر نفسها)، إلى أن يرد الخادم */
function actExecLocal(id){
  const P = new Set((S.permits || []).filter(p => p.act_id === id).map(p => p.id)), days = new Set(), src = new Set();
  for (const c of S.checkins || []) if (c.held !== false && P.has(c.permit_id) && c.day) { days.add(String(c.day).slice(0, 10)); src.add("checkin"); }
  for (const r of S.srecs || []) if (r.kind === "lesson" && r.act_id === id && r.proof?.check !== "low" && (r.status === "done" || (r.secs || 0) > 0)) { const d = String(r.recorded_at || r.fri || "").slice(0, 10); if (d) { days.add(d); src.add("rec"); } }
  return days.size ? { n:days.size, last:[...days].sort().pop(), src:[...src] } : null;
}
function actExec(id){ const s = S.aexec && S.aexec[id]; const l = actExecLocal(id); return s && s.n >= (l?.n || 0) ? s : l; }
async function avExecLoad(){
  if (S.aexecBusy || !S.me) return; S.aexecBusy = true;
  try { const { data, error } = await sb.rpc("act_exec", { p_ids:null }); if (!error && data && typeof data === "object") { S.aexec = data; S.aexecAt = Date.now();
    if (["acts", "comm", "cal", "weekly"].includes(S.view) && $("#drawer").hidden) render(); } } catch (e) { logErr("add219", e); }
  S.aexecBusy = false;
}
const avExecTxt = x => x ? `مؤكد التنفيذ ${arCount(x.n, "مرة", { acc:1 })}، آخرها ${fmt(x.last)}` : "لم يُؤكد التنفيذ";
const avExecChip = e => { if (e.grp !== "past") return ""; const x = actExec(e.id);
  return x ? `<span class="chip ok av-x" title="${esc(avExecTxt(x))}">نُفّذ · ${x.n}</span>` : `<span class="av-nx" title="انتهى الموعد ولا يوجد مصدر يؤكد التنفيذ">لم يُؤكد التنفيذ</span>`; };

/* ---------- الحالة المشتقة: المجموعة على كل نشاط ---------- */
const _effAct219 = effAct;
effAct = function(id, a){ const e = _effAct219(id, a); e.grp = actGroup(e.st); return e; };

/* ---------- الفلترة: الافتراضي «الحالية والقادمة» ---------- */
const _filterActs219 = filterActs;
filterActs = function(L, f){
  f = f || {};
  const st = f.st !== undefined ? f.st : S.view === "comm" ? (S.f.cst !== undefined ? S.f.cst : "active") : "active";
  if (AV_SETS[st]) return _filterActs219(L, { ...f, st:"" }).filter(e => AV_SETS[st].includes(e.grp));
  if (st === "past_ok" || st === "past_no") return _filterActs219(L, { ...f, st:"" }).filter(e => e.grp === "past" && !!actExec(e.id) === (st === "past_ok"));
  return _filterActs219(L, { ...f, st });
};
/* شريط المجموعات: عدد كل مجموعة بحسب بقية الفلاتر */
function avBar(base, cur, key){
  const n = k => k === "" ? base.length : base.filter(e => AV_SETS[k].includes(e.grp)).length;
  const b = (k, t, cls) => `<button type="button" class="av-f${cls ? " " + cls : ""}${cur === k ? " on" : ""}" data-avst="${key}:${k}" aria-pressed="${cur === k}">${t} <b class="num">${n(k)}</b></button>`;
  return `<div class="av-bar" role="group" aria-label="حالة الأنشطة">${b("active", "الحالية والقادمة")}${b("now", "الحالية", "ok")}${b("next", "القادمة", "gold")}${b("past", "المنتهية", "mu")}${b("off", "الملغاة والمؤجلة", "mu")}${b("", "الكل")}</div>`;
}
const _vActs219 = vActs;
vActs = function(){
  const cur = S.f.st !== undefined ? S.f.st : "active", h = _vActs219();
  const base = _filterActs219(S.E, { ...S.f, st:"" });
  const sel = `<select class="f" data-fk="st">${opts(AV_OPTS, cur, "كل الحالات")}`;
  return avBar(base, cur, "st") + h.replace(/<select class="f" data-fk="st">[\s\S]*?(?=<option value="cf")/, sel);
};
const _vComm219 = vComm;
vComm = function(){
  const h = _vComm219(), c = S.comm; if (!c) return h; const cur = S.f.cst !== undefined ? S.f.cst : "active", f = S.f;
  const base = _filterActs219(S.E.filter(e => e.comm === c), { type:f.ctype, day:f.cday, gov:f.cgov, st:"" });
  return h.replace(/(<div class="toolbar"><select class="f" data-fk="ctype">)/, avBar(base, cur, "cst") + "$1");
};
document.addEventListener("click", ev => { const b = ev.target.closest("[data-avst]"); if (!b) return; ev.preventDefault();
  const i = b.dataset.avst.indexOf(":"), k = b.dataset.avst.slice(0, i), v = b.dataset.avst.slice(i + 1); S.f[k] = v; render(); });

/* ---------- الجدول: شارة التنفيذ وصف باهت للمنتهية والملغاة ---------- */
const _actsTable219 = actsTable;
actsTable = function(list, showComm){
  const h = _actsTable219(list, showComm);
  return h.replace(/<tr data-open="act:([^"]+)">([\s\S]*?)<\/tr>/g, (m, id, inner) => { const e = S.byId?.get(id); if (!e || e.grp === "now" || e.grp === "next") return m;
    const chip = stChip(e.st), x = avExecChip(e);
    return `<tr data-open="act:${id}" data-avg="${esc(e.grp)}">${x && inner.includes(chip) ? inner.replace(chip, chip + x) : inner}</tr>`; });
};
/* التصدير: المجموعة وتأكيد التنفيذ بجانب الحالة */
const _actsSheetRows219 = actsSheetRows;
actsSheetRows = function(list){ const R = _actsSheetRows219(list);
  return R.map((r, i) => { const e = list[i]; if (!e) return r; const o = {};
    for (const [k, v] of Object.entries(r)) { o[k] = v; if (k === "الحالة") { o["التصنيف"] = ACT_GRP[e.grp] || ""; o["تأكيد التنفيذ"] = e.grp === "past" ? avExecTxt(actExec(e.id)) : ""; } }
    return o; }); };

/* ---------- التقويم: المنتهية في أيامها الأصلية بتمييز واضح ---------- */
const avBadge = e => e.grp === "past" ? `<span class="av-b">${esc(e.st === "مكتمل" ? "مكتمل" : "منتهٍ")}</span>${avExecChip(e)}` : "";
const _actRow219 = actRow;
actRow = function(e){ const h = _actRow219(e); if (e.grp !== "past") return h;
  const i = h.lastIndexOf('<span class="chip'), j = h.lastIndexOf("</span>", i);
  return (i < 0 || j < 0 ? h : h.slice(0, j) + `<span class="av-l">${avBadge(e)}</span>` + h.slice(j)).replace('<button class="li"', '<button class="li av-past"'); };
const _vCal219 = vCal;
vCal = function(){
  const h = _vCal219(), ft = S.f.caltype || "";
  return h.replace(/<button class="day([^"]*)" data-day="(\d{4}-\d{2}-\d{2})">([\s\S]*?)<\/button>/g, (m, cls, s, inner) => {
    const L = S.E.filter(e => (!ft || e.type === ft) && onDay(e, dOf(s))), p = L.filter(e => e.grp === "past").length; if (!p) return m;
    return `<button class="day${cls}${p === L.length ? " av-all" : ""}" data-day="${s}" title="${p} منتهٍ من ${L.length}">${inner}<span class="av-c">${p} منتهٍ</span></button>`; });
};
const _vWeekly219 = vWeekly;
vWeekly = function(){
  return _vWeekly219().replace(/<tr data-open="act:([^"]+)">([\s\S]*?)<\/td><\/tr>/g, (m, id, inner) => { const e = S.byId?.get(id); if (!e || e.grp !== "past") return m;
    /* الشارة في عمود الرقم (يبقى ظاهرًا على الجوال)، وتأكيد التنفيذ في آخر عمود */
    return `<tr data-open="act:${id}" data-avg="past">${inner.replace(/^(<td class="num">[^<]*)<\/td>/, `$1<span class="av-b av-bn">${esc(e.st === "مكتمل" ? "مكتمل" : "منتهٍ")}</span></td>`)} ${avExecChip(e)}</td></tr>`; });
};

/* ---------- نافذة النشاط: سطر حالة التنفيذ ---------- */
const _actForm219 = actForm;
actForm = function(id, preset){ _actForm219(id, preset); const e = id && S.byId?.get(id); const b = $(".drawer-b"); if (!e || !b || !S.form || S.form.kind !== "act") return;
  const x = actExec(e.id), past = e.grp === "past";
  const t = e.grp === "off" ? `النشاط ${esc(arStatus(e.st))}؛ لا تنفيذ متوقع` : x ? `${esc(avExecTxt(x))} · المصدر: ${esc(x.src.map(k => AV_SRC[k] || k).join("، "))}`
    : past ? "انتهى الموعد ولا يوجد مصدر يؤكد التنفيذ (تحقق الإمام عبر التصريح أو تسجيل الدرس)" : "لا تأكيد تنفيذ مسجل بعد";
  b.insertAdjacentHTML("afterbegin", `<div class="av-ex ${x ? "ok" : past ? "no" : ""}"><b>${esc(ACT_GRP[e.grp])} · ${esc(arStatus(e.st))}</b><span>${t}</span></div>`); };

/* ---------- التحميل ---------- */
const _render219 = render;
render = function(){ const r = _render219.apply(this, arguments);
  if (S.me && S.got && S.got.size >= 7 && !S.aexecBusy && Date.now() - S.aexecAt > (S.aexec ? 6e5 : 6e4)) { S.aexecAt = Date.now(); avExecLoad(); }
  return r; };
