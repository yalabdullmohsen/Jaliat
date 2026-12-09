/* ================= v220: الرادار الإداري والإحاطة الصباحية (قواعد ثابتة، لا ذكاء اصطناعي) =================
   المصدر الوحيد: دالة الخادم radar_items() بصلاحيات المستدعي، فكل حالة تمر بسياسات RLS والأقسام نفسها.
   كل حالة: النوع، الوصف، السبب، الدليل، الأولوية (حرج/عالٍ/متوسط)، الأثر، المسؤول، الإجراء، والصفحة والسجل.
   «إحاطة اليوم» أعلى الرئيسية: أهم 5، الجديد منذ آخر دخول (localStorage فقط)، المواعيد القريبة، وقرارات المدير.
   صفحة «الرادار» كاملة بفلترة الأولوية والنوع؛ مدخلها من البطاقة ومن لوحة الأوامر. إضافة قاعدة: فرع في الدالة + اسم في RD_K. */
const RD = { list:[], loaded:false, busy:false, err:"", at:0, since:null, sinceSet:false, fp:"", fk:"" };
const RD_P = { "حرج":[3, "bad"], "عالٍ":[2, "warn"], "متوسط":[1, "gold"] };
const RD_K = { permit_expiring:"تصاريح تنتهي قريبًا", approval_no_permit:"موافقات بلا تصريح", coord_request:"طلبات المنسقين", task_overdue:"مهام متأخرة",
  booking_stale:"حجوزات بلا بت", sermon_correction:"إلغاء سجلات الخطب", friday_no_khatib:"خطباء الجمعة", finance_gap:"فجوات المكافآت", missing_data:"بيانات ناقصة" };
/* فتح موضع المعالجة: رمز السجل لـ openLink حيث يوجد نموذج للسجل، وإلا الصفحة نفسها */
const RD_OPEN = { permit_expiring:"act", task_overdue:"task", booking_stale:"bk" };
const rdKey = r => `${r.kind}:${r.ref || ""}`;
const rdRank = r => (RD_P[r.prio] || [0])[0];
const rdSort = L => [...L].sort((a, b) => rdRank(b) - rdRank(a) || String(a.due || "9").localeCompare(String(b.due || "9")) || String(a.at || "").localeCompare(String(b.at || "")));
const rdLastKey = () => "jl-last-seen:" + (S.me?.id || "");
function rdSince(){ if (RD.sinceSet || !S.me?.id) return RD.since;
  RD.sinceSet = true; try { RD.since = localStorage.getItem(rdLastKey()) || null; localStorage.setItem(rdLastKey(), new Date().toISOString()); } catch (e) { RD.since = null; }
  return RD.since; }
async function rdLoad(){ if (RD.busy) return; RD.busy = true;
  const { data, error } = await rpcList("radar_items", null, ["kind", "ref"]); RD.busy = false; RD.loaded = true; RD.at = Date.now();
  RD.err = error ? rpcErr(error, "تعذّر تحميل الرادار الآن، وبقية الصفحات تعمل كالمعتاد") : ""; if (!error) RD.list = rdSort(data || []); }
function rdEnsure(){ if (RD.busy || (RD.loaded && Date.now() - RD.at < 3e5)) return;
  rdLoad().then(() => { if ((S.view === "home" || S.view === "radar") && $("#drawer").hidden) render(); }); }
function rdOpen(r){ if (!r) return; const tok = RD_OPEN[r.kind] || (r.kind === "coord_request" && r.view === "inbox" ? "req" : "");
  if (r.view && S.view !== r.view) go(r.view);
  if (tok && r.ref) return openLink(`${tok}:${r.ref}`);
  if (r.kind === "sermon_correction" && typeof scOpen === "function") return scOpen(); }
