/* ================= v291: منظومة صلاحيات رئيس القسم (واجهة الدفعة B10) =================
   صفحتان لرئيس القسم (ولمدير الإدارة العامة على قسم عرضه):
   - «الموظفون والصلاحيات»: موظفو القسم وحالتهم، مفاتيح كل موظف مصنّفة (تشغيل/إيقاف)، منح مؤقت بتاريخ انتهاء،
     مجموعات وظيفية، تفويض الإجازة، بحث وتصفية ومقارنة، سجل التغييرات، ومعاينة الأثر قبل كل حفظ.
   - «لوحة رئيس القسم»: مؤشرات القسم من دالة واحدة dept_head_dashboard().
   كل القواعد في الخادم (B10): الواجهة تعرض وتطلب فقط، والمعاينة من dept_perm_preview بالفاحص نفسه الذي يحكم الحفظ.
   قبل تطبيق B10 (الدالة غير موجودة، PGRST202) لا يظهر شيء من هذه الوحدة: لا مدخل في القائمة ولا خطأ.
   توزيع الأعباء = عدد المهام والمعاملات والالتزامات المسندة فقط؛ لا نقرات ولا نشاط تقني.
   المكوّنان العامّان .ui-switch و.ui-tabs في add291.css قابلان للاستعمال في أي شاشة. */
TITLES.depthead = "لوحة رئيس القسم";
TITLES.deptperm = "الموظفون والصلاحيات";

/*DH-PURE*/
const DH_ACT = { grant:"منح دائم", revoke:"سحب", temp_grant:"منح مؤقت", temp_revoke:"إنهاء منح مؤقت", expire:"انتهاء المدة", deleg_create:"تفويض إجازة",
  deleg_cancel:"إلغاء تفويض", deleg_end:"انتهاء تفويض", task_move:"نقل مهام بالتفويض", tpl_save:"حفظ مجموعة", tpl_archive:"أرشفة مجموعة", tpl_apply:"تطبيق مجموعة",
  limit:"تقييد في مجال", unlimit:"رفع التقييد", head_assign:"تعيين رئيس القسم", head_end:"إنهاء رئاسة القسم" };
const DH_CAP = { head:"رئيس القسم", director:"مدير الإدارة العامة", owner:"قرار المالك", system:"تلقائي" };
const DH_FILTERS = [["all", "الكل"], ["active", "فعّال"], ["off", "موقوف"], ["temp", "لديه مؤقت أو تفويض"], ["none", "بلا صلاحيات"]];
/* الدالة غير موجودة في الخادم بعد (قبل تطبيق B10) */
function dhMissing(e){ return !!e && (e.code === "PGRST202" || e.status === 404 || /Could not find the function|does not exist/i.test(e.message || "")); }
/* رسالة الخادم العربية تُعرض كما هي عند الرفض المقصود، وغيرها رسالة عامة */
function dhMsg(e, fallback){ const m = String(e?.message || ""); return e && ["42501", "22023", "P0001"].includes(e.code) && /[؀-ۿ]/.test(m) ? m : (fallback || "تعذّر تنفيذ الطلب الآن"); }
/* الصلاحيات السارية كما يعيدها الخادم → خريطة لكل مفتاح: دائم، مؤقت، تفويض */
function dhEff(perms){ const m = {}; for (const p of perms || []) { const o = m[p.perm] || (m[p.perm] = { perm:false, temp:null, deleg:null });
    if (p.src === "perm") o.perm = true; else if (p.src === "temp") o.temp = { id:p.id, from:p.from, until:p.until }; else if (p.src === "deleg") o.deleg = { id:p.id, from:p.from, until:p.until, user:p.src_user }; }
  return m; }
/* التغييرات المعلّقة (مفتاح → true/false) مطروحًا منها ما يطابق الحالة الحالية */
function dhChanges(eff, pend){ const out = []; for (const k of Object.keys(pend || {}).sort()) { const on = !!pend[k], cur = !!(eff[k] && eff[k].perm); if (on !== cur) out.push({ perm:k, op:on ? "grant" : "revoke" }); } return out; }
function dhTplChanges(tpl, until){ return (tpl?.perms || []).map(k => until ? { perm:k, op:"temp", until } : { perm:k, op:"grant" }); }
const dhNz = s => String(s || "").toLowerCase().replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[ً-ْـ]/g, "").trim();
function dhFilter(staff, q, f){ const W = dhNz(q).split(/\s+/).filter(Boolean);
  return (staff || []).filter(s => { const e = s.perms || [];
    if (f === "active" && !s.active) return false; if (f === "off" && s.active) return false;
    if (f === "temp" && !e.some(p => p.src !== "perm")) return false; if (f === "none" && e.length) return false;
    const hay = dhNz([s.name, s.username, s.title].join(" ")); return W.every(w => hay.includes(w)); }); }
/* نهاية اليوم المختار بتوقيت الكويت */
function dhUntilISO(d){ return /^\d{4}-\d{2}-\d{2}$/.test(d || "") ? d + "T23:59:00+03:00" : ""; }
function dhStartISO(d){ return /^\d{4}-\d{2}-\d{2}$/.test(d || "") ? d + "T00:00:00+03:00" : ""; }
/* تاريخ ووقت بتوقيت الكويت، 12 ساعة */
function dhWhen(iso, dateOnly){ if (!iso) return "—"; const t = new Date(iso); if (isNaN(t)) return "—";
  const P = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone:"Asia/Kuwait", day:"2-digit", month:"2-digit", year:"numeric", hour:"numeric", minute:"2-digit", hour12:true }).formatToParts(t).map(x => [x.type, x.value]));
  const d = `${P.day}/${P.month}/${P.year}`; return dateOnly ? d : `${d} ${P.hour}:${P.minute} ${/pm/i.test(P.dayPeriod) ? "م" : "ص"}`; }
function dhDayPlus(n, now){ const t = new Date((now || Date.now()) + n * 864e5); return new Intl.DateTimeFormat("en-CA", { timeZone:"Asia/Kuwait" }).format(t); }
/*DH-PURE-END*/

const DH = { asked:false, ok:null, cap:null, sp:null, spErr:"", spAt:0, busy:false, tab:"staff", q:"", f:"all", sel:null, pend:{}, cmp:[], cmpOn:false,
  log:null, logQ:"", dash:null, dashErr:"", dashAt:0, dashBusy:false };
const dhOn = () => DH.ok === true && !!DH.cap;
/* معدودات ليست في القاموس المركزي */
const DH_N = { perm:{ one:"صلاحية واحدة", two:"صلاحيتان", few:"صلاحيات", many:"صلاحية", f:1 }, chg:{ one:"تغيير واحد", two:"تغييران", few:"تغييرات", many:"تغييرًا" } };
async function dhRpc(fn, args){ const { data, error } = await sb.rpc(fn, args || {});
  if (error) { if (dhMissing(error)) DH.ok = false; else if (!["42501", "22023"].includes(error.code)) logErr("dh:" + fn, error); }
  return { data, error }; }
/* سؤال الخادم عن الصفة مرة واحدة بعد الدخول، للمديرين فقط */
async function dhCap(){ const { data, error } = await dhRpc("perm_admin_cap"); DH.ok = !error; DH.cap = error ? null : (data || null); dhNav(S.view);
  if (S.view === "depthead" || S.view === "deptperm") render(); }
function dhNav(v){ const nav = $("#nav"); if (!nav) return;
  if (!dhOn()) { nav.querySelectorAll('[data-nav="depthead"],[data-nav="deptperm"]').forEach(b => b.remove()); return; }
  if (!nav.querySelector('[data-nav="depthead"]')) { const at = nav.querySelector('[data-nav="exec"]') || nav.querySelector('button[data-nav="home"]');
    at?.insertAdjacentHTML("afterend", `<button data-nav="depthead"><svg><use href="#i-chart"/></svg><span>لوحة رئيس القسم</span></button><button data-nav="deptperm"><svg><use href="#i-users"/></svg><span>الموظفون والصلاحيات</span></button>`); }
  for (const k of ["depthead", "deptperm"]) nav.querySelector(`[data-nav="${k}"]`)?.setAttribute("aria-current", v === k ? "page" : "false"); }
