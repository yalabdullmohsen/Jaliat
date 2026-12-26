/* ================= v220: الرادار الإداري والإحاطة الصباحية (قواعد ثابتة، لا ذكاء اصطناعي) =================
   المصدر الوحيد: دالة الخادم radar_items() بصلاحيات المستدعي، فكل حالة تمر بسياسات RLS والأقسام نفسها.
   كل حالة: النوع، الوصف، السبب، الدليل، الأولوية (حرج/عالٍ/متوسط)، الأثر، المسؤول، الإجراء، والصفحة والسجل.
   «إحاطة اليوم» أعلى الرئيسية: أهم 5، الجديد منذ آخر دخول (localStorage فقط)، المواعيد القريبة، وقرارات المدير.
   صفحة «الرادار» كاملة بفلترة الأولوية والنوع؛ مدخلها من البطاقة ومن لوحة الأوامر. إضافة قاعدة: فرع في الدالة + اسم في RD_K. */
const RD = { list:[], loaded:false, busy:false, err:"", at:0, since:null, sinceSet:false, fp:"", fk:"" };
const RD_P = { "حرج":[3, "bad"], "عالٍ":[2, "warn"], "متوسط":[1, "gold"] };
const RD_K = { data_conflict:"تعارض بين السجلات", wqx_review:"كتب وثيقة للمراجعة", permit_expiring:"تصاريح تنتهي قريبًا", approval_no_permit:"موافقات بلا تصريح", coord_request:"طلبات المنسقين", task_overdue:"مهام متأخرة",
  booking_stale:"حجوزات بلا بت", sermon_correction:"إلغاء سجلات الخطب", friday_no_khatib:"خطباء الجمعة", finance_gap:"فجوات المكافآت", missing_data:"بيانات ناقصة" };
/* فتح موضع المعالجة: رمز السجل لـ openLink حيث يوجد نموذج للسجل، وإلا الصفحة نفسها */
const RD_OPEN = { permit_expiring:"act", task_overdue:"task", booking_stale:"bk" };
const rdKey = r => `${r.kind}:${r.ref || ""}`;
const rdRank = r => (RD_P[r.prio] || [0])[0];

const rdLastKey = () => "jl-last-seen:" + (S.me?.id || "");
function rdSince(){ if (RD.sinceSet || !S.me?.id) return RD.since;
  RD.sinceSet = true; try { RD.since = localStorage.getItem(rdLastKey()) || null; localStorage.setItem(rdLastKey(), new Date().toISOString()); } catch (e) { RD.since = null; }
  return RD.since; }
function rdEnsure(){ if (RD.busy || (RD.loaded && Date.now() - RD.at < 3e5)) return;
  rdLoad().then(() => { if ((S.view === "home" || S.view === "radar") && $("#drawer").hidden) render(); }); }
function rdOpen(r){ if (!r) return; const tok = RD_OPEN[r.kind] || (r.kind === "coord_request" && r.view === "inbox" ? "req" : "");
  if (r.kind === "wqx_review" && typeof WQX === "object") { WQX.box = "review"; if (WQX.data) WQX.data = { ...WQX.data, rows:null }; }
  if (r.view && S.view !== r.view) go(r.view);
  if (tok && r.ref) return openLink(`${tok}:${r.ref}`);
  if (r.kind === "sermon_correction" && typeof scOpen === "function") return scOpen(); }
const rdOwner = r => r.owner && typeof whoName === "function" ? whoName(r.owner) || "" : "";
const rdDue = d => d ? `${diffDays(TODAY, d) === 0 ? "اليوم" : diffDays(TODAY, d) === 1 ? "غدًا" : fmt(d)}` : "";
const rdChip = r => `<span class="chip ${(RD_P[r.prio] || [0, ""])[1]} rd-p">${esc(r.prio)}</span>`;
/* التواريخ في نصوص الخادم (YYYY-MM-DD) تُعرض بصيغة النظام */
const rdTx = v => esc(arFix(v)).replace(/\b(\d{4})-(\d{2})\b/g, (m, y, mo) => `${+mo}/${y}`);
/* سطر الإحاطة: الكبير في «الأهم الآن» بالأولوية والسبب والخطوة، والصغير في الأعمدة الجانبية. ما ظهر في «ماذا عليّ اليوم» لا يُعاد ويُعدّ في dup */
function rdBriefLine(r, c, dup, meta){ const ak = akKey(r, "radar", c), k = esc(rdKey(r)); if (WSK.seen.has(ak)) { dup.add(ak); return ""; }
  const pc = r.kind !== "booking_stale", I = pc ? pcRdInfo(r) : null, who = pc ? [I.cur ? "الخطوة: " + I.cur.name : "", I.owner ? "المسؤول: " + I.owner : ""].filter(Boolean).join(" · ") : "";
  if (meta !== undefined) return `<button type="button" class="rd-li sm" ${pc ? `data-pcrd="${k}" title="${esc(who ? who + " · انتقل للمعالجة" : "انتقل للمعالجة")}"` : `data-rdgo="${k}"`} data-ak="${esc(ak)}"><i class="rd-dot ${(RD_P[r.prio] || [0, ""])[1]}" title="${esc(r.prio)}"></i><b>${esc(r.title)}</b>${meta ? `<span class="rd-meta">${rdTx(meta)}</span>` : ""}</button>`;
  return `<button type="button" class="rd-li" ${pc ? `data-pcrd="${k}" aria-label="${esc(r.title + "، انتقل للمعالجة")}"` : `data-rdgo="${k}"`} data-ak="${esc(ak)}">${rdChip(r)}<span class="rd-tx"><b>${esc(r.title)}</b><span>${rdTx(r.reason)}</span>${who ? `<span class="pc-bw">${esc(who)}</span>` : ""}</span>${pc ? `<span class="pc-goi"><span>انتقل للمعالجة</span> ‹</span>` : `<span class="rd-ar" aria-hidden="true">‹</span>`}</button>`; }
