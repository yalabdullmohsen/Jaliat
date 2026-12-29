/* ================= v222: دورة حياة تنبيهات الرادار ومراجعة الحجوزات =================
   المصدر: radar_sync() بصلاحيات المستدعي (RLS والأقسام)، تزامن radar_items() مع جدول radar_state:
   أول ظهور، آخر ظهور، مفتوح/مؤجل/مغلق، عمر الحالة، التصعيد بعد مهلة النوع، التكرار بعد الإغلاق، والترجيح مع سببه.
   الحجوزات: تنبيه واحد مجمّع لما انتهى موعده دون بت، يتوسع إلى قائمة المراجعة (booking_board)، والإغلاق قرار مراجعة
   مسجّل في booking_reviews بسبب إلزامي وتاريخ إجراء (booking_review_close)، لا يغيّر حالة الحجز الأصلية. */
const RD2 = { gOpen:"", all:[], stats:null, board:null, st:"active", bkOpen:false, form:null, busy:false };
RD_K.booking_urgent = "حجوزات قريبة بلا بت"; RD_K.booking_stale = "حجوزات انتهى موعدها";
RD_OPEN.booking_urgent = "bk"; delete RD_OPEN.booking_stale;
const RD2_CLS = [["urgent", "قريبة تحتاج تدخلًا (3 أيام)", "bad"], ["upcoming", "قادمة تنتظر الموافقة", "warn"], ["stale", "انتهى موعدها دون بت", "gold"],
  ["approved", "معتمدة", "ok"], ["rejected", "مرفوضة", "bad"], ["closed", "ملغاة أو منتهية", ""], ["reviewed", "أُغلقت بقرار مراجعة", "t1"]];
const rd2Age = n => !n ? "ظهرت اليوم" : `مفتوحة ${arAgoDays(n)}`;
const rd2Who = id => id && typeof whoName === "function" ? whoName(id) || "" : "";
const rd2Day = iso => iso ? fmt(String(iso).slice(0, 10)) : "";
/* التحميل: radar_sync (يكتب الحالة للمخوّل فقط)، وإن تعذّر يعود إلى radar_items كما في v220. وعطل الخادم أو مهلته (5xx) ليس سببًا للعودة: الدالة الثانية هي الحساب نفسه فتزيد الزحمة */
async function rdLoad(){ if (RD.busy) return; RD.busy = true;
  let { data, error, status } = await rpcList("radar_sync", null, ["kind", "ref"]);
  if (error && !error.incomplete && !(status >= 500)) ({ data, error } = await rpcList("radar_items", null, ["kind", "ref"]));
  const st = error ? null : await sb.rpc("radar_stats");
  RD.busy = false; RD.loaded = true; RD.at = Date.now();
  RD.err = error ? rpcErr(error, "تعذّر تحميل الرادار الآن، وبقية الصفحات تعمل كالمعتاد") : "";
  if (error) return;
  RD2.all = (data || []).map(r => ({ st:"open", score:0, ...r })).sort((a, b) => (b.score || 0) - (a.score || 0) || rdRank(b) - rdRank(a) || String(a.due || "9").localeCompare(String(b.due || "9")));
  RD2.stats = st && !st.error ? (st.data || [])[0] || null : null;
  RD2.all = RD2.all.filter(r => r.kind !== "permit_expiring" || staffPermit(r.ref, r.due)).map(noRenewTx);
  RD.list = RD2.all.filter(r => r.st === "open"); }
/* v711: التجديد يطلبه المنسق (بند بلا تاريخ يبقى ظاهرًا). تصريح ينتهي بانتهاء موافقته ليس عملًا للموظف، ويبقى ما موافقته أطول منه: يصدر له تصريح جديد */
function staffPermit(act, until){ const e = S.byId?.get(act), end = e && docBy[e.doc]?.end; return !until || !!end && end > addDays(until, 1); }
const noRenewTx = r => /جدّد/.test((r.action || "") + (r.root || "")) ? { ...r, action:"أصدر تصريحًا جديدًا", root:/جدّد/.test(r.root || "") ? "" : r.root } : r;
async function rd2Board(force){ if (RD2.board && !force) return; const { data, error } = await rpcList("booking_board", null, "id"); RD2.board = error ? [] : (data || []); }