const dhKey = k => (DH.sp?.keys || []).find(x => x.key === k);
const dhKeyLabel = k => dhKey(k)?.label || k;
const dhStaff = id => (DH.sp?.staff || []).find(s => s.id === id);
const dhName = id => dhStaff(id)?.name || (typeof whoName === "function" ? whoName(id) : "—");
const dhRole = r => (typeof ROLE_AR !== "undefined" && ROLE_AR[r]) || r;
const dhEmpty = t => `<div class="dh-none">${esc(t)}</div>`;
const dhGate = t => `<div class="panel dh-gate">${esc(t)}</div>`;

/* ---------- تحميل ---------- */
async function dhLoad(force){ if (DH.busy || (!force && DH.sp && Date.now() - DH.spAt < 6e4)) return; DH.busy = true;
  const { data, error } = await dhRpc("dept_staff_perms"); DH.busy = false; DH.spAt = Date.now();
  DH.spErr = error ? dhMsg(error, "تعذّر تحميل موظفي القسم الآن") : ""; if (!error) { DH.sp = data || {}; const l = await sb.rpc("dept_perm_limits", { p_dept:DH.sp.dept || null }); DH.lim = l.error ? null : l.data || []; }
  if (DH.sel && !dhStaff(DH.sel)) { DH.sel = null; DH.pend = {}; } }
async function dhLoadLog(){ const d = DH.sp?.dept; if (!d) return;
  const { data, error } = await sb.from("perm_log").select("id,at,actor,actor_cap,target,action,perm,reason,expires_at,after").eq("dept", d).order("id", { ascending:false }).limit(300);
  if (error) { logErr("dh:log", error); DH.log = []; toast("تعذّر تحميل سجل التغييرات"); } else DH.log = data || []; }
async function dhLoadDash(force){ if (DH.dashBusy || (!force && DH.dashAt && Date.now() - DH.dashAt < 12e4)) return; DH.dashBusy = true;
  const { data, error } = await dhRpc("dept_head_dashboard"); DH.dashBusy = false; DH.dashAt = Date.now();
  DH.dashErr = error ? dhMsg(error, "تعذّر تحميل لوحة رئيس القسم الآن، وبقية الصفحات تعمل كالمعتاد") : ""; if (!error) DH.dash = data || {}; }
const dhRefresh = async () => { await dhLoad(true); if (DH.tab === "log") await dhLoadLog(); if (S.view === "deptperm") render(); };

/* ---------- الموظفون والصلاحيات ---------- */
function dhChip(s){ const e = s.perms || [], n = new Set(e.map(p => p.perm)).size, t = e.filter(p => p.src !== "perm").length;
  return `${s.active ? `<span class="chip ok">فعّال</span>` : `<span class="chip bad">موقوف</span>`}<span class="chip" data-st-no>${esc(dhRole(s.role))}</span>${n ? `<span class="chip" data-st-no>${arCount(n, DH_N.perm)}</span>` : ""}${t ? `<span class="chip warn" data-st-no>${t} بتاريخ</span>` : ""}`; }
function dhList(){ const L = dhFilter(DH.sp.staff, DH.q, DH.f);
  if (!L.length) return dhEmpty("لا موظف يطابق البحث");
  return `<ul class="dh-list" role="listbox" aria-label="موظفو القسم">${L.map(s => `<li><button type="button" class="dh-st${DH.sel === s.id ? " on" : ""}" role="option" aria-selected="${DH.sel === s.id}" data-dh="sel" data-id="${esc(s.id)}">
      ${DH.cmpOn ? `<span class="dh-ck${DH.cmp.includes(s.id) ? " on" : ""}" aria-hidden="true"></span>` : ""}
      <span class="dh-sn"><b>${esc(s.name)}</b><small>${esc(s.title || s.username || "")}</small></span>
      <span class="dh-sc">${dhChip(s)}</span>
      <span class="dh-sw"><b class="num">${esc(String(s.tasks_open || 0))}</b><small>${s.tasks_late ? `مهام، ${esc(String(s.tasks_late))} متأخرة` : "مهام مفتوحة"}</small></span></button></li>`).join("")}</ul>`; }
function dhKeyRow(s, k, eff){ const e = eff[k.key] || {}, can = !!k.can && !!s.manageable, pend = DH.pend[k.key], on = pend === undefined ? !!e.perm : !!pend, dirty = pend !== undefined && !!pend !== !!e.perm;
  const why = !s.manageable ? (s.id === DH.sp.me ? "لا تغيّر صلاحياتك بنفسك" : "حساب مدير: يغيّره مدير الإدارة العامة") : (k.can || k.tier === "owner" ? "" : (k.why || ""));
  const extra = [e.temp ? `<span class="dh-tg">مؤقتة حتى <b class="num">${esc(dhWhen(e.temp.until, true))}</b>${can ? ` <button type="button" class="dh-lnk" data-dh="tend" data-id="${esc(String(e.temp.id))}" data-k="${esc(k.key)}">إنهاء</button>` : ""}</span>` : "",
    e.deleg ? `<span class="dh-tg">بتفويض من ${esc(dhName(e.deleg.user))} حتى <b class="num">${esc(dhWhen(e.deleg.until, true))}</b></span>` : ""].join("");
  return `<div class="dh-k${dirty ? " dirty" : ""}${k.tier === "owner" ? " owner" : ""}">
      <div class="dh-kt"><b>${esc(k.label)}</b>${k.tier === "sensitive" ? `<span class="chip warn" data-st-no>حساسة</span>` : ""}${k.tier === "owner" ? `<span class="chip" data-st-no>بقرار المالك</span>` : ""}
        <small>${esc(k.effect)}</small>${extra ? `<div class="dh-tgs">${extra}</div>` : ""}${why ? `<small class="dh-why">${esc(why)}</small>` : ""}</div>
      <div class="dh-ka">${can && s.active ? `<button type="button" class="btn btn-ghost dh-tb" data-dh="temp" data-k="${esc(k.key)}">مؤقت</button>` : ""}
        <button type="button" class="ui-switch" role="switch" aria-checked="${on}" aria-label="${esc(k.label)}" ${can && (s.active || on) ? "" : "disabled"} data-dh="tog" data-k="${esc(k.key)}"><i></i></button></div></div>`; }
/* B25: أزرار سريعة لضبط منطقة كاملة (إضافة/تعديل/حذف) دفعة واحدة. قاعدة عامة: تظهر لأي فئة مفاتيحها مفاتيح عمليات (op). */
function dhAreaOps(cat){ return (DH.sp.keys || []).filter(k => k.category === cat && k.op && k.can); }
function dhQset(s, cat){ const ks = dhAreaOps(cat); if (ks.length < 2 || !s.manageable || !s.active) return "";
  const area = ks[0].area, has = o => ks.some(k => k.op === o);
  const btn = (mode, label) => `<button type="button" class="btn btn-ghost dh-qb" data-dh="qset" data-area="${esc(area)}" data-mode="${esc(mode)}">${esc(label)}</button>`;
  return `<div class="dh-qset" role="group" aria-label="ضبط سريع لـ${esc(cat)}"><span class="dh-ql">ضبط سريع:</span>
      ${btn("all", "الكل")}${has("edit") ? btn("edit", "تعديل فقط") : ""}${has("add") ? btn("add", "إضافة فقط") : ""}${btn("none", "لا شيء")}</div>`; }
