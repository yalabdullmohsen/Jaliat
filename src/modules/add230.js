/* ================= v230: الرئيسية «مساحة عمل ذكية» حسب الدور + القائمة الرئيسية في ست مجموعات =================
   أعلى الرئيسية «ماذا عليّ اليوم»: مهامي المتأخرة والقريبة، المعاملات التي تحتاج تدخلي، المواعيد خلال 7 أيام، ولكل بند خطوته التالية وزر يفتحه.
   ثم «إحاطة اليوم» نفسها من add217 (تُنقل كما هي ولا تُكرر)، ثم الاختصارات المثبتة والأكثر استخدامًا، وللمدير ملخص حالة القسم، ثم بقية الرئيسية كما كانت.
   المصدر: البيانات المحمّلة أصلًا (S.tasks وS.reqs وS.E وS.docs وS.permits وS.bks وRD.list) بلا أي طلب شبكة جديد.
   القائمة: الأزرار نفسها تُنقل إلى ست مجموعات (لا حذف ولا تغيير روابط)، المجموعة الحالية مُبرزة، وعلى الجوال تُطوى المجموعات عدا الحالية. */
const WS = { edit:false, brief:"" };
const WS_DAYS = 7, WS_MAX = 5;
const wsLS = { get(k, d){ try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } } };
const wsPinKey = () => "jl-pins230:" + (S.me?.id || "");
const wsIn = (d, n) => !!d && d >= TODAY && diffDays(TODAY, d) <= n;
const wsWhen = d => { const n = diffDays(TODAY, d); return n < 0 ? `متأخرة ${arCount(-n, "يوم")}` : n === 0 ? "اليوم" : n === 1 ? "غدًا" : `بعد ${arCount(n, "يوم", { acc:1 })} · ${fmt(d)}`; };

/* ---- البنود: { k: درجة اللون, t: العنوان, s: التفاصيل, nx: الخطوة التالية, open: رمز openLink أو rd: مفتاح الرادار, l: نص الزر } ---- */
function wsTasks(){ const me = S.me?.id; if (!me || typeof TK_OPEN === "undefined") return [];
  const open = (S.tasks || []).filter(t => t.assignee === me && TK_OPEN.includes(t.status) && t.waiting !== "mgr");
  const late = open.filter(t => t.due && t.due < TODAY).sort((a, b) => a.due.localeCompare(b.due));
  const soon = open.filter(t => wsIn(t.due, WS_DAYS)).sort((a, b) => a.due.localeCompare(b.due));
  const fresh = open.filter(t => !t.seen_at && !late.includes(t) && !soon.includes(t));
  return [...late.map(t => ({ k:"bad", t:t.title, s:`م-${t.no ?? t.id} · ${wsWhen(t.due)}`, nx:"أنجزها أو اطلب تمديد الموعد", open:`task:${t.id}`, l:"فتح المهمة" })),
    ...soon.map(t => ({ k:t.due === TODAY ? "warn" : "gold", t:t.title, s:`م-${t.no ?? t.id} · ${wsWhen(t.due)}`, nx:t.due === TODAY ? "ابدأ بها اليوم" : "خطّط لها قبل موعدها", open:`task:${t.id}`, l:"فتح المهمة" })),
    ...fresh.map(t => ({ k:"gold", t:t.title, s:`م-${t.no ?? t.id} · جديدة${t.assigner ? " من " + pname(t.assigner) : ""}`, nx:"اطّلع عليها وحدد موعدًا", open:`task:${t.id}`, l:"فتح المهمة" }))]; }