/* البطاقة: زر واحد «انتقل للمعالجة»، وفوقه سطر الخطوة والمسؤول (procState، add238)، ووسم المصادر الأخرى */
function rd2Card(r){
  const o = rdOwner(r), f = RD2.form, fk = f && f.key === r.skey ? f.type : "", grp = r.st !== "open";
  const tags = [r.st === "open" ? `<span class="rd2-tag">${rd2Age(r.age_days)}</span>` : "",
    r.escalated ? `<span class="rd2-tag up" title="تجاوزت مهلة نوعها">صُعّدت من ${esc(r.base_prio)}</span>` : "",
    r.returns > 0 ? `<span class="rd2-tag rep">متكررة ×${r.returns}</span>` : "",
    r.st === "snoozed" ? `<span class="rd2-tag snz">مؤجلة حتى ${esc(rd2Day(r.snooze_until))}</span>` : "",
    r.st === "closed" ? `<span class="rd2-tag snz">مغلقة يدويًا</span>` : ""].join("");
  const stLine = grp && r.st_reason ? `<div class="rd2-stl">${r.st === "snoozed" ? "سبب التأجيل" : "سبب الإغلاق"}: ${esc(r.st_reason)}${rd2Who(r.st_by) ? ` · ${esc(rd2Who(r.st_by))}` : ""}${r.st_at ? ` · ${esc(rd2Day(r.st_at))}` : ""}</div>` : "";
  const isBk = r.kind === "booking_stale", ak = alertKey(r, "radar"), I = isBk ? {} : pcRdInfo(r);
  /* المسؤول يظهر باسمه في التفاصيل إن وُجد، فالسطر يضيف دور الخطوة فقط */
  const step = I.cur ? `<div class="pc-rd"><span>الخطوة: <b>${esc(I.cur.name)}</b>${I.cur.late ? ` · <b class="pc-late">${esc(slaLate(I.cur.sla || { kind: I.cur.op ? "" : "رسمية" }, I.cur.lateDays))}</b>` : ""}</span><span>${I.name ? "الدور" : "المسؤول"}: <b>${esc(I.cur.role)}</b></span></div>` : "";
  const btns = [`<button type="button" class="btn ${S.canWrite ? "btn-primary" : ""}" ${isBk ? "data-rd2bk" : `data-pcrd="${esc(rdKey(r))}"`}>${isBk ? (RD2.bkOpen ? "إخفاء المراجعة" : "مراجعة الحجوزات") : "انتقل للمعالجة"}</button>`,
    S.canWrite && (S.admin || !SLA_FIN_KINDS.includes(r.kind)) && r.st === "open" && r.prio !== "حرج" && r.skey ? `<button type="button" class="btn btn-ghost" data-rd2f="snz" data-k="${esc(r.skey)}">تأجيل</button>` : "",
    S.admin && r.st === "open" && r.prio !== "حرج" && r.skey ? `<button type="button" class="btn btn-ghost" data-rd2f="cls" data-k="${esc(r.skey)}">إغلاق</button>` : "",
    S.canWrite && grp && r.skey ? `<button type="button" class="btn btn-ghost" data-rd2reopen="${esc(r.skey)}">${r.st === "snoozed" ? "إلغاء التأجيل" : "إعادة فتح"}</button>` : ""].join("");
  const form = fk ? `<div class="rd2-form" data-k="${esc(r.skey)}">
      ${fk === "snz" ? `<label>المدة<select class="f" id="rd2-days">${[[1, "يوم"], [3, "3 أيام"], [7, "أسبوع"], [14, "أسبوعان"], [30, "شهر"]].map(([v, l]) => `<option value="${v}"${v === 3 ? " selected" : ""}>${l}</option>`).join("")}</select></label>` : ""}
      ${whyChips("radar", "rd2-why")}<label class="rd2-grow">${fk === "snz" ? "سبب التأجيل" : "سبب الإغلاق"} (إلزامي)<input class="f" id="rd2-why" maxlength="300"></label>
      <button type="button" class="btn btn-primary" data-rd2ok="${fk}" data-k="${esc(r.skey)}">${fk === "snz" ? "تأجيل" : "إغلاق"}</button><button type="button" class="btn btn-ghost" data-rd2x>إلغاء</button></div>` : "";
  return `<article class="rd-card ${(RD_P[r.prio] || [0, ""])[1]}${grp ? " rd2-off" : ""}${isBk && RD2.bkOpen ? " rd2-wide" : ""}"${ak ? ` data-ak="${esc(ak)}"` : ""}>
    <div class="rd-top">${rdChip(r)}<span class="rd-kind">${esc(RD_K[r.kind] || r.kind)}</span>${ak ? akTags(ak, "radar") : ""}${r.due ? `<span class="rd-due num">${esc(rdDue(r.due))}</span>` : ""}</div>
    <h4>${esc(r.title)}</h4>${tags ? `<div class="rd2-tags">${tags}</div>` : ""}
    <dl class="rd-dl"><dt>السبب</dt><dd>${rdTx(r.reason)}</dd><dt>الدليل</dt><dd>${rdTx(r.evidence)}</dd>${r.impact ? `<dt>الأثر</dt><dd>${esc(r.impact)}</dd>` : ""}${o ? `<dt>المسؤول</dt><dd>${esc(o)}</dd>` : ""}${r.why ? `<dt>سبب الترجيح</dt><dd class="rd2-why">${esc(r.why)}</dd>` : ""}</dl>
    ${stLine}${isBk && RD2.bkOpen ? rd2BkPanel() : ""}
    ${step}<div class="rd-act"><span>${esc(r.action || "")}</span>${btns}</div>${form}</article>`; }

