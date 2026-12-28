/* ================= v225: مركز المعاملات الموحد (المرحلة الأولى، قراءة فقط) =================
   «المعاملة» = كتاب وثيقة، أو موافقة، أو طلب منسق، أو طلب تعديل بيانات منسق. المصدر: دالتا الخادم tx_list(p_filter) وtx_timeline(p_ref)
   بصلاحيات المستدعي (security invoker)، فكل صف يمر بسياسات RLS والأقسام نفسها. الواجهة لا تكتب شيئًا: الروابط «المقترحة» تُعرض فقط،
   وأزرار الإجراء تفتح النماذج القائمة (openLink: wq/pact/permit/req/act/bk/task) فلا يتكرر منطقها هنا.
   عرض منقسم: القائمة بفلاتر (النوع، الحالة، المتأخر، المسؤول، بحث عربي مطبّع في الخادم) والتفاصيل بالخط الزمني والكيانات المرتبطة.
   الجوال: القائمة ثم التفاصيل بزر رجوع. المدخل: القائمة الجانبية ولوحة الأوامر والرابط tx:<المرجع>. */
const TX = { all:[], list:[], loaded:false, busy:false, err:"", at:0, seq:0, f:{ src:"", status:"", late:false, owner:"", q:"" }, sel:"", tl:{}, tlBusy:"", mob:"list" };
const TX_SRC = { approval:"موافقات", wq:"وثيقة", request:"طلبات", profile:"تعديلات" };
const TX_LINK = { approval:"موافقة", wq:"كتاب وثيقة", request:"طلب منسق", act:"نشاط", permit:"تصريح", booking:"حجز قاعة", task:"مهمة" };
/* رمز الفتح لكل كيان مرتبط (openLink القائم)؛ الموافقة تُفتح معاملةً داخل المركز */
const TX_TOK = { act:"act", permit:"permit", booking:"bk", task:"task", wq:"wq", request:"req" };
const TX_NONE = "لا إجراء مطلوب";
/* لون الحالة: مغلق، بانتظار، متأخر */
const txTone = r => r.late > 0 ? "bad" : r.open ? "warn" : /منتهية|مرفوض|لا رد مسجل/.test(r.status) ? "" : "ok";
const txFilterOn = f => !!(f.src || f.status || f.late || f.owner || String(f.q || "").trim());
const txPayload = f => { const p = {}; for (const k of ["src", "status", "owner"]) if (f[k]) p[k] = f[k]; if (f.late) p.late = true; if (String(f.q || "").trim()) p.q = f.q.trim(); return p; };
/* الوقت المحلي من الخادم: YYYY-MM-DD أو YYYY-MM-DDTHH:MI، يعرض بصيغة النظام و12 ساعة */
const txWhen = s => { s = String(s || ""); if (!s) return ""; const d = fmt(s.slice(0, 10)); return s.length > 10 ? `${d} · ${t12(s.slice(11, 16))}` : d; };
const txOwner = id => id && typeof whoName === "function" ? (whoName(id) === "—" ? "" : whoName(id)) : "";
/* التواريخ في نصوص الخادم (YYYY-MM-DD) بصيغة النظام، والرقم المرجعي باتجاهه الصحيح */
const txTx = v => esc(typeof maskPII === "function" ? maskPII(String(v ?? "")) : String(v ?? "")).replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, m => fmt(m));
const txNo = no => `<b class="tx-no num" dir="${/^[\d\-\/]+$/.test(no || "") ? "ltr" : "rtl"}">${esc(no || "")}</b>`;
const txDue = r => !r.due ? "" : r.late > 0 ? `متأخرة ${arCount(r.late, "يوم", { acc:1 })}` : diffDays(TODAY, r.due) === 0 ? "المهلة اليوم" : `المهلة ${fmt(r.due)}`;
/* بعد خطأ الخادم لا إعادة تلقائية قبل دقيقة: كان الجلب والرسم يدخلان في حلقة لا تنتهي */
function txEnsure(){ if (TX.err && Date.now() - (TX.errAt || 0) < 6e4) return; if (TX.busy || (TX.loaded && Date.now() - TX.at < 3e5)) return; txLoad().then(() => { if (S.view === "txc") render(); }); }
async function txTimeline(ref, force){
  if (!ref || TX.tlBusy === ref || (TX.tl[ref] && !force)) return;
  TX.tlBusy = ref; const { data, error } = await sb.rpc("tx_timeline", { p_ref:ref }); TX.tlBusy = "";
  TX.tl[ref] = error ? { err:true } : (data || { missing:true });
  if (data?.tx) { const r = txFind(ref); if (r && !r.src) Object.assign(r, data.tx, { links:data.links || [] }); } /* موافقة فُتحت من رابط ولم تكن في القائمة المصفّاة */
  if (S.view === "txc" && TX.sel === ref) txPaint("detail");
}
const txFind = ref => TX.list.find(r => r.ref === ref) || TX.all.find(r => r.ref === ref);