function wsActions(){ return hookPipe("wsActions", wsActions0); }
function wsActions0(){ const L = [];
  if (tkMgr()) (S.tasks || []).filter(t => t.waiting === "mgr" && t.status !== "منجزة").forEach(t => L.push({ k:"warn", t:t.title, s:`م-${t.no ?? t.id} · ${pname(t.assignee)} ينتظر ردك`, nx:"ردّ على الموظف ليكمل المهمة", open:`task:${t.id}`, l:"الرد" }));
  if (S.canWrite) { const R = (S.reqs || []).filter(r => !["معتمد", "مرفوض"].includes(r.status));
    R.filter(r => S.admin && r.status === "بانتظار الموافقة").forEach(r => L.push({ k:"warn", t:r.data?.org || r.data?.subj || "طلب منسق", s:[r.data?.comm, "بانتظار الموافقة"].filter(Boolean).join(" · "), nx:"اعتمد الطلب أو ارفضه", open:`req:${r.id}`, l:"فتح الطلب" }));
    R.filter(r => !r.data?.ack && !(S.admin && r.status === "بانتظار الموافقة")).forEach(r => L.push({ k:"gold", t:r.data?.org || r.data?.subj || "طلب منسق", s:[r.data?.comm, r.status].filter(Boolean).join(" · "), nx:r.data?.kind === "استفسار" ? "اكتب الرد وأغلق الاستفسار" : "أكّد استلام الطلب للمنسق برقمه", open:`req:${r.id}`, l:r.data?.kind === "استفسار" ? "الرد" : "فتح الطلب" }));
    const wq = typeof wqPendList === "function" ? wqPendList() : [];
    if (wq.length) L.push({ k:"warn", t:`${arCount(wq.length, "رد")} من وثيقة ${arAgree(wq.length, "ينتظر", "ينتظران", "تنتظر")} إبلاغ المنسق`, s:"موافقة أو اعتذار وصل من وثيقة", nx:"أبلغ المنسق بالرد", open:"watheqa", l:"وثيقة" });
    const pairs = typeof cfPairs === "function" ? cfPairs() : [];
    if (pairs.length) L.push({ k:"bad", t:`${pairs.length} تعارض في الأنشطة الجارية`, s:"المسجد نفسه في الوقت نفسه", nx:"افتح النشاط وطبّق الحل المقترح", open:`act:${pairs[0].a.id}`, l:"عرض الحل" }); }
  return L; }
function wsDates(){ return hookPipe("wsDates", wsDates0); }
function wsDates0(){ const L = [], E = S.E || [], until = TODAY;
  E.filter(e => e.live && e.start && e.start > until && wsIn(e.start, WS_DAYS)).sort((a, b) => a.start.localeCompare(b.start))
    .forEach(e => L.push({ d:e.start, k:"gold", t:`يبدأ ${e.type || "نشاط"}${e.comm ? " · " + e.comm : ""}`, s:`${wsWhen(e.start)}${e.mosName ? " · " + e.mosName : ""}`, nx:"تأكّد من التصريح والمحاضر", open:`act:${e.id}`, l:"فتح النشاط" }));
  const byAct = new Map(); (S.permits || []).filter(p => !p.revoked && p.act_id && p.until).forEach(p => { const o = byAct.get(p.act_id); if (!o || p.until > o.until) byAct.set(p.act_id, p); });
  byAct.forEach(p => { const e = S.byId?.get(p.act_id); if (!e || !e.live || !wsIn(p.until, WS_DAYS) || (e.end && e.end <= p.until)) return;
    L.push({ d:p.until, k:diffDays(TODAY, p.until) <= 3 ? "bad" : "warn", t:`ينتهي التصريح ${p.no || ""}`.trim(), s:`${wsWhen(p.until)}${e.mosName ? " · " + e.mosName : ""}`, nx:"جدّد الموافقة أو أصدر تصريحًا جديدًا", open:`act:${e.id}`, l:"فتح النشاط" }); });
  (S.docs || []).filter(d => d.no && wsIn(d.end, WS_DAYS) && E.some(e => e.doc === d.no && e.live && !lcOn(e)))
    .forEach(d => L.push({ d:d.end, k:"warn", t:`تنتهي الموافقة ${d.no}`, s:wsWhen(d.end), nx:"اطلب التجديد قبل الانتهاء", open:`doc:${d.no}`, l:"فتح الموافقة" }));
  const off = typeof BK_OFF !== "undefined" ? BK_OFF : ["ملغى"];
  (S.bks || []).filter(b => !off.includes(b.status) && wsIn(b.day, WS_DAYS)).forEach(b => { const h = typeof hallBy !== "undefined" ? hallBy[b.hall] : null;
    L.push({ d:b.day, k:b.status === "مبدئي" ? "warn" : "", t:`حجز ${h?.name || "قاعة"}${b.data?.title ? ": " + b.data.title : ""}`, s:`${wsWhen(b.day)}${b.t_from ? " · " + (typeof t12 === "function" ? t12(b.t_from) : b.t_from) : ""}`, nx:b.status === "مبدئي" ? "أكّد الحجز أو ألغه" : "جهّز القاعة وأبلغ المنسق", open:`bk:${b.id}`, l:"فتح الحجز" }); });
  return L.sort((a, b) => a.d.localeCompare(b.d)); }