/* لوحة مراجعة الحجوزات داخل التنبيه المجمّع: تصنيف كل الحجوزات، وقائمة ما انتهى موعده دون بت مع قرار إغلاق لكل حجز */
function rd2BkPanel(){
  if (!RD2.board) { rd2Board().then(() => S.view === "radar" && render()); return `<div class="rd2-bk"><div class="rd-empty">جارٍ تحميل الحجوزات…</div></div>`; }
  const B = RD2.board, cnt = c => B.filter(b => b.cls === c).length, f = RD2.form;
  const chips = RD2_CLS.map(([c, l, tone]) => `<span class="rd2-cls ${tone}"><b class="num">${cnt(c)}</b>${l}</span>`).join("");
  const row = b => { const on = f && f.type === "bk" && f.key === b.id;
    return `<li class="rd2-bkr${on ? " on" : ""}"><div class="rd2-bkm"><b>${esc(b.title || "حجز قاعة")}</b><span>${esc(fmt(b.day))} · ${esc(t12(b.t_from))} · ${esc(typeof hallName === "function" ? hallName(b.hall) : b.hall)} · «${esc(b.status)}»</span>
      ${b.cls === "reviewed" ? `<span class="rd2-rv">أُغلق: ${esc(b.rv_reason || "")} · تاريخ الإجراء ${esc(fmt(b.rv_date))}${rd2Who(b.rv_by) ? ` · ${esc(rd2Who(b.rv_by))}` : ""}</span>` : ""}</div>
      ${b.cls === "stale" && S.canWrite && !on ? `<button type="button" class="btn btn-ghost" data-rd2f="bk" data-k="${esc(b.id)}">إغلاق بقرار مراجعة</button>` : ""}
      ${b.cls === "reviewed" && S.admin ? `<button type="button" class="btn btn-ghost" data-rd2bkro="${esc(b.id)}">إعادة فتح</button>` : ""}
      <button type="button" class="btn btn-ghost rd2-open" data-rd2bkgo="${esc(b.id)}" aria-label="فتح الحجز">فتح</button>
      ${on ? `<div class="rd2-form">${whyChips("radar", "rd2-why")}<label class="rd2-grow">سبب الإغلاق (إلزامي)<input class="f" id="rd2-why" maxlength="300" placeholder="مثال: لم يُعقد النشاط، أو عُقد بموافقة شفهية"></label>
        <label>تاريخ الإجراء<input class="f" type="date" id="rd2-date" value="${TODAY}" max="${TODAY}"></label>
        <button type="button" class="btn btn-primary" data-rd2ok="bk" data-k="${esc(b.id)}">حفظ القرار</button><button type="button" class="btn btn-ghost" data-rd2x>إلغاء</button></div>` : ""}</li>`; };
  const stale = B.filter(b => b.cls === "stale").sort((a, b) => a.day.localeCompare(b.day)), done = B.filter(b => b.cls === "reviewed");
  return `<div class="rd2-bk"><div class="rd2-clsl">${chips}</div>
    <p class="rd2-note">الإغلاق قرار مراجعة مسجّل يخرج الحجز من الرادار، ولا يعتمد الحجز ولا يرفضه ولا يغيّر حالته الأصلية.</p>
    <ul class="rd2-bkl">${stale.map(row).join("") || `<li class="rd-none">لا حجوزات معلّقة مضى موعدها ✓</li>`}</ul>
    ${done.length ? `<details class="rd2-done"><summary>أُغلقت بقرار مراجعة (${done.length})</summary><ul class="rd2-bkl">${done.map(row).join("")}</ul></details>` : ""}</div>`; }