/* ---------- القائمة ---------- */
const txRow = r => { const o = txOwner(r.owner), du = txDue(r), k = alertKey(r, "tx"), tags = r.open ? akTags(k, "tx") : "";
  return `<button type="button" class="tx-row${TX.sel === r.ref ? " on" : ""}${r.cls ? " tx-k-" + esc(r.cls) : ""}" data-txsel="${esc(r.ref)}" aria-current="${TX.sel === r.ref}" data-ak="${esc(k)}">
    <span class="tx-r1"><span class="tx-kind">${esc(r.kind)}</span>${txNo(r.no)}<span class="chip ${txTone(r)} tx-st">${esc(r.status)}</span></span>
    ${tags ? `<span class="tx-akr">${tags}</span>` : ""}<span class="tx-subj">${txTx(r.subj || "")}</span>
    <span class="tx-r3">${r.party ? `<span class="tx-party">${txTx(r.party)}</span>` : ""}<span class="tx-meta">${r.at ? fmt(r.at) : ""}${du ? ` · <b class="${r.late > 0 ? "tx-late" : ""}">${esc(du)}</b>` : ""}${o ? ` · ${esc(o)}` : ""}${r.natt ? ` · ${arCount(r.natt, "مرفق")}` : ""}${r.nconf ? ` · ${arCount(r.nconf, "سجل", { adj:"مرتبط" })}` : ""}</span></span>
    ${r.open ? `<span class="tx-next">${txTx(r.next_step)}</span>` : ""}</button>`; };
function txListHTML(){
  if (!TX.loaded) return `<div class="tx-empty">جارٍ تحميل المعاملات…</div>`;
  if (TX.err) return `<div class="tx-empty">${esc(TX.err)}</div>`;
  const L = TX.list;
  return `<div class="tx-count"><span>${arCount(L.length, "معاملة", txFilterOn(TX.f) ? { adj:"مطابق" } : {})}</span>${TX.busy ? `<span class="tx-spin">جارٍ البحث…</span>` : ""}</div>
    <div class="tx-rows">${L.slice(0, TX.more || 60).map(txRow).join("") || `<div class="tx-empty">لا معاملات بهذه التصفية</div>`}</div>
    ${L.length > (TX.more || 60) ? `<button type="button" class="btn btn-ghost tx-more" data-txmore>عرض المزيد (${L.length - (TX.more || 60)})</button>` : ""}`; }