const wsItem = x => `<li class="ws-i ${x.k || ""}"><span class="ws-dot" aria-hidden="true"></span><span class="ws-tx"><b>${esc(x.t)}</b><span class="ws-s">${esc(x.s || "")}</span>${x.nx ? `<span class="ws-nx">${ei("chev")}${esc(x.nx)}</span>` : ""}</span><button type="button" class="btn ws-go" data-wsopen="${esc(x.open)}">${esc(x.l || "فتح")}</button></li>`;
function wsCol(title, ic, L, empty, more){ const n = L.length;
  const h = `<section class="ws-col" aria-label="${esc(title)}"><h4>${ei(ic)}<span>${esc(title)}</span><b class="num">${n}</b></h4>
    ${n ? `<ul class="ws-l">${L.slice(0, WS_MAX).map(wsItem).join("")}</ul>${n > WS_MAX ? `<button type="button" class="lnk ws-more" data-wsopen="${more}">+ ${n - WS_MAX} أخرى</button>` : ""}` : `<div class="ws-e">${ei("check")}${esc(empty)}</div>`}</section>`; let i = 0;
  return h.replace(/<li class="ws-i([^"]*)">([\s\S]*?)<\/li>/g, (m, cl, inner) => { const x = (L || [])[i++]; if (!x || !x._ak) return m;
    return `<li class="ws-i${cl}" data-ak="${esc(x._ak)}">${inner.replace(/(<b>[\s\S]*?<\/b>)/, `$1${akTags(x._ak, "home")}`)}</li>`; }); }
function wsToday(){ if (!S.me) return "";
  const T = wsTasks(), A = wsActions(), D = wsDates(), urgent = T.filter(x => x.k === "bad").length + A.filter(x => x.k === "bad").length;
  const first = (S.me.name || S.me.username || "").trim().split(" ")[0];
  const sum = T.length + A.length + D.length ? `${arCount(T.length, "مهمة")} · ${arCount(A.length, "معاملة")} · ${arCount(D.length, "موعد")} خلال ${arCount(WS_DAYS, "يوم", { acc:1 })}` : "لا شيء ينتظرك الآن";
  return `<section class="panel ws-today" aria-label="ماذا عليّ اليوم"><div class="ws-h"><div><h2>ماذا عليّ اليوم${first ? `، ${esc(first)}` : ""}</h2><span class="ws-sum">${esc(sum)}${urgent ? ` · <b class="ws-urg">${urgent} عاجل</b>` : ""}</span></div>
    <button type="button" class="btn btn-ghost ws-all" data-wsopen="tasks">كل المهام</button></div>
    <div class="ws-g">${wsCol("مهامي", "list", T, "لا مهام متأخرة أو قريبة", "tasks")}${wsCol("تحتاج تدخلي", "hand", A, "لا معاملات معلّقة عليك", S.canWrite ? "inbox" : "tasks")}${wsCol("مواعيد قريبة", "cal", D, "لا مواعيد خلال الأسبوع", "cal")}</div></section>`; }