function vRadar(){ rdEnsure();
  if (!RD.loaded) return `<div class="loading">جارٍ تحميل الرادار…</div>`;
  const pool = RD2.all.length || !RD.list.length ? RD2.all : RD.list;
  const inSt = r => RD2.st === "active" ? (r.st || "open") === "open" || slaKeepVisible(r) : RD2.st === "snoozed" ? r.st === "snoozed" : r.st === "closed";
  const base = pool.filter(inSt), cnt = p => base.filter(r => !p || r.prio === p).length, kinds = [...new Set(base.map(r => r.kind))];
  const L = base.filter(r => (!RD.fp || r.prio === RD.fp) && (!RD.fk || r.kind === RD.fk)), s = RD2.stats;
  const n = st => pool.filter(r => (r.st || "open") === st).length, esc_ = pool.filter(r => r.st === "open" && r.escalated).length, rep = pool.filter(r => r.st === "open" && r.returns > 0).length;
  /* تجميع المتشابه: ما اشترك في السبب الجذري (grp) وعدده 2 فأكثر يُعرض في مجموعة واحدة يتصدرها السبب */
  const groups = [], seen = new Map();
  L.forEach(r => { const g = r.grp && r.root ? r.grp : "~" + rdKey(r); if (!seen.has(g)) { seen.set(g, { root:r.root, L:[] }); groups.push(seen.get(g)); } seen.get(g).L.push(r); });
  /* المجموعة بطاقة واحدة في الشبكة نفسها بموضع أعلى حالاتها ترجيحًا: السبب الجذري وسطر لكل حالة، وتتوسع لعرض البطاقات كاملة */
  let body = groups.map(g => { if (g.L.length < 2) return rd2Card(g.L[0]);
    const top = g.L[0], gk = top.grp || "", open = RD2.gOpen === gk;
    if (open) return `<section class="rd2-grp wide"><div class="rd2-gh"><span class="rd2-gn">${g.L.length}</span><div><b>حالات متشابهة لسبب جذري مشترك</b><span>${esc(g.root)}</span></div><button type="button" class="btn btn-ghost" data-rd2g="">طيّ</button></div><div class="rd-cards">${g.L.map(rd2Card).join("")}</div></section>`;
    return `<article class="rd-card rd2-grp ${(RD_P[top.prio] || [0, ""])[1]}"><div class="rd-top">${rdChip(top)}<span class="rd-kind">${esc(RD_K[top.kind] || top.kind)}</span><span class="rd2-gn">${g.L.length}</span></div>
      <h4>حالات متشابهة لسبب جذري مشترك</h4><div class="rd2-root">${esc(g.root)}</div>
      <div class="rd2-gl">${g.L.map(r => `<button type="button" class="rd-li sm" data-rdgo="${esc(rdKey(r))}"><i class="rd-dot ${(RD_P[r.prio] || [0, ""])[1]}" title="${esc(r.prio)}"></i><b>${rdTx(r.evidence || r.title)}</b><span class="rd-meta">${r.due ? esc(rdDue(r.due)) : esc(rd2Age(r.age_days))}</span></button>`).join("")}</div>
      <div class="rd-act"><span>${esc(top.action || "")}</span><button type="button" class="btn btn-ghost" data-rd2g="${esc(gk)}">التفاصيل والإجراءات</button></div></article>`; }).join("");
  body = body ? `<div class="rd-cards">${body}</div>` : "";
  const m = (v, l, tone, t) => `<div class="rd2-m ${tone || ""}"${t ? ` title="${t}"` : ""}><b class="num">${v}</b><span>${l}</span></div>`;
  return `<div class="rd2-ms">${m(n("open"), "مفتوحة")}${m(esc_, "صُعّدت لتجاوز المهلة", esc_ ? "warn" : "")}${m(rep, "متكررة بعد إغلاقها", rep ? "warn" : "")}${m(n("snoozed"), "مؤجلة")}
      ${s ? m(s.resolved_7, "عولجت فعليًا خلال 7 أيام", "ok", "زالت من مصدرها ولم تعد") + m(s.resolved_30, "عولجت فعليًا خلال 30 يومًا", "ok", "زالت من مصدرها ولم تعد") + (s.avg_open_days != null ? m(String(s.avg_open_days), "متوسط أيام البقاء") : "") : ""}</div>
    <div class="toolbar rd-bar">
      <div class="seg" style="flex:none">${[["active", "النشطة", n("open")], ["snoozed", "المؤجلة", n("snoozed")], ["closed", "المغلقة يدويًا", n("closed")]].map(([k, l, c]) => `<button type="button" data-rd2st="${k}" aria-pressed="${RD2.st === k}">${l} <span class="num">${c}</span></button>`).join("")}</div>
      <div class="seg" style="flex:none">${[["", "الكل"], ["حرج", "حرج"], ["عالٍ", "عالٍ"], ["متوسط", "متوسط"]].map(([p, l]) => `<button type="button" data-rdp="${p}" aria-pressed="${RD.fp === p}">${l} <span class="num">${cnt(p)}</span></button>`).join("")}</div>
      <select class="f" id="rdk" aria-label="نوع الحالة" style="max-width:220px"><option value="">كل الأنواع</option>${kinds.map(k => `<option value="${esc(k)}"${RD.fk === k ? " selected" : ""}>${esc(RD_K[k] || k)} (${base.filter(r => r.kind === k).length})</option>`).join("")}</select>
      <button type="button" class="btn btn-ghost" data-rdref>تحديث</button><span class="count">${L.length}</span></div>
    ${RD.err ? `<div class="check warn">${esc(RD.err)}</div>` : ""}
    <div class="rd2-body">${body || `<div class="panel rd-empty">لا حالات ${RD.fp || RD.fk ? "بهذه التصفية" : RD2.st === "active" ? "تحتاج تدخلًا" : RD2.st === "snoozed" ? "مؤجلة" : "مغلقة يدويًا"} ✓</div>`}</div>
    ` + howBox("كيف تُرتَّب الحالات؟") + `<p>الترتيب بالترجيح لا بالأقدم: الأولوية، ثم الأثر الإداري (قرار المدير) والمالي، وقرب المهلة، والخطورة التشغيلية، وعمر الحالة، وتكرارها. تُصعَّد الحالة درجة إذا بقيت مفتوحة بعد مهلة نوعها (الجمعة والحجز القريب يوم، التصاريح والخطب 3 أيام، الطلبات 4، الموافقات والمهام 5، الحجوزات المنتهية أسبوع، المكافآت والبيانات الناقصة 14). ما يزول من مصدره يُغلق تلقائيًا «عولجت»، وما يعود بعد إغلاقه يُعلَّم «متكررة». التأجيل لغير الحرج بسبب إلزامي ومدة، والإغلاق اليدوي للمدير.</p></details>`; }