/* v713: المحرر يعمل بصلاحيات دوره كاملة، والتقييد في مجال بعينه قرار صريح مستقل عن المنح */
const dhLimited = (uid, area) => (DH.lim || []).some(x => x.user_id === uid && x.area === area);
function dhLimitRow(s, cat){ const area = (DH.sp.keys || []).find(k => k.category === cat && k.area)?.area; if (!area || s.role !== "editor" || !DH.lim) return "";
  const on = dhLimited(s.id, area);
  return `<div class="dh-qset"><span class="dh-ql">${on ? "مقيَّد: يعمل هنا بما هو مفعّل أدناه فقط" : "يعمل هنا بصلاحيات المحرر كاملة"}</span>${s.manageable && s.active ? `<button type="button" class="btn btn-ghost dh-qb" data-dh="limit" data-area="${esc(area)}" data-k="${esc(cat)}">${on ? "رفع التقييد" : "تقييد"}</button>` : ""}</div>`; }
async function dhLimit(area, cat){ const s = dhStaff(DH.sel); if (!s) return; const on = !dhLimited(s.id, area);
  const reason = await dhReason(on ? `تقييد ${s.name} في «${cat}»؟` : `رفع التقييد عن ${s.name} في «${cat}»؟`, on ? "لن يعمل في هذا المجال إلا بما هو مفعّل له بالاسم." : "تعود له صلاحيات المحرر كاملة في هذا المجال.", on ? "تقييد" : "رفع التقييد"); if (reason === null) return;
  const { error } = await dhRpc("dept_perm_limit", { p_uid:s.id, p_area:area, p_on:on, p_reason:reason }); if (error) return toast(dhMsg(error, "تعذّر حفظ التقييد"));
  toast(on ? "قُيّد في هذا المجال" : "رُفع التقييد"); DH.log = null; await dhRefresh(); }
function dhDetail(){ const s = dhStaff(DH.sel); if (!s) return `<div class="panel dh-det dh-hint">اختر موظفًا لعرض صلاحياته وتعديلها.</div>`;
  const eff = dhEff(s.perms), cats = [...new Set(DH.sp.keys.map(k => k.category))], ch = dhChanges(eff, DH.pend), tpls = DH.sp.templates || [];
  return `<section class="panel dh-det" aria-label="صلاحيات ${esc(s.name)}">
      <header class="dh-dh"><div><h3>${esc(s.name)}</h3><div class="dh-sc">${dhChip(s)}</div></div>
        ${s.manageable && s.active && tpls.length ? `<button type="button" class="btn btn-ghost" data-dh="tplapply">تطبيق مجموعة</button>` : ""}</header>
      ${cats.map(c => `<div class="dh-cat"><h4>${esc(c)}</h4>${dhLimitRow(s, c)}${dhQset(s, c)}${DH.sp.keys.filter(k => k.category === c).map(k => dhKeyRow(s, k, eff)).join("")}</div>`).join("")}
      ${ch.length ? `<div class="dh-bar" role="status"><span>${arCount(ch.length, DH_N.chg)} ${ch.length > 2 ? "لم تُحفظ" : "لم يُحفظ"}</span><span class="dh-bb"><button type="button" class="btn btn-ghost" data-dh="undo">تراجع</button><button type="button" class="btn btn-primary" data-dh="save">معاينة وحفظ</button></span></div>` : ""}</section>`; }
function dhCompare(){ const L = DH.cmp.map(dhStaff).filter(Boolean); if (L.length < 2) return `<div class="panel dh-det dh-hint">اختر موظفَين أو ثلاثة من القائمة للمقارنة.</div>`;
  const E = L.map(s => dhEff(s.perms));
  return `<section class="panel dh-det" aria-label="مقارنة الصلاحيات"><header class="dh-dh"><h3>مقارنة الصلاحيات</h3></header><div class="dh-scroll"><table class="dh-tbl dh-cmp"><thead><tr><th>الصلاحية</th>${L.map(s => `<th>${esc(s.name)}</th>`).join("")}</tr></thead>
    <tbody>${DH.sp.keys.map(k => { const row = E.map(e => e[k.key] || {}), diff = new Set(row.map(e => !!(e.perm || e.temp || e.deleg))).size > 1;
      return `<tr class="${diff ? "diff" : ""}"><td>${esc(k.label)}</td>${row.map(e => `<td>${e.perm ? `<span class="chip ok" data-st-no>دائمة</span>` : e.temp ? `<span class="chip warn" data-st-no>مؤقتة حتى ${esc(dhWhen(e.temp.until, true))}</span>` : e.deleg ? `<span class="chip warn" data-st-no>تفويض حتى ${esc(dhWhen(e.deleg.until, true))}</span>` : `<span class="dh-no">لا</span>`}</td>`).join("")}</tr>`; }).join("")}</tbody></table></div>
    <p class="dh-foot">الصفوف المظلّلة فيها اختلاف بين المختارين.</p></section>`; }