/* ---- الاختصارات: المثبتة (لكل مستخدم في هذا الجهاز) والأكثر استخدامًا (عدّاد التنقل navf من v48) ---- */
const WS_SKIP = new Set(["home", "radar"]);
function wsNavBtn(k){ return document.querySelector(`#nav button[data-nav="${k}"]`); }
/* صفحة متاحة لهذا المستخدم: لها زر في القائمة غير مخفي بالصلاحية (الأزرار المدمجة في تبويبات المجموعات تبقى متاحة) */
function wsOk(k){ const b = wsNavBtn(k); return !!b && !b.hidden && !b.closest("[hidden]") && !!TITLES[k]; }
/* اسم الصفحة كما في القائمة (الاسم الأصلي قبل دمج تبويبات المجموعة في v98)، وإلا عنوانها */
const wsLabel = k => { const b = wsNavBtn(k); return String(b?.dataset.vgOld || b?.querySelector("span")?.textContent || TITLES[k] || k).trim(); };
const wsIcon = k => wsNavBtn(k)?.querySelector("svg use")?.getAttribute("href") || "#i-list";
function wsPins(){ const p = wsLS.get(wsPinKey(), null); return Array.isArray(p) ? p.filter(k => typeof k === "string" && wsOk(k)) : []; }
function wsTop(pins){ const f = wsLS.get("navf", {}) || {}; return Object.entries(f).filter(([k, n]) => +n >= 2 && !WS_SKIP.has(k) && !pins.includes(k) && wsOk(k)).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]); }
const wsChip = (k, pinned) => `<span class="ws-sc${pinned ? " pin" : ""}"><button type="button" class="ws-scb" data-wsopen="${esc(k)}"><svg aria-hidden="true"><use href="${esc(wsIcon(k))}"/></svg><span>${esc(wsLabel(k))}</span></button><button type="button" class="ws-pn" data-wspin="${esc(k)}" aria-pressed="${pinned}" title="${pinned ? "إلغاء التثبيت" : "تثبيت"}" aria-label="${pinned ? "إلغاء تثبيت" : "تثبيت"} ${esc(wsLabel(k))}">${ei("star")}</button></span>`;
function wsShortcuts(){ if (!S.me) return "";
  const pins = wsPins(), top = wsTop(pins);
  const all = WS.edit ? [...new Set([...document.querySelectorAll("#nav button[data-nav]")].map(b => b.dataset.nav))].filter(k => !WS_SKIP.has(k) && wsOk(k)) : [];
  return `<section class="panel ws-sc-p" aria-label="اختصاراتي"><div class="ws-h"><div><h3>اختصاراتي</h3><span class="ws-sum">ثبّت الصفحات التي تفتحها كثيرًا لتصلها بضغطة</span></div>
    <button type="button" class="btn btn-ghost" data-wsedit aria-pressed="${WS.edit}">${WS.edit ? "تم" : "تخصيص"}</button></div>
    ${!pins.length && !top.length && !WS.edit ? "" : `<div class="ws-scg"><div class="ws-row"><span class="ws-rl">المثبتة</span><div class="ws-chips">${pins.map(k => wsChip(k, true)).join("") || `<span class="ws-hint">اضغط «تخصيص» لتثبيت صفحاتك المفضلة</span>`}</div></div>
    ${top.length ? `<div class="ws-row"><span class="ws-rl">الأكثر استخدامًا</span><div class="ws-chips">${top.map(k => wsChip(k, false)).join("")}</div></div>` : ""}
    ${WS.edit ? `<div class="ws-row ws-pick"><span class="ws-rl">كل الصفحات</span><div class="ws-chips">${all.map(k => wsChip(k, pins.includes(k))).join("")}</div></div>` : ""}</div>`}</section>`; } /* v345: بلا صفوف فارغة حين لا اختصارات */