async function rd2Do(name, args, ok){ if (RD2.busy) return; RD2.busy = true; const { error } = await sb.rpc(name, args); RD2.busy = false;
  if (error) return toast(String(error.message || "تعذّر الحفظ").replace(/^.*?: /, ""));
  RD2.form = null; toast(ok); RD.at = 0; await rdLoad(); if (name.startsWith("booking_")) await rd2Board(true); render(); }
/* الالتقاط قبل مستمع v220: التنبيه المجمّع للحجوزات يفتح لوحة المراجعة بدل سجل واحد */
document.addEventListener("click", ev => { const t = ev.target.closest("[data-rdgo]"); if (!t || !/^booking_stale:/.test(t.dataset.rdgo)) return;
  ev.preventDefault(); ev.stopPropagation(); RD2.bkOpen = true; RD2.st = "active"; if (S.view !== "radar") go("radar"); else render(); }, true);
document.addEventListener("click", ev => { const t = ev.target.closest("[data-rd2g],[data-rd2bk],[data-rd2f],[data-rd2x],[data-rd2ok],[data-rd2reopen],[data-rd2st],[data-rd2bkro],[data-rd2bkgo]"); if (!t) return; ev.preventDefault(); const D = t.dataset;
  if (D.rd2g !== undefined) { RD2.gOpen = D.rd2g; return render(); }
  if (D.rd2bk !== undefined) { RD2.bkOpen = !RD2.bkOpen; return render(); }
  if (D.rd2st !== undefined) { RD2.st = D.rd2st; RD.fp = ""; RD.fk = ""; RD2.form = null; return render(); }
  if (D.rd2f !== undefined) { RD2.form = { type:D.rd2f, key:D.k }; render(); return setTimeout(() => $("#rd2-why")?.focus(), 0); }
  if (D.rd2x !== undefined) { RD2.form = null; return render(); }
  if (D.rd2bkgo !== undefined) return openLink("bk:" + D.rd2bkgo);
  if (D.rd2reopen !== undefined) return rd2Do("radar_reopen", { p_skey:D.rd2reopen }, "أُعيد التنبيه إلى النشطة");
  if (D.rd2bkro !== undefined) { return whyAsk({ title:"إعادة فتح الحجز للمراجعة؟", msg:"يعود الحجز إلى قائمة المراجعة.", ok:"إعادة الفتح", set:"reopen", min:5 }).then(why => why === null ? null : rd2Do("booking_review_reopen", { p_id:D.rd2bkro, p_reason:why }, "أُعيد الحجز إلى قائمة المراجعة")); }
  if (D.rd2ok !== undefined) { const why = ($("#rd2-why")?.value || "").trim(); if (why.length < 5) { $("#rd2-why")?.focus(); return toast("السبب إلزامي (5 أحرف على الأقل)"); }
    if (D.rd2ok === "snz") return rd2Do("radar_snooze", { p_skey:D.k, p_days:+($("#rd2-days")?.value || 3), p_reason:why }, "أُجّل التنبيه");
    if (D.rd2ok === "cls") return rd2Do("radar_close", { p_skey:D.k, p_reason:why }, "أُغلق التنبيه");
    const day = $("#rd2-date")?.value || ""; if (!day || day > TODAY) return toast("تاريخ الإجراء إلزامي ولا يكون في المستقبل");
    return rd2Do("booking_review_close", { p_id:D.k, p_reason:why, p_date:day }, "سُجّل قرار المراجعة وخرج الحجز من الرادار"); } });