const rdOwner = r => r.owner && typeof whoName === "function" ? whoName(r.owner) || "" : "";
const rdDue = d => d ? `${diffDays(TODAY, d) === 0 ? "اليوم" : diffDays(TODAY, d) === 1 ? "غدًا" : fmt(d)}` : "";
const rdChip = r => `<span class="chip ${(RD_P[r.prio] || [0, ""])[1]} rd-p">${esc(r.prio)}</span>`;
/* التواريخ في نصوص الخادم (YYYY-MM-DD) تُعرض بصيغة النظام */
const rdTx = v => esc(String(v ?? "")).replace(/\b(\d{4}-\d{2}-\d{2})\b/g, m => fmt(m)).replace(/\b(\d{4})-(\d{2})\b/g, (m, y, mo) => `${+mo}/${y}`);
/* سطر في «الأهم الآن»: الأولوية والوصف والسبب؛ والسطر المضغوط في الأعمدة الجانبية بنقطة لون فقط. الضغط ينقل لموضع المعالجة */
const rdLine = r => `<button type="button" class="rd-li" data-rdgo="${esc(rdKey(r))}">${rdChip(r)}<span class="rd-tx"><b>${esc(r.title)}</b><span>${rdTx(r.reason)}</span></span><span class="rd-ar" aria-hidden="true">‹</span></button>`;
const rdMini = (r, meta) => `<button type="button" class="rd-li sm" data-rdgo="${esc(rdKey(r))}"><i class="rd-dot ${(RD_P[r.prio] || [0, ""])[1]}" title="${esc(r.prio)}"></i><b>${esc(r.title)}</b>${meta ? `<span class="rd-meta">${rdTx(meta)}</span>` : ""}</button>`;
function rdBrief(){
  rdEnsure(); const since = rdSince();
  if (!RD.loaded) return `<section class="panel rd-brief" aria-label="إحاطة اليوم"><div class="rd-bh"><h3>إحاطة اليوم</h3></div><div class="rd-empty">جارٍ تجهيز الإحاطة…</div></section>`;
  if (RD.err) return `<section class="panel rd-brief" aria-label="إحاطة اليوم"><div class="rd-bh"><h3>إحاطة اليوم</h3></div><div class="rd-empty">${esc(RD.err)}</div></section>`;
  const me = S.me?.id, L = S.admin ? RD.list : [...RD.list].sort((a, b) => (rdRank(b) * 2 + (b.owner === me)) - (rdRank(a) * 2 + (a.owner === me))); /* الموظف: ما يخصه أولًا داخل كل أولوية */
  const top = L.slice(0, 5), fresh = since ? RD.list.filter(r => r.at && r.at > since && new Date(r.at) <= new Date()) : [];
  const soon = RD.list.filter(r => r.due && r.due >= TODAY && diffDays(TODAY, r.due) <= 7).sort((a, b) => a.due.localeCompare(b.due));
  const bks = (S.bks || []).filter(b => !BK_OFF.includes(b.status) && b.day >= TODAY && diffDays(TODAY, b.day) <= 3);
  const mgr = RD.list.filter(r => r.needs_mgr), crit = RD.list.filter(r => r.prio === "حرج").length;
  /* بلا تكرار: ما ظهر في «الأهم الآن» لا يُعاد في الأعمدة الجانبية، ويُذكر عدده فقط */
  const shown = new Set(top.map(rdKey));
  const colR = (h, L, empty, meta) => { const R = L.filter(r => !shown.has(rdKey(r))), dup = L.length - R.length;
    return `<div class="rd-col"><div class="rd-ch"><span>${h}</span>${L.length ? `<b class="num">${L.length}</b>` : ""}</div>${R.slice(0, 3).map(r => rdMini(r, meta ? meta(r) : "")).join("")}${dup ? `<div class="rd-dup">${dup === L.length ? (dup > 1 ? "كلها" : "مذكورة") : "و" + dup} ضمن «الأهم الآن»</div>` : ""}${!L.length && empty ? `<div class="rd-none">${empty}</div>` : ""}</div>`; };
  const bkHTML = bks.slice(0, 2).map(b => `<button type="button" class="rd-li sm" data-rdbk="${esc(b.id)}"><i class="rd-dot t1"></i><b>${esc(b.data?.title || "حجز قاعة")}</b><span class="rd-meta">${esc(rdDue(b.day))} · ${esc(t12(b.t_from))}</span></button>`).join("");
  const soonCol = colR("مواعيد قريبة", soon, bks.length ? "" : "لا مواعيد خلال 7 أيام", r => rdDue(r.due)).replace(/<\/div>$/, bkHTML + "</div>");
  return `<section class="panel rd-brief" aria-label="إحاطة اليوم">
    <div class="rd-bh"><h3>إحاطة اليوم</h3><span class="rd-sum">${RD.list.length ? `${arCount(RD.list.length, "حالة")} تحتاج تدخلًا${crit ? ` · <b class="rd-crit">${crit} حرجة</b>` : ""}` : "لا حالات تحتاج تدخلًا"}</span>
      <button type="button" class="btn btn-ghost rd-all" data-go="radar">الرادار كاملًا</button></div>
    <div class="rd-grid">
      <div class="rd-col rd-main"><div class="rd-ch"><span>الأهم الآن</span></div>${top.map(rdLine).join("") || `<div class="rd-none">كل شيء على ما يرام ✓</div>`}</div>
      <div class="rd-side">
        ${since ? colR("الجديد منذ آخر دخول", fresh, "لا جديد منذ آخر دخول") : `<div class="rd-col"><div class="rd-ch"><span>الجديد منذ آخر دخول</span></div><div class="rd-none">أول دخول من هذا الجهاز، يظهر الجديد من الدخول القادم</div></div>`}
        ${soonCol}
        ${S.admin ? colR("قرارات تحتاجك", mgr, "لا قرارات معلّقة") : mgr.length ? `<div class="rd-col"><div class="rd-ch"><span>بانتظار قرار المدير</span><b class="num">${mgr.length}</b></div></div>` : ""}
      </div></div></section>`; }