function rdBrief(){
  rdEnsure(); const since = rdSince();
  if (!RD.loaded) return `<section class="panel rd-brief" aria-label="إحاطة اليوم"><div class="rd-bh"><h3>إحاطة اليوم</h3></div>${part(aiBriefCard)}<div class="rd-empty">جارٍ تجهيز الإحاطة…</div></section>`;
  if (RD.err) return `<section class="panel rd-brief" aria-label="إحاطة اليوم"><div class="rd-bh"><h3>إحاطة اليوم</h3></div>${part(aiBriefCard)}<div class="rd-empty">${esc(RD.err)}</div></section>`;
  const me = S.me?.id, L = S.admin ? RD.list : [...RD.list].sort((a, b) => (rdRank(b) * 2 + (b.owner === me)) - (rdRank(a) * 2 + (a.owner === me))); /* الموظف: ما يخصه أولًا داخل كل أولوية */
  const top = L.slice(0, 5), fresh = since ? RD.list.filter(r => r.at && r.at > since && new Date(r.at) <= new Date()) : [];
  const mgr = RD.list.filter(r => r.needs_mgr), crit = RD.list.filter(r => r.prio === "حرج").length;
  /* بلا تكرار: ما ظهر في «الأهم الآن» لا يُعاد في الأعمدة الجانبية، ويُذكر عدده فقط */
  const shown = new Set(top.map(rdKey)), c = akCtx(), dup = new Set(), s = RD2.stats, main = top.map(r => rdBriefLine(r, c, dup)).join("");
  const colR = (h, L, empty) => { const R = L.filter(r => !shown.has(rdKey(r))), rep = L.length - R.length;
    return `<div class="rd-col"><div class="rd-ch"><span>${h}</span>${L.length ? `<b class="num">${L.length}</b>` : ""}</div>${R.slice(0, 3).map(r => rdBriefLine(r, c, dup, "")).join("")}${rep ? `<div class="rd-dup">${rep === L.length ? (rep > 1 ? "كلها" : "مذكورة") : "و" + rep} ضمن «الأهم الآن»</div>` : ""}${!L.length && empty ? `<div class="rd-none">${empty}</div>` : ""}</div>`; };
  const side = (since ? colR("الجديد منذ آخر دخول", fresh, "لا جديد منذ آخر دخول") : `<div class="rd-col"><div class="rd-ch"><span>الجديد منذ آخر دخول</span></div><div class="rd-none">أول دخول من هذا الجهاز، يظهر الجديد من الدخول القادم</div></div>`)
    + (S.admin ? colR("قرارات تحتاجك", mgr, "لا قرارات معلّقة") : mgr.length ? `<div class="rd-col"><div class="rd-ch"><span>بانتظار قرار المدير</span><b class="num">${mgr.length}</b></div></div>` : ""), n = dup.size;
  return `<section class="panel rd-brief" aria-label="إحاطة اليوم">
    <div class="rd-bh"><h3>إحاطة اليوم</h3><span class="rd-sum">${RD.list.length ? `${arCount(RD.list.length, "حالة")} تحتاج تدخلًا${crit ? ` · <b class="rd-crit">${crit} حرجة</b>` : ""}` : "لا حالات تحتاج تدخلًا"}</span>
      ${s ? `<span class="rd2-fix" title="حالات زالت فعليًا من مصدرها ولم تعد">عولجت فعليًا: <b class="num">${s.resolved_7}</b> خلال 7 أيام · <b class="num">${s.resolved_30}</b> خلال 30 يومًا</span>` : ""}<button type="button" class="btn btn-ghost rd-all" data-go="radar">الرادار كاملًا</button></div>${part(aiBriefCard)}
    <div class="rd-grid">
      <div class="rd-col rd-main"><div class="rd-ch"><span>الأهم الآن</span></div>${n ? `<div class="ak-dupn">${arCount(n, "بند")} من الرادار ${arAgree(n, "مذكور", "مذكوران", "مذكورة")} أعلاه في «ماذا عليّ اليوم» بوسم «الرادار»</div>` : ""}${main || (top.length ? "" : `<div class="rd-none">كل شيء على ما يرام ✓</div>`)}</div>
      <div class="rd-side">
        ${side}
      </div></div></section>`; }

TITLES.radar = "الرادار الإداري";

pageOn("radar", { draw:() => vRadar() });
hookOn("palAll", A0 => { const A = A0; A.unshift({ g:"الصفحات", t:"الرادار الإداري", s:"حالات تحتاج تدخلًا", ic:"i-list", run:() => go("radar"), txt:"رادار الرادار حالات متأخر حرج تدخل احاطة إحاطة" }); return A; }, "add217:_palAll217");
document.addEventListener("click", ev => { const t = ev.target.closest("[data-rdgo],[data-rdp],[data-rdref]"); if (!t) return; ev.preventDefault();
  if (t.dataset.rdgo !== undefined) return rdOpen(RD.list.find(r => rdKey(r) === t.dataset.rdgo));
  if (t.dataset.rdp !== undefined) { RD.fp = t.dataset.rdp; return render(); }
  RD.at = 0; rdLoad().then(render); });
document.addEventListener("change", ev => { if (ev.target.id === "rdk") { RD.fk = ev.target.value; render(); } });