function wsTogglePin(k){ if (!wsOk(k)) return; const p = wsPins(); const i = p.indexOf(k); if (i >= 0) p.splice(i, 1); else p.push(k); wsLS.set(wsPinKey(), p.slice(0, 16)); render(); }

/* ---- للمدير: ملخص حالة القسم من البيانات المحمّلة ---- */
function wsDept(){ return hookPipe("wsDept", wsDept0); }
function wsDept0(){ if (!S.admin && !isObserver()) return "";
  const E = S.E || [], run = E.filter(typeof RUN === "function" ? RUN : e => e.live).length;
  const open = (S.tasks || []).filter(t => typeof TK_OPEN !== "undefined" && TK_OPEN.includes(t.status)), late = open.filter(t => t.due && t.due < TODAY);
  const reqs = (S.reqs || []).filter(r => !["معتمد", "مرفوض"].includes(r.status)).length;
  const docs = (S.docs || []).filter(d => d.no && wsIn(d.end, WARN_DAYS) && E.some(e => e.doc === d.no && e.live && !lcOn(e))).length;
  const crit = (typeof RD !== "undefined" && RD.loaded ? RD.list.filter(r => r.prio === "حرج").length : null);
  const by = {}; late.forEach(t => { by[t.assignee] = (by[t.assignee] || 0) + 1; });
  const who = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const kp = (n, l, go, k) => `<button type="button" class="ws-k ${k || ""}" data-wsopen="${go}"><b class="num">${n}</b><span>${l}</span></button>`;
  return `<section class="panel ws-dept" aria-label="حالة القسم"><div class="ws-h"><div><h3>حالة القسم</h3><span class="ws-sum">صورة سريعة لما يجري في القسم الآن</span></div></div>
    <div class="ws-kg">${kp(run, "نشاط جارٍ", "acts")}${kp(open.length, "مهمة مفتوحة", "tasks")}${kp(late.length, "مهمة متأخرة", "tasks", late.length ? "bad" : "")}${kp(reqs, "طلب منسق مفتوح", "inbox", reqs ? "warn" : "")}${kp(docs, "موافقة تنتهي خلال 14 يومًا", "docs", docs ? "warn" : "")}${crit == null ? "" : kp(crit, "حالة حرجة في الرادار", "radar", crit ? "bad" : "")}</div>
    ${who.length ? `<div class="ws-who"><span class="ws-rl">أكثر التأخير لدى</span>${who.map(([u, n]) => `<span class="chip">${esc(pname(u))} <b class="num">${n}</b></span>`).join("")}</div>` : ""}</section>`; }

/* ---- ترتيب الرئيسية: ماذا عليّ اليوم ← إحاطة اليوم ← الاختصارات ← حالة القسم ← بقية الرئيسية كما هي ---- */
function rdBrief230(h){ WS.brief = h; return h; }
hookOn("vHome:pre", () => { WS.brief = ""; }, "add230:vHome");
hookOn("vHome", h => {
  let brief = "", rest = h; const i = WS.brief ? h.indexOf(WS.brief) : -1;
  if (i >= 0) { brief = WS.brief; rest = h.slice(0, i) + h.slice(i + WS.brief.length); }
  let top = ""; try { top = wsToday(); } catch (e) { top = ""; }
  let mid = ""; try { mid = wsShortcuts() + wsDept(); } catch (e) { mid = ""; }
  return `<div class="ws-top">${top}${brief}${mid}</div>` + rest; }, "add230:vHome");