TITLES.radar = "الرادار الإداري";
function vRadar(){ rdEnsure();
  if (!RD.loaded) return `<div class="loading">جارٍ تحميل الرادار…</div>`;
  const cnt = p => RD.list.filter(r => !p || r.prio === p).length, kinds = [...new Set(RD.list.map(r => r.kind))];
  const L = RD.list.filter(r => (!RD.fp || r.prio === RD.fp) && (!RD.fk || r.kind === RD.fk));
  const card = r => { const o = rdOwner(r); return `<article class="rd-card ${(RD_P[r.prio] || [0, ""])[1]}">
      <div class="rd-top">${rdChip(r)}<span class="rd-kind">${esc(RD_K[r.kind] || r.kind)}</span>${r.due ? `<span class="rd-due num">${esc(rdDue(r.due))}</span>` : ""}</div>
      <h4>${esc(r.title)}</h4>
      <dl class="rd-dl"><dt>السبب</dt><dd>${rdTx(r.reason)}</dd><dt>الدليل</dt><dd>${rdTx(r.evidence)}</dd><dt>الأثر</dt><dd>${esc(r.impact || "")}</dd>${o ? `<dt>المسؤول</dt><dd>${esc(o)}</dd>` : ""}</dl>
      <div class="rd-act"><span>${esc(r.action || "")}</span><button type="button" class="btn ${S.canWrite ? "btn-primary" : ""}" data-rdgo="${esc(rdKey(r))}">${S.canWrite ? "معالجة" : "عرض"}</button></div></article>`; };
  return `<div class="toolbar rd-bar">
      <div class="seg" style="flex:none">${[["", "الكل"], ["حرج", "حرج"], ["عالٍ", "عالٍ"], ["متوسط", "متوسط"]].map(([p, l]) => `<button type="button" data-rdp="${p}" aria-pressed="${RD.fp === p}">${l} <span class="num">${cnt(p)}</span></button>`).join("")}</div>
      <select class="f" id="rdk" aria-label="نوع الحالة" style="max-width:220px"><option value="">كل الأنواع</option>${kinds.map(k => `<option value="${esc(k)}"${RD.fk === k ? " selected" : ""}>${esc(RD_K[k] || k)} (${RD.list.filter(r => r.kind === k).length})</option>`).join("")}</select>
      <button type="button" class="btn btn-ghost" data-rdref>تحديث</button><span class="count">${L.length}</span></div>
    ${RD.err ? `<div class="check warn">${esc(RD.err)}</div>` : ""}
    <div class="rd-cards">${L.map(card).join("") || `<div class="panel rd-empty">لا حالات ${RD.fp || RD.fk ? "بهذا التصفية" : "تحتاج تدخلًا"} ✓</div>`}</div>
    <p class="rd-note">القواعد ثابتة وقابلة للتفسير: تصاريح تنتهي خلال 14 يومًا، موافقات بلا تصريح بعد 3 أيام، طلبات منسقين بلا بت أكثر من 3 أيام، مهام متأخرة، حجوزات مضى تاريخها دون بت، طلبات إلغاء الخطب، الجمعة القادمة بلا خطيب، فجوات المكافآت، والبيانات الناقصة الجوهرية.</p>`; }

const _render217 = render;
render = function(){ if (S.view !== "radar") return _render217.apply(this, arguments);
  $("#title").textContent = TITLES.radar; const aa = $("#add-act"); if (aa) aa.hidden = true; $("#view").innerHTML = vRadar(); if (typeof afterRender === "function") afterRender("radar"); };
const _vHome217 = vHome;
vHome = function(){ return rdBrief() + _vHome217(); };
const _palAll217 = palAll;
palAll = function(){ const A = _palAll217(); A.unshift({ g:"الصفحات", t:"الرادار الإداري", s:"حالات تحتاج تدخلًا", ic:"i-list", run:() => go("radar"), txt:"رادار الرادار حالات متأخر حرج تدخل احاطة إحاطة" }); return A; };
document.addEventListener("click", ev => { const t = ev.target.closest("[data-rdgo],[data-rdp],[data-rdref],[data-rdbk]"); if (!t) return; ev.preventDefault();
  if (t.dataset.rdgo !== undefined) return rdOpen(RD.list.find(r => rdKey(r) === t.dataset.rdgo));
  if (t.dataset.rdbk !== undefined) return openLink("bk:" + t.dataset.rdbk);
  if (t.dataset.rdp !== undefined) { RD.fp = t.dataset.rdp; return render(); }
  RD.at = 0; rdLoad().then(render); });
document.addEventListener("change", ev => { if (ev.target.id === "rdk") { RD.fk = ev.target.value; render(); } });