function dhTabStaff(){ return `<div class="dh-tools"><label class="search dh-q"><span class="sr-only">بحث</span><svg aria-hidden="true"><use href="#i-search"/></svg><input type="search" id="dh-q" placeholder="ابحث بالاسم أو المسمى" value="${esc(DH.q)}" autocomplete="off"></label>
      <label class="dh-f"><span class="sr-only">تصفية</span><select id="dh-f" class="f">${DH_FILTERS.map(([v, t]) => `<option value="${v}"${DH.f === v ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
      <button type="button" class="btn btn-ghost" data-dh="cmp" aria-pressed="${DH.cmpOn}">${DH.cmpOn ? "إنهاء المقارنة" : "مقارنة"}</button></div>
    <div class="dh-2"><div class="panel dh-lp" id="dh-lp">${dhList()}</div><div id="dh-dp">${DH.cmpOn ? dhCompare() : dhDetail()}</div></div>`; }
function dhTabTpl(){ const T = DH.sp.templates || [];
  return `<div class="dh-tools"><span class="dh-lead">مجموعة صلاحيات باسم وظيفي تُطبَّق على الموظف دفعة واحدة، دائمة أو بتاريخ انتهاء.</span><button type="button" class="btn btn-primary" data-dh="tplnew">مجموعة جديدة</button></div>
    ${T.length ? `<div class="dh-cards">${T.map(t => `<article class="panel dh-card"><header><h4>${esc(t.name)}</h4><span class="dh-bb"><button type="button" class="btn btn-ghost" data-dh="tpledit" data-id="${esc(String(t.id))}">تعديل</button><button type="button" class="btn btn-ghost" data-dh="tplarch" data-id="${esc(String(t.id))}">أرشفة</button></span></header>
      <div class="dh-sc">${t.perms.map(k => `<span class="chip" data-st-no>${esc(dhKeyLabel(k))}</span>`).join("")}</div>${t.note ? `<p>${esc(t.note)}</p>` : ""}</article>`).join("")}</div>` : dhEmpty("لا مجموعات بعد. أنشئ أول مجموعة لوظيفة تتكرر في القسم.")}`; }
function dhTabLog(){ if (!DH.log) return `<div class="loading">جارٍ تحميل السجل…</div>`;
  const W = dhNz(DH.logQ).split(/\s+/).filter(Boolean);
  const L = DH.log.filter(r => { const hay = dhNz([dhName(r.target), whoName(r.actor), DH_ACT[r.action], dhKeyLabel(r.perm || ""), r.reason].join(" ")); return W.every(w => hay.includes(w)); });
  return `<div class="dh-tools"><label class="search dh-q"><span class="sr-only">بحث في السجل</span><svg aria-hidden="true"><use href="#i-search"/></svg><input type="search" id="dh-lq" placeholder="ابحث باسم الموظف أو الصلاحية أو السبب" value="${esc(DH.logQ)}" autocomplete="off"></label>
      <span class="dh-lead">${arCount(L.length, DH_N.chg)} · السجل لا يُعدَّل ولا يُحذف</span></div>
    ${L.length ? `<div class="dh-scroll"><table class="dh-tbl"><thead><tr><th>الوقت</th><th>من</th><th>لمن</th><th>الإجراء</th><th>الصلاحية</th><th>حتى</th><th>السبب</th></tr></thead><tbody>${L.map(r => `<tr>
      <td data-l="الوقت" class="num">${esc(dhWhen(r.at))}</td><td data-l="من">${r.actor ? esc(whoName(r.actor)) : esc(DH_CAP[r.actor_cap] || "تلقائي")}<small> ${esc(r.actor ? (DH_CAP[r.actor_cap] || "") : "")}</small></td>
      <td data-l="لمن">${r.target ? esc(dhName(r.target)) : "—"}</td><td data-l="الإجراء">${esc(DH_ACT[r.action] || r.action)}</td>
      <td data-l="الصلاحية">${r.perm ? esc(dhKeyLabel(r.perm)) : (r.after?.name ? esc(r.after.name) : "—")}</td><td data-l="حتى" class="num">${r.expires_at ? esc(dhWhen(r.expires_at, true)) : "—"}</td>
      <td data-l="السبب">${esc(r.reason || "—")}</td></tr>`).join("")}</tbody></table></div>` : dhEmpty("لا تغييرات مسجّلة تطابق البحث.")}`; }
function vDeptPerm(){
  if (DH.ok === false) return dhGate("إدارة صلاحيات القسم تنتظر تفعيلها في قاعدة البيانات.");
  if (!dhOn()) return DH.ok === null && S.me?.role === "admin" ? `<div class="loading">جارٍ التحقق من الصلاحية…</div>` : dhGate("هذه الصفحة لرئيس القسم أو مدير الإدارة العامة فقط.");
  if (!DH.sp && !DH.spErr) { dhLoad().then(() => { if (S.view === "deptperm") render(); }); return `<div class="loading">جارٍ تحميل موظفي القسم…</div>`; }
  if (!DH.sp) return `<div class="panel dh-gate">${esc(DH.spErr)} <button type="button" class="btn btn-ghost" data-dh="ref">إعادة المحاولة</button></div>`;
  const sp = DH.sp, tabs = [["staff", "الموظفون"], ["tpl", "المجموعات الوظيفية"], ["log", "سجل التغييرات"]];
  const body = DH.tab === "tpl" ? dhTabTpl() : DH.tab === "log" ? dhTabLog() : dhTabStaff();
  return `<div class="dh">
    <div class="dh-top"><div class="dh-ttl"><span class="dh-kick">${esc(sp.dept_name || "")}</span>
        <span class="dh-sum">${esc(DH_CAP[sp.cap] || "")}${sp.cap === "director" ? " · قسم العرض" : ""} · ${sp.head ? `رئيس القسم: ${esc(sp.head.name)}` : "لا رئيس معيَّن لهذا القسم"} · ${arCount((sp.staff || []).length, "موظف")}${sp.expiring ? ` · <b class="num">${esc(String(sp.expiring))}</b> تنتهي خلال أسبوع` : ""}</span></div>
      <div class="dh-bb"><button type="button" class="btn btn-ghost" data-dh="ref">تحديث</button></div></div>
    <div class="ui-tabs" role="tablist" aria-label="أقسام الصفحة">${tabs.map(([k, t]) => `<button type="button" role="tab" aria-selected="${DH.tab === k}" data-dh="tab" data-k="${k}">${esc(t)}</button>`).join("")}</div>
    <div class="dh-body" role="tabpanel">${body}</div>
    <p class="dh-foot">كل تغيير يُعاين أثره قبل الحفظ ويُسجَّل باسمك وسببه. صلاحيات الاعتماد المالي ورؤية المبالغ بقرار المالك فقط.</p></div>`; }

/* ---------- المعاينة ثم الحفظ ---------- */
function dhPreviewHtml(p, needReason){ const li = (a, cls, f) => a.length ? `<ul class="dh-pv ${cls}">${a.map(f).join("")}</ul>` : "";
  return `<div class="dh-pvw"><p class="dh-pvt">${esc(p.target?.name || "")} · ${esc(dhRole(p.target?.role))}</p>
    ${p.gains.length ? `<h5>سيستطيع بعد الحفظ</h5>${li(p.gains, "gain", g => `<li><b>${esc(g.label)}</b>${g.until ? ` <span class="chip warn" data-st-no>حتى ${esc(dhWhen(g.until, true))}</span>` : ""}<small>${esc(g.effect)}</small></li>`)}` : ""}
    ${p.loses.length ? `<h5>لن يستطيع بعد الحفظ</h5>${li(p.loses, "lose", g => `<li><b>${esc(g.label)}</b><small>${esc(g.effect)}</small></li>`)}` : ""}
    ${p.refused.length ? `<h5>مرفوض ولن يُحفظ</h5>${li(p.refused, "ref", g => `<li><b>${esc(g.label)}</b><small>${esc(g.why)}</small></li>`)}` : ""}
    ${p.notes.length ? li(p.notes, "note", n => `<li><small>${esc(n)}</small></li>`) : ""}
    ${!p.gains.length && !p.loses.length && !p.refused.length ? `<p class="dh-pvn">لا تغيير فعلي.</p>` : ""}
    <h5>صلاحياته بعد الحفظ</h5><div class="dh-sc">${p.after.length ? p.after.map(a => `<span class="chip" data-st-no>${esc(a.label)}</span>`).join("") : `<span class="dh-no">بلا صلاحيات</span>`}</div>
    ${needReason && p.can_save ? `<label class="fld dh-rs"><span class="lbl">السبب (يُسجَّل)</span><textarea class="f dh-reason" rows="2" maxlength="500" data-autofocus placeholder="مثال: تكليف بمتابعة المنسقين"></textarea><small class="dh-err" hidden>اكتب السبب في خمسة أحرف على الأقل</small></label>` : ""}</div>`; }
/* تعرض أثر التغييرات من الخادم وتعيد السبب عند التأكيد، أو null عند الإلغاء أو الرفض */
async function dhConfirm(uid, changes, title){ const { data:p, error } = await dhRpc("dept_perm_preview", { p_uid:uid, p_changes:changes });
  if (error || !p) { toast(dhMsg(error, "تعذّرت معاينة الأثر")); return null; }
  let reason = "";
  const ok = await uiConfirm("", { title, html:dhPreviewHtml(p, true), wide:true, tone:p.refused.length ? "warn" : "", ok:"حفظ التغييرات",
    actions:p.can_save ? undefined : [{ v:"cancel", label:"إغلاق", cls:"btn-ghost" }],
    onAction:(v, dlg) => { reason = (dlg.querySelector(".dh-reason")?.value || "").trim(); if (reason.length < 5) { const e = dlg.querySelector(".dh-err"); if (e) e.hidden = false; dlg.querySelector(".dh-reason")?.focus(); return false; } } });
  return ok && p.can_save ? reason : null; }
async function dhSave(){ const s = dhStaff(DH.sel); if (!s) return; const ch = dhChanges(dhEff(s.perms), DH.pend); if (!ch.length) return;
  const reason = await dhConfirm(s.id, ch, "معاينة أثر التغيير قبل الحفظ"); if (reason === null) return;
  let done = 0;
  for (const c of ch) { const { error } = await dhRpc("dept_perm_set", { p_uid:s.id, p_perm:c.perm, p_on:c.op === "grant", p_reason:reason });
    if (error) { toast(dhMsg(error, "تعذّر حفظ التغيير")); break; } done++; }
  DH.pend = {}; if (done) toast(`حُفظ ${arCount(done, DH_N.chg)}`); DH.log = null; await dhRefresh(); }
async function dhTemp(k){ const s = dhStaff(DH.sel), key = dhKey(k); if (!s || !key) return; let day = "";
  const v = await uiDialog({ title:`منح مؤقت: ${key.label}`, msg:`لـ ${s.name}. تسقط الصلاحية تلقائيًا عند نهاية اليوم المحدد.`, ok:"التالي: معاينة الأثر",
    html:`<label class="fld"><span class="lbl">تنتهي في</span><input type="date" class="f dh-day" min="${esc(dhDayPlus(0))}" max="${esc(dhDayPlus(180))}" value="${esc(dhDayPlus(7))}" data-autofocus></label>`,
    onAction:(x, dlg) => { day = dlg.querySelector(".dh-day")?.value || ""; return !!dhUntilISO(day) && day >= dhDayPlus(0); } });
  if (v !== "ok") return; const until = dhUntilISO(day);
  const reason = await dhConfirm(s.id, [{ perm:k, op:"temp", until }], "معاينة أثر المنح المؤقت"); if (reason === null) return;
  const { error } = await dhRpc("dept_perm_temp", { p_uid:s.id, p_perm:k, p_expires:until, p_reason:reason });
  if (error) return toast(dhMsg(error, "تعذّر المنح المؤقت")); toast("مُنحت الصلاحية مؤقتًا"); DH.log = null; await dhRefresh(); }
/* سبب مكتوب لإجراء واحد (إنهاء، إلغاء، أرشفة) */
async function dhReason(title, msg, ok){ let reason = "";
  const v = await uiDialog({ title, msg, ok, tone:"warn", html:`<label class="fld dh-rs"><span class="lbl">السبب (يُسجَّل)</span><textarea class="f dh-reason" rows="2" maxlength="500" data-autofocus></textarea><small class="dh-err" hidden>اكتب السبب في خمسة أحرف على الأقل</small></label>`,
    onAction:(x, dlg) => { reason = (dlg.querySelector(".dh-reason")?.value || "").trim(); if (reason.length < 5) { dlg.querySelector(".dh-err").hidden = false; return false; } } });
  return v === "ok" ? reason : null; }
async function dhTempEnd(id, k){ const reason = await dhReason("إنهاء المنح المؤقت الآن؟", `«${dhKeyLabel(k)}» تسقط فورًا، ويبقى السطر في السجل.`, "إنهاء المنح"); if (reason === null) return;
  const { error } = await dhRpc("dept_perm_temp_revoke", { p_id:+id, p_reason:reason }); if (error) return toast(dhMsg(error, "تعذّر إنهاء المنح")); toast("أُنهي المنح المؤقت"); DH.log = null; await dhRefresh(); }
async function dhTplApply(){ const s = dhStaff(DH.sel), T = DH.sp.templates || []; if (!s || !T.length) return; let id = "", day = "";
  const v = await uiDialog({ title:"تطبيق مجموعة وظيفية", msg:`على ${s.name}. اترك التاريخ فارغًا للمنح الدائم.`, ok:"التالي: معاينة الأثر",
    html:`<label class="fld"><span class="lbl">المجموعة</span><select class="f dh-tp" data-autofocus>${T.map(t => `<option value="${esc(String(t.id))}">${esc(t.name)}</option>`).join("")}</select></label>
      <label class="fld"><span class="lbl">تنتهي في (اختياري)</span><input type="date" class="f dh-day" min="${esc(dhDayPlus(0))}" max="${esc(dhDayPlus(180))}"></label>`,
    onAction:(x, dlg) => { id = dlg.querySelector(".dh-tp")?.value || ""; day = dlg.querySelector(".dh-day")?.value || ""; return !!id; } });
  if (v !== "ok") return; const t = T.find(x => String(x.id) === id), until = dhUntilISO(day);
  const reason = await dhConfirm(s.id, dhTplChanges(t, until), `معاينة أثر مجموعة «${t.name}»`); if (reason === null) return;
  const { error } = await dhRpc("perm_template_apply", { p_tpl:t.id, p_uid:s.id, p_reason:reason, p_expires:until || null });
  if (error) return toast(dhMsg(error, "تعذّر تطبيق المجموعة")); toast("طُبّقت المجموعة"); DH.pend = {}; DH.log = null; await dhRefresh(); }

/* ---------- المجموعات ---------- */
function dhKeyChecks(sel, only){ return `<div class="dh-cks">${(DH.sp.keys || []).filter(k => k.can && (!only || only.includes(k.key))).map(k => `<label class="dh-cl"><input type="checkbox" value="${esc(k.key)}"${sel.includes(k.key) ? " checked" : ""}><span><b>${esc(k.label)}</b><small>${esc(k.effect)}</small></span></label>`).join("") || `<span class="dh-no">لا صلاحيات متاحة</span>`}</div>`; }
function dhTplForm(id){ const t = (DH.sp.templates || []).find(x => String(x.id) === String(id)) || { perms:[] };
  openDrawer(t.id ? "تعديل مجموعة وظيفية" : "مجموعة وظيفية جديدة", `<form id="dh-tf" data-id="${esc(String(t.id || ""))}">
      <label class="fld"><span class="lbl">اسم المجموعة</span><input class="f" name="name" maxlength="60" required value="${esc(t.name || "")}" placeholder="مثال: منسق الجاليات"></label>
      <div class="fld"><span class="lbl">الصلاحيات</span>${dhKeyChecks(t.perms)}</div>
      <label class="fld"><span class="lbl">ملاحظة (اختياري)</span><input class="f" name="note" maxlength="300" value="${esc(t.note || "")}"></label></form>`,
    `<button type="button" class="btn btn-ghost" data-close>إلغاء</button><button type="button" class="btn btn-primary" data-dh="tplsave">حفظ المجموعة</button>`); }
async function dhTplSave(){ const shut = drawerNow(); const f = $("#dh-tf"); if (!f) return; const name = f.name.value.trim(), perms = [...f.querySelectorAll(".dh-cks input:checked")].map(x => x.value);
  if (name.length < 2) return toast("اكتب اسم المجموعة"); if (!perms.length) return toast("اختر صلاحية واحدة على الأقل");
  const { error } = await dhRpc("perm_template_save", { p_id:f.dataset.id ? +f.dataset.id : null, p_name:name, p_perms:perms, p_note:f.note.value.trim() || null, p_dept:DH.sp.dept });
  if (error) return toast(dhMsg(error, "تعذّر حفظ المجموعة")); shut(); toast("حُفظت المجموعة"); DH.log = null; await dhRefresh(); }
async function dhTplArch(id){ const t = (DH.sp.templates || []).find(x => String(x.id) === String(id)); if (!t) return;
  const reason = await dhReason(`أرشفة مجموعة «${t.name}»؟`, "لا تُحذف، وما مُنح بها يبقى كما هو.", "أرشفة"); if (reason === null) return;
  const { error } = await dhRpc("perm_template_archive", { p_id:t.id, p_reason:reason }); if (error) return toast(dhMsg(error, "تعذّرت الأرشفة")); toast("أُرشفت المجموعة"); DH.log = null; await dhRefresh(); }

/* ---------- تفويض الإجازة ---------- */
const DH_DL = { from:"", tasks:[] };
function dhDelegForm(){ const st = (DH.sp.staff || []).filter(s => s.active), src = st.filter(s => s.manageable || s.id === DH.sp.me), dst = st.filter(s => s.manageable);
  if (!DH_DL.from || !src.some(s => s.id === DH_DL.from)) DH_DL.from = src[0]?.id || "";
  const f = dhStaff(DH_DL.from), held = f ? (f.id === DH.sp.me ? DH.sp.keys.filter(k => k.can).map(k => k.key) : (f.perms || []).filter(p => p.src === "perm").map(p => p.perm)) : [];
  openDrawer("تفويض أثناء الإجازة", `<form id="dh-df">
      <label class="fld"><span class="lbl">المفوِّض (صاحب الإجازة)</span><select class="f" name="from" id="dh-dfrom">${src.map(s => `<option value="${esc(s.id)}"${s.id === DH_DL.from ? " selected" : ""}>${esc(s.name)}</option>`).join("")}</select></label>
      <label class="fld"><span class="lbl">البديل</span><select class="f" name="to">${dst.filter(s => s.id !== DH_DL.from).map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("")}</select></label>
      <div class="dh-2f"><label class="fld"><span class="lbl">من تاريخ</span><input class="f" type="date" name="d1" min="${esc(dhDayPlus(0))}" value="${esc(dhDayPlus(0))}"></label>
        <label class="fld"><span class="lbl">إلى تاريخ</span><input class="f" type="date" name="d2" min="${esc(dhDayPlus(0))}" max="${esc(dhDayPlus(120))}" value="${esc(dhDayPlus(7))}"></label></div>
      <div class="fld"><span class="lbl">الصلاحيات التي يحملها المفوِّض</span>${dhKeyChecks([], held)}</div>
      <div class="fld"><span class="lbl">مهامه المفتوحة</span><div class="dh-cks dh-tks">${DH_DL.tasks.length ? DH_DL.tasks.map(t => `<label class="dh-cl"><input type="checkbox" data-task value="${esc(String(t.id))}"><span><b>${esc(t.title || "مهمة")}</b><small>${esc(t.status || "")}${t.due ? " · " + esc(fmt(t.due)) : ""}</small></span></label>`).join("") : `<span class="dh-no">لا مهام مفتوحة مسندة له</span>`}</div></div>
      <label class="fld"><span class="lbl">السبب (يُسجَّل)</span><input class="f" name="reason" maxlength="500" placeholder="مثال: إجازة سنوية"></label></form>`,
    `<button type="button" class="btn btn-ghost" data-close>إلغاء</button><button type="button" class="btn btn-primary" data-dh="dlsave">مراجعة التفويض</button>`); }
async function dhDelegOpen(from){ if (from) DH_DL.from = from; else if (!DH_DL.from) DH_DL.from = (DH.sp.staff || []).find(s => s.active && s.manageable)?.id || "";
  DH_DL.tasks = [];
  if (DH_DL.from) { const { data, error } = await sb.from("tasks").select("id,title,status,due").eq("assignee", DH_DL.from).in("status", ["جديدة", "تم الاستلام", "قيد التنفيذ"]).order("due", { ascending:true }).limit(100);
    if (error) logErr("dh:tasks", error); else DH_DL.tasks = data || []; }
  dhDelegForm(); }
async function dhDelegSave(){ const shut = drawerNow(); const f = $("#dh-df"); if (!f) return; const from = f.from.value, to = f.to?.value || "", d1 = f.d1.value, d2 = f.d2.value, reason = f.reason.value.trim();
  const perms = [...f.querySelectorAll(".dh-cks input:checked:not([data-task])")].map(x => x.value), tasks = [...f.querySelectorAll("input[data-task]:checked")].map(x => x.value);
  if (!to) return toast("اختر البديل"); if (!perms.length && !tasks.length) return toast("اختر صلاحية أو مهمة واحدة على الأقل");
  if (!dhStartISO(d1) || !dhUntilISO(d2) || d2 < d1) return toast("راجع تاريخي البدء والانتهاء"); if (reason.length < 5) return toast("اكتب سبب التفويض");
  const ok = await uiConfirm(`من ${dhName(from)} إلى ${dhName(to)}، من ${fmt(d1)} إلى ${fmt(d2)}.`, { title:"تأكيد تفويض الإجازة", ok:"تفويض", wide:true,
    html:`<div class="dh-pvw">${perms.length ? `<h5>صلاحيات يكتسبها البديل مؤقتًا</h5><ul class="dh-pv gain">${perms.map(k => `<li><b>${esc(dhKeyLabel(k))}</b><small>${esc(dhKey(k)?.effect || "")}</small></li>`).join("")}</ul>` : ""}
      ${tasks.length ? `<h5>مهام تنتقل إليه ثم تعود</h5><p class="dh-pvn">${arCount(tasks.length, "مهمة")}. ما ينجزه البديل لا يُعاد.</p>` : ""}<p class="dh-pvn">ينتهي التفويض تلقائيًا في موعده، ويمكن إلغاؤه قبل ذلك.</p></div>` });
  if (!ok) return;
  const { error } = await dhRpc("perm_delegation_create", { p_from:from, p_to:to, p_perms:perms, p_task_ids:tasks, p_starts:d1 > dhDayPlus(0) ? dhStartISO(d1) : null, p_ends:dhUntilISO(d2), p_reason:reason });
  if (error) return toast(dhMsg(error, "تعذّر إنشاء التفويض")); shut(); toast("أُنشئ التفويض"); DH.log = null; await dhRefresh(); }
async function dhDelegCancel(id){ const reason = await dhReason("إلغاء التفويض الآن؟", "تسقط صلاحيات البديل فورًا وتعود المهام المفتوحة لصاحبها.", "إلغاء التفويض"); if (reason === null) return;
  const { error } = await dhRpc("perm_delegation_cancel", { p_id:+id, p_reason:reason }); if (error) return toast(dhMsg(error, "تعذّر إلغاء التفويض")); toast("أُلغي التفويض"); DH.log = null; await dhRefresh(); }

/* ---------- لوحة رئيس القسم ---------- */
const dhT = (label, n, tone, goKey, sub) => `<button type="button" class="ex-t${tone && +n > 0 ? " " + tone : ""}" data-dhgo="${esc(goKey || "")}" aria-label="${esc(label)}: ${esc(String(n))}"><span class="ex-l">${esc(label)}</span><b class="ex-n num">${esc(String(n))}</b>${sub ? `<span class="ex-sub">${esc(sub)}</span>` : ""}</button>`;
const dhSec = (cls, title, note, body) => `<section class="ex-sec ${cls}" aria-label="${esc(title)}"><header class="ex-h"><h3>${esc(title)}</h3>${note ? `<span class="ex-note">${esc(note)}</span>` : ""}</header>${body}</section>`;
const DH_GO = { txc:() => go("txc"), oblig:() => go("oblig"), tasks:() => go("tasks", { tkt:"team" }), inbox:() => go("inbox", { rqt:"بانتظار الموافقة" }), portal:() => go("portal"), rewards:() => go("rewards"),
  acts_up:() => go("acts", { st:"قادم", q:"", type:"", comm:"", gov:"", day:"" }), acts_soon:() => go("acts", { st:"ينتهي قريباً", q:"", type:"", comm:"", gov:"", day:"" }), fix:() => go("fix", { fxk:"" }),
  perms:() => { DH.tab = "staff"; go("deptperm"); }, exec:() => go("exec"), radar:() => go("radar") };
function vDeptHead(){
  if (DH.ok === false) return dhGate("لوحة رئيس القسم تنتظر تفعيلها في قاعدة البيانات.");
  if (!dhOn()) return DH.ok === null && S.me?.role === "admin" ? `<div class="loading">جارٍ التحقق من الصلاحية…</div>` : dhGate("لوحة رئيس القسم لرئيس القسم أو مدير الإدارة العامة فقط.");
  if (!DH.dash && !DH.dashErr) { dhLoadDash().then(() => { if (S.view === "depthead") render(); }); return `<div class="loading">جارٍ تجهيز لوحة رئيس القسم…</div>`; }
  if (!DH.dash) return `<div class="panel dh-gate">${esc(DH.dashErr)} <button type="button" class="btn btn-ghost" data-dh="dref">إعادة المحاولة</button></div>`;
  aprReset();void aprLoad();
  const d = DH.dash, x = d.exec || {}, n = k => +(x[k]?.n ?? 0), w = d.waiting || {}, tx = d.tx || {}, ob = d.obligations || {}, pm = d.perms || {}, wl = d.workload || [], rw = d.reward || [], rr = d.reward_returns || [];
  const dec = ibDecisions(), wait = (w.portal || 0) + (w.tasks_mgr || 0) + (w.reward_sheets || 0) + dec.length;
  const maxW = Math.max(1, ...wl.map(r => r.tasks + r.tx + r.obl));
  const head = `<div class="ex-top"><div class="ex-ttl"><span class="ex-kick">${esc(d.dept_name || "")}</span>
      <span class="ex-sum">${wait ? `<b>${arCount(wait, "بند")}</b> ${arAgree(wait, "ينتظر", "ينتظران", "تنتظر")} قرارك` : "لا شيء ينتظر قرارك"} · آخر تحديث ${esc(dhWhen(d.at).split(" ").slice(1).join(" "))}</span></div>
      <div class="ex-tools"><button type="button" class="btn btn-ghost" data-dhgo="perms">الموظفون والصلاحيات</button><button type="button" class="btn btn-ghost" data-dh="dref">تحديث</button></div></div>`;
  const sWait = dhSec("ex-w12", "ينتظر قرارك", "", `<div class="ex-ts ex-ts5">${dhT("طلبات بانتظار رد الجهة", w.requests || 0, "", "inbox")}${dhT("طلبات البوابة المعلّقة", w.portal || 0, "warn", "portal")}${dhT("مهام تنتظر المدير", w.tasks_mgr || 0, "gold", "tasks")}${dhT("كشوف مكافآت جاهزة للاعتماد", w.reward_sheets || 0, "gold", "rewards")}${dhT("كشوف معادة لم تُستكمل", w.reward_returns || 0, "warn", "rewards")}</div>${dec.length ? `<div class="ib-list">${dec.map(ibDecCard).join("")}</div>` : ""}`);
  const sTx = dhSec("ex-w6", "المعاملات", "بحالتها الحالية", `<div class="ex-ts ex-ts3">${dhT("كل المعاملات", tx.total || 0, "", "txc")}${dhT("مفتوحة", tx.open || 0, "", "txc")}${dhT("متأخرة", tx.late || 0, "bad", "txc")}</div>
      ${(tx.by_status || []).length ? `<div class="ex-rows">${tx.by_status.slice(0, 7).map(s => `<button type="button" class="ex-r" data-dhgo="txc"><span class="ex-rl">${esc(s.status)}</span><span class="ex-rb"><i style="width:${(s.n / Math.max(1, tx.total) * 100).toFixed(1)}%"></i></span><b class="num">${esc(String(s.n))}</b><span class="ex-ro"></span></button>`).join("")}</div>` : `<div class="ex-none">لا معاملات مسجّلة</div>`}
      ${tx.unowned ? `<p class="dh-foot">${arCount(tx.unowned, "معاملة")} مفتوحة بلا مسؤول.</p>` : ""}`);
  const sOb = dhSec("ex-w6", "الالتزامات والاستحقاقات", "", `<div class="ex-ts ex-ts3">${dhT("كل الالتزامات", ob.total || 0, "", "oblig")}${dhT("تستحق هذا الأسبوع", ob.week || 0, "warn", "oblig")}${dhT("متأخرة", ob.late || 0, "bad", "oblig")}</div>
      ${(ob.by_kind || []).length ? `<div class="ex-rows">${ob.by_kind.slice(0, 6).map(s => `<button type="button" class="ex-r" data-dhgo="oblig"><span class="ex-rl">${esc((typeof OB_K !== "undefined" && OB_K[s.kind]) || (typeof RD_K !== "undefined" && RD_K[s.kind]) || (/[\u0600-\u06FF]/.test(s.kind || "") ? s.kind : "التزامات أخرى"))}${s.late ? ` <span class="chip bad">${esc(String(s.late))} متأخرة</span>` : ""}</span><span class="ex-rb"><i style="width:${(s.n / Math.max(1, ob.total) * 100).toFixed(1)}%"></i></span><b class="num">${esc(String(s.n))}</b><span class="ex-ro"></span></button>`).join("")}</div>` : `<div class="ex-none">لا التزامات قائمة</div>`}`);
  const rwSt = r => r.locked ? ["معتمد", "ok"] : r.can_approve_now ? ["جاهز للاعتماد", "gold"] : r.issues ? [`${arCount(r.issues, "ملاحظة")} تحتاج استكمالًا`, "warn"] : r.month_ended ? ["بانتظار المراجعة", "warn"] : ["الشهر لم ينته", ""];
  const sRw = dhSec("ex-w6", "كشوف المكافآت", "الحالة فقط، بلا مبالغ", rw.length ? `<div class="dh-rw">${rw.map(r => { const [t, c] = rwSt(r); return `<div class="dh-rwr"><b>${esc(typeof monLabel === "function" ? monLabel(r.month) : r.month)}</b><span class="chip ${c}" data-st-no>${esc(t)}</span><small>${arCount(r.khatibs || 0, "خطيب")}</small>
        ${!r.locked && aprHeadCurrent() ? `<span class="dh-bb"><button type="button" class="btn btn-ghost" data-dh="rwret" data-k="return" data-m="${esc(r.month)}">إعادة للموظف</button><button type="button" class="btn btn-ghost" data-dh="rwret" data-k="reject" data-m="${esc(r.month)}">رفض الاعتماد</button></span>` : ""}</div>`; }).join("")}</div>
      ${rr.length ? `<ul class="dh-pv ref">${rr.map(r => `<li><b>${esc(r.action === "reject" ? "رُفض اعتماد" : "أُعيد")} كشف ${esc(typeof monLabel === "function" ? monLabel(r.month) : r.month)}</b><small>${esc(r.reason)} · ${esc(dhWhen(r.at))}</small></li>`).join("")}</ul>` : ""}
      <div class="ex-tools"><button type="button" class="btn btn-ghost" data-dhgo="rewards">فتح مكافآت الخطباء</button></div>` : `<div class="ex-none">لا كشوف مكافآت لهذا القسم</div>`);
  const sAct = dhSec("ex-w6", "الأنشطة", "القادمة والتي تحتاج متابعة", `<div class="ex-ts">${dhT("قادمة", n("act_up"), "", "acts_up")}${dhT("تنتهي خلال 14 يومًا", n("act_soon"), "warn", "acts_soon")}${dhT("بلا تاريخ", n("act_nodate"), "bad", "fix")}${dhT("ناقصة البيانات", n("dq_total"), "warn", "fix")}${dhT("الجمعة القادمة بلا خطيب", n("fri_next_miss"), "bad", "radar")}</div>`);
  const sWl = dhSec("ex-w12", "توزيع الأعباء", d.workload_note || "عدد المهام والمعاملات والالتزامات المسندة فقط", wl.length ? `<div class="dh-scroll"><table class="dh-tbl dh-wl"><thead><tr><th>الموظف</th><th>المهام</th><th>المعاملات</th><th>الالتزامات</th><th>المجموع</th></tr></thead><tbody>${wl.map(r => { const tot = r.tasks + r.tx + r.obl;
      return `<tr><td data-l="الموظف"><b>${esc(r.name)}</b></td><td data-l="المهام" class="num">${esc(String(r.tasks))}${r.tasks_late ? ` <span class="chip bad">${esc(String(r.tasks_late))} متأخرة</span>` : ""}</td><td data-l="المعاملات" class="num">${esc(String(r.tx))}${r.tx_late ? ` <span class="chip bad">${esc(String(r.tx_late))} متأخرة</span>` : ""}</td>
        <td data-l="الالتزامات" class="num">${esc(String(r.obl))}${r.obl_late ? ` <span class="chip bad">${esc(String(r.obl_late))} متأخرة</span>` : ""}</td><td data-l="المجموع"><span class="dh-wb"><i style="width:${(tot / maxW * 100).toFixed(1)}%"></i></span><b class="num">${tot}</b></td></tr>`; }).join("")}</tbody></table></div>` : `<div class="ex-none">لا موظفين في القسم</div>`);
  const sPm = dhSec("ex-w6", "الصلاحيات", "", `<div class="ex-ts">${dhT("منح بتاريخ سارية", pm.temp_live || 0, "", "perms")}${dhT("تنتهي خلال أسبوع", pm.expiring || 0, "warn", "perms")}</div>`);
  const rec = d.recent || [], AA = { INSERT:"إضافة", UPDATE:"تعديل", DELETE:"حذف" };
  const sRec = dhSec("ex-w6", "آخر العمليات", "من سجل أعمال القسم", rec.length ? `<ul class="dh-rec">${rec.map(r => `<li><span class="num">${esc(dhWhen(r.at))}</span><b>${esc(whoName(r.by))}</b><span>${esc(AA[String(r.action || "").toUpperCase()] || r.action || "")}${r.summary ? ": " + esc(r.summary) : ""}</span></li>`).join("")}</ul>` : `<div class="ex-none">لا عمليات مسجّلة</div>`);
  return `<div class="ex dh-ex">${head}<div class="ex-grid">${sWait}${sTx}${sOb}${sRw}${sAct}${sWl}${sPm}${sRec}</div>
    <p class="ex-foot">كل رقم يُحسب في الخادم وفق قسمك وصلاحياتك. للمؤشرات التفصيلية افتح <button type="button" class="dh-lnk" data-dhgo="exec">لوحة القيادة</button>.</p></div>`; }
async function dhRwReturn(kind, month){ const scope=aprScope();await aprLoad(true);if(scope!==aprScope()||!aprHeadCurrent())return toast("قرار الكشف لرئيس القسم المعيّن أو مدير النظام فقط."); let reason = ""; const ret = kind === "return";
  const v = await uiDialog({ title:ret ? "إعادة الكشف للموظف لاستكمال النواقص؟" : "رفض اعتماد الكشف؟", msg:`كشف ${typeof monLabel === "function" ? monLabel(month) : month}. السبب يُسجَّل ويراه فريق القسم، ولا يتغيّر شيء في الكشف نفسه.`, ok:ret ? "إعادة الكشف" : "رفض الاعتماد", tone:"warn",
    html:`<label class="fld dh-rs"><span class="lbl">السبب</span><textarea class="f dh-reason" rows="3" maxlength="1000" data-autofocus placeholder="اكتب ما ينقص الكشف"></textarea><small class="dh-err" hidden>اكتب السبب في عشرة أحرف على الأقل</small></label>`,
    onAction:(x, dlg) => { reason = (dlg.querySelector(".dh-reason")?.value || "").trim(); if (reason.length < 10) { dlg.querySelector(".dh-err").hidden = false; return false; } } });
  if (v !== "ok") return;
  const { error } = await dhRpc("reward_sheet_return", { p_month:month, p_action:kind, p_reason:reason });
  if (error) return toast(dhMsg(error, "تعذّر تسجيل الإجراء")); toast(ret ? "أُعيد الكشف للموظف" : "سُجّل رفض الاعتماد"); await dhLoadDash(true); if (S.view === "depthead") render(); }

/* ---------- الربط بالواجهة ---------- */
pageOn("depthead", { draw:() => vDeptHead() });
pageOn("deptperm", { draw:() => vDeptPerm(), after:() => { if (DH.tab === "log" && DH.sp && !DH.log) dhLoadLog().then(() => { if (S.view === "deptperm" && DH.tab === "log") render(); }); } });
/* ARC-02: سجل hooks بدل غلاف على afterRender */
hookOn("afterRender", v => {
  if (!DH.asked && S.me?.role === "admin") { DH.asked = true; dhCap().catch(e => logErr("dh:cap", e)); }
  dhNav(v); }, "add291:nav");
hookOn("palAll", A0 => { const A = A0.filter(x => x.t !== TITLES.depthead && x.t !== TITLES.deptperm); if (dhOn()) A.unshift(
    { g:"الصفحات", t:"لوحة رئيس القسم", s:"ما ينتظر قرارك ومؤشرات القسم", ic:"i-chart", run:() => go("depthead"), txt:"لوحة رئيس القسم مؤشرات اعتماد أعباء" },
    { g:"الصفحات", t:"الموظفون والصلاحيات", s:"صلاحيات موظفي القسم والمنح المؤقت والتفويض", ic:"i-users", run:() => go("deptperm"), txt:"الموظفون الصلاحيات منح مؤقت تفويض إجازة مجموعات سجل" });
  return A; }, "add291:_palAll281");
/* إعادة رسم جزء القائمة فقط عند البحث، فلا يفقد الحقل تركيزه */
document.addEventListener("input", ev => { const t = ev.target;
  if (t.id === "dh-q") { DH.q = t.value; const lp = $("#dh-lp"); if (lp) lp.innerHTML = dhList(); } // xss-allow: dhList تهرّب كل قيمة
  else if (t.id === "dh-lq") { DH.logQ = t.value; clearTimeout(dhLq.h); dhLq.h = setTimeout(dhLq, 180); } });
function dhLq(){ const b = document.querySelector(".dh-body"); if (!b || DH.tab !== "log") return; const at = $("#dh-lq")?.selectionStart; b.innerHTML = dhTabLog(); // xss-allow: dhTabLog تهرّب كل قيمة
  const i = $("#dh-lq"); if (i) { i.focus(); try { i.setSelectionRange(at, at); } catch (_) { /* نوع الحقل لا يدعم التحديد */ } } }
document.addEventListener("change", ev => { const t = ev.target;
  if (t.id === "dh-f") { DH.f = t.value; render(); }
  else if (t.id === "dh-dfrom") dhDelegOpen(t.value).catch(e => logErr("dh:deleg", e)); });
document.addEventListener("click", ev => { const g = ev.target.closest("[data-dhgo]"); if (g) { ev.preventDefault(); const f = DH_GO[g.dataset.dhgo]; return f && f(); }
  const t = ev.target.closest("[data-dh]"); if (!t) return; ev.preventDefault(); const a = t.dataset.dh, D = t.dataset, run = p => p.catch(e => { logErr("dh:" + a, e); toast("تعذّر تنفيذ الطلب الآن"); });
  if (a === "tab") { DH.tab = D.k; if (D.k === "log") DH.log = null; return render(); }
  if (a === "ref") return run(dhRefresh());
  if (a === "dref") return run(dhLoadDash(true).then(() => { if (S.view === "depthead") render(); }));
  if (a === "cmp") { DH.cmpOn = !DH.cmpOn; DH.cmp = DH.cmpOn && DH.sel ? [DH.sel] : []; return render(); }
  if (a === "sel") { if (DH.cmpOn) { const i = DH.cmp.indexOf(D.id); if (i >= 0) DH.cmp.splice(i, 1); else if (DH.cmp.length < 3) DH.cmp.push(D.id); else toast("المقارنة لثلاثة موظفين على الأكثر"); }
    else { if (DH.sel !== D.id) DH.pend = {}; DH.sel = D.id; }
    render(); if (innerWidth <= 760) $("#dh-dp")?.scrollIntoView({ behavior:"smooth", block:"start" }); return; }
  if (a === "tog") { const s = dhStaff(DH.sel); if (!s) return; const cur = !!dhEff(s.perms)[D.k]?.perm, now = DH.pend[D.k] === undefined ? !cur : !DH.pend[D.k];
    if (now === cur) delete DH.pend[D.k]; else DH.pend[D.k] = now; return render(); }
  if (a === "qset") { const s = dhStaff(DH.sel); if (!s) return; const eff = dhEff(s.perms);
    for (const k of (DH.sp.keys || []).filter(x => x.area === D.area && x.op && x.can)) {
      const on = D.mode === "all" ? true : D.mode === "none" ? false : k.op === D.mode, cur = !!eff[k.key]?.perm;
      if (on === cur) delete DH.pend[k.key]; else DH.pend[k.key] = on; }
    return render(); }
  if (a === "limit") return run(dhLimit(D.area, D.k));
  if (a === "undo") { DH.pend = {}; return render(); }
  if (a === "save") return run(dhSave());
  if (a === "temp") return run(dhTemp(D.k));
  if (a === "tend") return run(dhTempEnd(D.id, D.k));
  if (a === "tplapply") return run(dhTplApply());
  if (a === "tplnew") return dhTplForm(null);
  if (a === "tpledit") return dhTplForm(D.id);
  if (a === "tplsave") return run(dhTplSave());
  if (a === "tplarch") return run(dhTplArch(D.id));
  if (a === "dlnew") return run(dhDelegOpen(DH.sel && dhStaff(DH.sel)?.manageable ? DH.sel : ""));
  if (a === "dlsave") return run(dhDelegSave());
  if (a === "dlcancel") return run(dhDelegCancel(D.id));
  if (a === "rwret") return run(dhRwReturn(D.k, D.m)); });