document.addEventListener("click", ev => { const t = ev.target.closest("[data-wsopen],[data-wspin],[data-wsedit]"); if (!t) return; ev.preventDefault();
  if (t.dataset.wspin !== undefined) return wsTogglePin(t.dataset.wspin);
  if (t.dataset.wsedit !== undefined) { WS.edit = !WS.edit; return render(); }
  const v = t.dataset.wsopen; if (!v) return;
  /* معرّف المهمة رقمي في الجدول، ورمز الرابط نص: نمرّر المعرّف بنوعه الأصلي */
  if (v.startsWith("task:")) { const id = v.slice(5), t = (S.tasks || []).find(x => String(x.id) === id); if (S.view !== "tasks") go("tasks"); return taskForm(t ? t.id : id); }
  if (v.includes(":")) return openLink(v);
  go(v); });

/* ================= القائمة الرئيسية: ست مجموعات واضحة ================= */
const NAV230 = [
  ["work", "العمل اليومي", ["home", "circ", "aihub", "tasks", "fix", "notes", "mine", "datacenter", "copilot", "guide", "changes"]],
  ["acts", "الأنشطة والتصاريح", ["acts", "permits", "docs", "cal", "weekly", "lmap", "avail", "halls", "comms", "coords", "mosques"]],
  ["msgs", "المراسلات والمعاملات", ["inbox", "watheqa", "portal", "whatsapp", "renew", "questions"]],
  ["khat", "الخطباء والمكافآت", ["khatibs", "fsched", "swaps", "khdb", "rewards", "sermrec", "coordeval"]],
  ["reps", "التقارير", ["stats", "report", "odsave"]],
  ["adm", "الإدارة", ["dept", "freq", "staffday", "users", "backups", "audit"]]];
const NAV230_OF = Object.fromEntries(NAV230.flatMap(([g, , ks]) => ks.map(k => [k, g])));
const navMobile = () => matchMedia("(max-width:900px)").matches;
function nav230(){ const nav = $("#nav"); if (!nav || document.body.classList.contains("dp-only")) return;
  /* مجموعة الإدارة الأصلية تبقى حاوية «الإدارة» لتحتفظ بإخفاء admin-only وفتح النسخ الاحتياطي للمحرر (v58) */
  let G = nav._g230;
  if (!G) { const oldAdm = nav.querySelector('.ng button[data-nav="users"]')?.closest(".ng") || nav.querySelector(".ng.admin-only");
    G = {}; for (const [g, title] of NAV230) {
      let el = g === "adm" && oldAdm ? oldAdm : document.createElement("div");
      if (el !== oldAdm) el.className = "ng";
      el.classList.add("ng230"); el.dataset.g = "n230-" + g;
      el.innerHTML = el === oldAdm ? el.innerHTML : `<div class="ng-b"></div>`;
      let sep = el.querySelector(":scope > .sep"); if (!sep) { sep = document.createElement("button"); el.prepend(sep); }
      sep.type = "button"; sep.className = "sep sep230"; sep.removeAttribute("data-ng"); sep.dataset.ng230 = g;
      sep.innerHTML = `<span>${esc(title)}</span><i class="ng-n" hidden></i><svg class="ng-ch" aria-hidden="true"><use href="#i-chev"/></svg>`;
      if (!el.querySelector(":scope > .ng-b")) el.appendChild(Object.assign(document.createElement("div"), { className:"ng-b" }));
      G[g] = el; }
    nav._g230 = G; }
  const anchor = nav.querySelector(":scope > .nav-q");
  let prev = anchor; for (const [g] of NAV230) { const el = G[g]; if (prev) prev.after(el); else nav.prepend(el); prev = el; }
  /* كل زر تنقل في القائمة (عدا «الأكثر استخدامًا» القديمة) يُنقل لمجموعته بترتيبها؛ غير المعروف يذهب إلى «العمل اليومي» */
  const btns = [...nav.querySelectorAll("button[data-nav], button[data-ext]")].filter(b => !(b.closest(".ng339-b") && NAV339_TOP.includes(b.dataset.nav)));   /* ما في «الأكثر استخدامًا» يبقى مكانه: كان يُنقل ويُعاد مع كل رسم */
  const order = k => { const g = NAV230.find(x => x[0] === NAV230_OF[k]); return g ? g[2].indexOf(k) : 99; };
  const buckets = Object.fromEntries(NAV230.map(([g]) => [g, []]));
  for (const b of btns) { const k = b.dataset.nav || "wq-ext"; let g = NAV230_OF[k] || (k === "wq-ext" ? "msgs" : "work");
    /* لغير المدير: لا يدخل «الإدارة» إلا ما كان فيها أصلًا، لأن v58 يُبقي «النسخ الاحتياطي» وحده ظاهرًا في مجموعته */
    if (g === "adm" && !S.admin && b.closest(".ng") !== G.adm) g = "reps";
    if (g !== "adm" && !S.admin && b.closest(".ng") === G.adm) g = "adm";
    buckets[g].push(b); }
  for (const [g] of NAV230) { const box = G[g].querySelector(":scope > .ng-b"); buckets[g].sort((a, b) => order(a.dataset.nav) - order(b.dataset.nav));
    buckets[g].forEach(b => { if (b.parentElement !== box || box.lastElementChild !== b) box.appendChild(b); }); }
  /* المجموعات القديمة الفارغة والعناوين المنفصلة تُخفى (لا تُحذف عناصر القائمة) */
  nav.querySelectorAll(":scope > .ng:not(.ng230)").forEach(o => { if (!o.querySelector("button[data-nav],button[data-ext]")) o.classList.add("n230-off"); });
  nav.querySelectorAll(":scope > .sep").forEach(s => s.classList.add("n230-off"));
  nav230State(); }