function txFilters(){
  const AA = TX.all, A = AA.filter(r => r.cls !== "closed"), cnt = s => A.filter(r => !s || r.src === s).length;
  const sts = [...new Set(A.filter(r => !TX.f.src || r.src === TX.f.src).map(r => r.status))].sort((a, b) => a.localeCompare(b, "ar"));
  const owners = [...new Set(A.map(r => r.owner).filter(Boolean))].map(id => [id, txOwner(id)]).filter(x => x[1]).sort((a, b) => a[1].localeCompare(b[1], "ar"));
  const late = A.filter(r => r.late > 0).length;
  /* شريط التصنيف لما فيه تاريخي أو مغلق، وزر «المتأخر» حين لا شريط: لا يُعرض المرشح نفسه مرتين */
  const n = k => AA.filter(r => r.cls === k).length, seg = n("hist") || n("closed") || TX.f.cls ? `<div class="seg tx-cls" role="group" aria-label="التصنيف">${TX_CLS.filter(([k]) => n(k) || TX.f.cls === k).map(([k, l]) => `<button type="button" data-txcls="${k}" aria-pressed="${TX.f.cls === k}" class="tx-c-${k}">${l} <span class="num">${n(k)}</span></button>`).join("")}</div>` : "";
  return `<div class="tx-f">
    <div class="search"><svg aria-hidden="true"><use href="#i-search"/></svg><input class="f" id="txq" type="search" placeholder="بحث برقم الكتاب أو الجهة أو الموضوع" value="${esc(TX.f.q)}" aria-label="بحث في المعاملات" autocomplete="off"></div>
    <div class="seg tx-seg" role="group" aria-label="نوع المعاملة">${[["", "الكل"], ...Object.entries(TX_SRC)].filter(([k]) => !k || cnt(k)).map(([k, l]) => `<button type="button" data-txsrc="${k}" aria-pressed="${TX.f.src === k}">${l} <span class="num">${cnt(k)}</span></button>`).join("")}</div>
    ${seg}<div class="tx-f2">
      <select class="f" id="txst" aria-label="الحالة"><option value="">كل الحالات</option>${sts.map(s => `<option${TX.f.status === s ? " selected" : ""}>${esc(s)}</option>`).join("")}</select>
      <select class="f" id="txow" aria-label="المسؤول"><option value="">كل المسؤولين</option><option value="me"${TX.f.owner === "me" ? " selected" : ""}>مسؤوليتي</option>${owners.map(([id, n]) => `<option value="${esc(id)}"${TX.f.owner === id ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>
      ${seg && !TX.f.late ? "" : `<button type="button" class="btn tx-latebtn${TX.f.late ? " on" : ""}" data-txlate aria-pressed="${TX.f.late}">المتأخر <span class="num">${late}</span></button>`}
      ${txFilterOn(TX.f) || seg && TX.f.cls ? `<button type="button" class="btn btn-ghost" data-txclear>مسح التصفية</button>` : ""}
    </div></div>`; }

/* ---------- التفاصيل ---------- */
function txLinkBtn(l){ const lbl = `<span class="tx-lt">${esc(TX_LINK[l.t] || l.t)}</span><b>${txTx(l.label)}</b><span class="tx-via">${esc(l.via)}</span>`;
  return `<button type="button" class="tx-link ${l.st === "مقترح" ? "sug" : ""}" data-txlink="${esc(l.t)}:${esc(l.id)}">${lbl}<span class="tx-ar" aria-hidden="true">‹</span></button>`; }
function txDetailHTML(){
  const r = txFind(TX.sel);
  if (!r) return `<div class="tx-empty tx-pick">${TX.loaded ? "اختر معاملة من القائمة لعرض تفاصيلها وخطها الزمني" : ""}</div>`;
  const T = TX.tl[r.ref], links = T?.links || r.links || [], conf = links.filter(l => l.st === "مؤكد"), sug = links.filter(l => l.st === "مقترح");
  const o = txOwner(r.owner);
  const act = r.open && r.next_tok ? `<button type="button" class="btn ${S.canWrite ? "btn-primary" : ""}" data-txdo="${esc(r.next_tok)}">${esc(S.canWrite ? r.next_step : "عرض")}</button>` : "";
  /* رد وصل ولم يُربط، أو كتاب لا ينتظر ردًا: يُنهى من هنا بدل فتح الكتاب ثم خياراته */
  const done = S.canWrite && r.open && r.src === "wq" && r.wid && r.next_step === "متابعة الرد على الكتاب" ? `<button type="button" class="btn btn-ghost" data-txdone="${esc(r.wid)}">إنهاء المتابعة</button>` : "";
  const open2 = r.wid && r.next_tok !== "wq:" + r.wid ? `<button type="button" class="btn btn-ghost" data-txdo="wq:${esc(r.wid)}">فتح الكتاب</button>` : "";
  const open3 = r.src === "request" && r.next_tok !== r.ref.replace(/^rq:/, "req:") ? `<button type="button" class="btn btn-ghost" data-txdo="${esc(r.ref.replace(/^rq:/, "req:"))}">فتح الطلب</button>` : "";
  const ev = T?.events || [];
  const tl = !T ? `<div class="tx-empty">جارٍ تحميل الخط الزمني…</div>` : T.err ? `<div class="tx-empty">تعذّر تحميل الخط الزمني</div>` : !ev.length ? `<div class="tx-empty">لا أحداث مسجلة</div>`
    : `<ol class="tx-tl">${ev.map(e => { const w = e.who ? txOwner(e.who) : "", tag = e.tok ? "button" : "div";
        return `<li class="${e.future ? "fut" : ""}"><${tag}${e.tok ? ` type="button" data-txdo="${esc(e.tok)}"` : ""} class="tx-ev"><span class="tx-evd num">${esc(txWhen(e.at))}${e.future ? ` <em>قادم</em>` : ""}</span><b>${txTx(e.title)}</b>${e.detail ? `<span class="tx-evx">${txTx(e.detail)}</span>` : ""}<span class="tx-evs"><span class="chip">${esc(e.src)}</span>${w ? `<span>${esc(w)}</span>` : ""}</span></${tag}></li>`; }).join("")}</ol>`;
  const w = r.wid ? wqById(String(r.wid)) : null, path = w ? part(wqPathLine, w) : "";
  const html = `<article class="tx-d" aria-label="تفاصيل المعاملة">
    <button type="button" class="btn btn-ghost tx-back" data-txback>‹ رجوع إلى القائمة</button>
    <header class="tx-dh"><div class="tx-dk"><span class="tx-kind">${esc(r.kind)}</span>${txNo(r.no)}<span class="chip ${txTone(r)}">${esc(r.status)}</span>${r.late > 0 ? `<span class="chip bad">متأخرة ${arCount(r.late, "يوم", { acc:1 })}</span>` : ""}</div>
      <h3>${txTx(r.subj || r.kind)}</h3>${r.party ? `<div class="tx-dp">${txTx(r.party)}</div>` : ""}</header>${path}
    <dl class="tx-dl"><div><dt>${r.src === "wq" ? "تاريخ الكتاب" : r.src === "approval" ? "تاريخ الموافقة" : "تاريخ الطلب"}</dt><dd>${r.at ? fmt(r.at) : "—"}</dd></div><div><dt>المسؤول</dt><dd>${esc(o || "غير محدد")}</dd></div>
      <div><dt>المهلة</dt><dd class="${r.late > 0 ? "tx-late" : ""}">${!r.due ? "—" : r.late > 0 ? `متأخرة ${arCount(r.late, "يوم", { acc:1 })}` : fmt(r.due)}</dd></div><div><dt>المرفقات</dt><dd>${r.natt || 0}</dd></div></dl>
    <section class="tx-next-box ${r.open ? (r.late > 0 ? "bad" : "warn") : "ok"}"><div><span class="tx-nl">الخطوة التالية</span><b>${esc(r.next_step || TX_NONE)}</b><span class="tx-why">${txTx(r.why || "")}</span></div>
      <div class="tx-acts">${act}${done}${open2}${open3}</div></section>
    <section class="tx-sec"><h4>الكيانات المرتبطة <span class="num">${conf.length}</span></h4>${conf.length ? `<div class="tx-links">${conf.map(txLinkBtn).join("")}</div>` : `<div class="tx-none">لا ربط مؤكد في البيانات</div>`}
      ${sug.length ? `<h5>ربط مقترح <span class="tx-hint">تخمين من النص، غير محفوظ ولا يُعتمد قبل التحقق</span></h5><div class="tx-links">${sug.map(txLinkBtn).join("")}</div>` : ""}</section>
    <section class="tx-sec"><h4>الخط الزمني <span class="num">${ev.length || ""}</span></h4>${tl}</section></article>`;
  { const k = alertKey(r, "tx"), t = r.open ? akTags(k, "tx") : "", st = r.open ? alertState(k) : null;
    const rd = st?.radar && st.radar.st !== "open" ? `<span class="chip">${st.radar.st === "snoozed" ? "مؤجلة في الرادار" : "مغلقة في الرادار"}</span>` : "";
    let o2 = html.replace(/(<\/header>)/, `${t || rd ? `<div class="tx-akd">${t}${rd}</div>` : ""}$1`).replace(/(<section class="tx-sec">)/, txAcBox(r) + "$1");
    /* التاريخية: الزر الأساسي ينقل لنموذج الإغلاق، والخطوة الأصلية (مثل إصدار التصريح) زر ثانوي بعد التحقق */
    if (r.cls === "hist" && r.next_tok && txCanClose()) o2 = o2.replace(/<button type="button" class="btn btn-primary" data-txdo="([^"]*)">[^<]*<\/button>/,
      (m, tok) => `<button type="button" class="btn btn-primary" data-txfocus>مراجعة وإغلاق إداري</button><button type="button" class="btn btn-ghost" data-txdo="${tok}">${/^pact:/.test(r.next_tok) ? "إصدار التصريح بعد التحقق" : "فتح الخطوة الأصلية"}</button>`);
    return o2; } }

/* ---------- الصفحة ---------- */
TITLES.txc = "مركز المعاملات";
function vTx(){ txEnsure();
  return `<div class="tx-wrap"><div class="tx-split" data-m="${TX.mob}">
    <section class="tx-pane tx-lp" aria-label="قائمة المعاملات">${txFilters()}<div id="tx-list">${txListHTML()}</div></section>
    <section class="tx-pane tx-dp-pane" id="tx-detail" aria-live="polite">${txDetailHTML()}</section></div>
    <p class="tx-note">القائمة من السجلات الفعلية: كتب وثيقة (المصدر الرسمي للمراسلات)، والموافقات، وطلبات المنسقين، وطلبات تعديل البيانات. «ربط مؤكد» رابط محفوظ فعلًا، و«ربط مقترح» تخمين للعرض فقط.</p></div>`; }
/* تحديث جزئي يحفظ موضع المؤشر في البحث وموضع التمرير */
function txPaint(part){ if (S.view !== "txc") return;
  if (part !== "detail") { const l = $("#tx-list"); if (l) l.innerHTML = txListHTML(); }
  if (part !== "list") { const d = $("#tx-detail"); if (d) d.innerHTML = txDetailHTML(); }
  const s = $(".tx-split"); if (s) s.dataset.m = TX.mob; }
function txSelect(ref){ TX.sel = ref; TX.mob = "detail"; txPaint(); txTimeline(ref);
  if (matchMedia("(max-width: 760px)").matches) window.scrollTo({ top:0 }); }
let txQT = 0;
const txRefilter = (wait) => { clearTimeout(txQT); txQT = setTimeout(() => { TX.more = 0; txLoad().then(() => { txPaint(); const f = $(".tx-f"); if (f) { const q = $("#txq"), had = document.activeElement === q, pos = q?.selectionStart; f.outerHTML = txFilters(); if (had) { const n = $("#txq"); n.focus(); n.setSelectionRange(pos, pos); } } }); }, wait || 0); };

pageOn("exec", { draw:() => vExec() }); pageOn("txc", { draw:() => vTx() });
hookOn("palAll", A0 => { const A = A0; A.unshift({ g:"الصفحات", t:"مركز المعاملات", s:"كل كتاب وموافقة وطلب في مكان واحد", ic:"i-doc", run:() => go("txc"), txt:"مركز المعاملات معاملة معاملات كتاب كتب وثيقة موافقة طلب خط زمني متأخر ربط" }); return A; }, "add221:_palAll221");
linkOn("tx", id => { if (S.view !== "txc") go("txc"); TX.sel = id; TX.mob = "detail"; txTimeline(TX.sel); return txPaint(); });
/* زر القائمة الجانبية بعد «الطلبات» (يُعاد إدراجه بعد أي إعادة بناء للقائمة) */
function txNavBtn(){ const nav = $("#nav"); if (!nav || nav.querySelector('[data-nav="txc"]')) return; const a = nav.querySelector('button[data-nav="inbox"]'); if (!a) return;
  a.insertAdjacentHTML("afterend", `<button data-nav="txc"${a.hidden ? " hidden" : ""}><svg><use href="#i-doc"/></svg><span>مركز المعاملات</span></button>`);
  const b = nav.querySelector('[data-nav="txc"]'); if (b) b.setAttribute("aria-current", S.view === "txc" ? "page" : "false"); }
/* ARC-02: سجل hooks بدل الغلاف (_afterRender221) */
hookOn("afterRender:pre", function(v){ txNavBtn(); }, "add221:ar1:pre");
if (typeof NAV_KW === "object") NAV_KW.txc = "معاملات كتب موافقات طلبات خط زمني";

document.addEventListener("click", ev => { const t = ev.target.closest("[data-txsel],[data-txsrc],[data-txlate],[data-txclear],[data-txlink],[data-txdo],[data-txdone],[data-txback],[data-txmore]"); if (!t) return; ev.preventDefault();
  const d = t.dataset;
  if (d.txsel !== undefined) return txSelect(d.txsel);
  if (d.txback !== undefined) { TX.mob = "list"; return txPaint(); }
  if (d.txmore !== undefined) { TX.more = (TX.more || 60) + 60; return txPaint("list"); }
  if (d.txsrc !== undefined) { TX.f.src = d.txsrc; TX.f.status = ""; return txRefilter(); }
  if (d.txlate !== undefined) { TX.f.late = !TX.f.late; return txRefilter(); }
  if (d.txclear !== undefined) { TX.f = { src:"", status:"", late:false, owner:"", q:"" }; return txRefilter(); }
  if (d.txlink !== undefined) { const i = d.txlink.indexOf(":"), k = d.txlink.slice(0, i), id = d.txlink.slice(i + 1);
    if (k === "approval") { const ref = "ap:" + id; if (!txFind(ref)) TX.all.push({ ref, no:id, kind:"موافقة", status:"", links:[] }); return txSelect(ref); }
    if (k === "permit" && !(S.permits || []).some(p => p.id === id)) return toast("التصريح غير محمّل في هذه الصفحة، افتحه من صفحة التصاريح");
    return openLink(`${TX_TOK[k] || k}:${id}`); }
  if (d.txdone !== undefined) { t.disabled = true; return wqtSet(d.txdone, "done").then(ok => { if (!ok) { t.disabled = false; return; } delete TX.tl[TX.sel]; txTimeline(TX.sel); return txLoad().then(() => txPaint()); }); }
  if (d.txdo !== undefined) { const k = d.txdo; return k === "portal" ? go("portal") : openLink(k); } });
document.addEventListener("change", ev => { const id = ev.target.id; if (id === "txst") { TX.f.status = ev.target.value; txRefilter(); } else if (id === "txow") { TX.f.owner = ev.target.value; txRefilter(); } });
document.addEventListener("input", ev => { if (ev.target.id === "txq") { TX.f.q = ev.target.value; txRefilter(350); } });