/* الأصناف التي يخفي بها التنسيق زرًا في القائمة. قراءتها أسرع من getComputedStyle الذي يعيد حساب تنسيق الصفحة كلها مع كل رسم */
const navShown = b => !b.hidden && !b.matches('.vg-off,.nv339-off,.q-hide,[data-nav="decisions"],[data-nav="recs"],[data-nav="visits"]');
function nav230State(){ const nav = $("#nav"), G = nav?._g230; if (!G) return;
  const st = wsLS.get("nav230", {}) || {}, mob = navMobile();
  for (const [g] of NAV230) { const el = G[g], vis = [...el.querySelectorAll(".ng-b button")].filter(navShown);
    el.classList.toggle("n230-off", !vis.length);
    const cur = vis.some(b => b.getAttribute("aria-current") === "page");
    el.classList.toggle("cur230", cur);
    const cl = mob && !cur && (st[g] === undefined ? g !== "work" : !!st[g]);
    el.classList.toggle("c230", cl); const sep = el.querySelector(":scope > .sep230"); sep?.setAttribute("aria-expanded", String(!cl));
    const n = [...el.querySelectorAll(".ng-b .nb")].reduce((a, b) => a + (parseInt(b.textContent) || 0), 0), d = sep?.querySelector(".ng-n");
    if (d) { d.textContent = n || ""; d.hidden = !n || !cl; } } }
document.addEventListener("click", ev => { const b = ev.target.closest("#nav [data-ng230]"); if (!b) return; ev.stopPropagation(); ev.preventDefault();
  if (!navMobile()) return; const g = b.dataset.ng230, el = b.closest(".ng230"); const st = wsLS.get("nav230", {}) || {};
  st[g] = !el.classList.contains("c230"); wsLS.set("nav230", st); nav230State(); }, true);
/* ARC-02: سجل hooks بدل الغلاف (_afterRender230) */
hookOn("afterRender:chain", function(v){ try { nav230(); } catch (e) { console.warn("nav230", e); } }, "add230:ar1");
const _ngApply230 = ngApply;
ngApply = function(){ _ngApply230.apply(this, arguments); try { nav230State(); } catch (e) { logErr("add230:171", e); } };
matchMedia("(max-width:900px)").addEventListener?.("change", () => { try { nav230State(); } catch (e) { logErr("add230:172", e); } });
