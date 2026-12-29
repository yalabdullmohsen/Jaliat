/* add443 (21/12/2026، طلب يوسف): ربط الموافقة بكتابها، وإصدار التصريح من «بانتظار الموافقة».
   1) كتابنا الذي وصله رد موافقة واضح (كتاب فرعي مصنّف موافقة ومربوط به في وثيقة) ولم يُسجَّل في «الموافقات» بعد:
      نموذج التصريح يأخذ مدته منه مؤقتًا (6 أشهر من تاريخ الرد، أو من اليوم التالي لنهاية الموافقة التي يجدّدها إن كانت سارية ولم ينص الرد على تاريخه)،
      ويُسجَّل في «الموافقات» عند إصدار أول تصريح له فقط (قرار الموظف، لا تسجيل آلي).
   2) كل طلب ينتظر الموافقة يُظهر كتابه وحال رده، وزر «إصدار التصريح» يفتح النموذج معبّأً عند رجوع الموافقة (rq5Issue في add359). */
const RN443 = /تجديد[^0-9]{0,40}(\d{4}\s*[-ـ–]\s*\d{4})/;
const ok443 = w => wqKids(w).filter(k => k.approval).sort((a, b) => wqDate(b).localeCompare(wqDate(a)))[0] || null;
/* موافقة كتابنا كما وصلت: { w: كتابنا، k: الرد، ren: رقم الموافقة التي يجددها، doc: بياناتها للتسجيل } */
function appr443(w){ const top = w ? (wqParent(w) || w) : null; if (!top) return null; const k = ok443(top); if (!k) return null;
  const ren = pRenOf(top), old = ren ? docBy[ren] : null;
  const got = wqDate(k), start = old?.end && old.end >= got && !/من\s+تاريخ\s+الموافق/.test(k.body0 ?? k.body ?? "") ? addDays(old.end, 1) : got, comm = old?.comm || (ren && S.E.find(e => e.doc === ren)?.comm) || wqComm(top) || "";
  return { w:top, k, ren, doc:{ no:top.no, date:wqDate(k), subj:`موافقة ${permitTopic(top.subj) || "درس ديني"}${comm ? "، " + commBase(comm) : ""}`, comm, start, end:addDays(addMonths(start, 6), -1), notes:`رد ${k.no}${ren ? "، تجديد " + ren : ""}` } }; }
function pFind(v){ const w = S.wq.find(x => x.no === pNo(v)), a = appr443(w);
  if (a && !wqRegNo(a.w)) { docBy[a.w.no] = a.doc; if (S.form) S.form.newDoc = a.doc; }   // مؤقت: derive() يعيد بناء docBy من «الموافقات»
  return pFindBase.apply(this, arguments); };
hookOn("permitIssue:done", async nd => { if (nd && !S.docs.some(d => d.no === nd.no)) {
    if (!nd.comm) { nd.comm = S.permits.map(p => S.byId?.get(p.act_id)).find(e => e?.doc === nd.no)?.comm || S.byId?.get(S.permits[0]?.act_id)?.comm || ""; }
    const L = [...S.docs, nd];
    try { await T.ref("docs", L); S.docs = L; derive(); toast(`سُجّلت الموافقة ${nd.no} في «الموافقات»${nd.comm ? "" : "، وتنقصها الجالية: حدّدها منها"}`); } catch (e) { writeFail(e); } } }, "add443:doc");

/* كتاب المعاملة المؤكدة: رقم الكتاب المسجّل في الطلب، أو كتاب التجديد الذي يذكر الموافقة القديمة */
function sent443Letter(key, r){ const out = w => w.dir === "out" && !wqParent(w);
  if (r?.data?.doc) return S.wq.find(w => w.no === pNo(r.data.doc)) || null;
  const old = key?.startsWith("doc:") ? key.slice(4) : r?.data?.renew_of || "";
  if (old) return S.wq.filter(w => out(w) && pRenOf(w) === old).sort((a, b) => wqDate(b).localeCompare(wqDate(a)))[0] || null;
  const a = (r?.data?.acts || [])[0], nm = String(a?.lect || "").trim(), mo = String(a?.mosRaw || mosBy[a?.mosque]?.name || "").trim(), since = kwIso(r?.created_at);
  if (!nm || !mo) return null;
  return S.wq.filter(w => out(w) && wqDate(w) >= since && (w.body || "").includes(nm) && (w.body || "").includes(mo)).sort((a, b) => wqDate(a).localeCompare(wqDate(b)))[0] || null; }
document.addEventListener("click", ev => { const b = ev.target.closest("[data-sent443]"); if (!b) return; ev.preventDefault(); ev.stopPropagation();
  permitForm({}); const x = $("#p-act"); if (!x) return; x.value = b.dataset.sent443; pFind(x.value); }, true);

/* الإصدار التلقائي للتصاريح (أمر يوسف 22/12/2026): الخادم يُصدر (permit_auto_run)، وهنا سجله: ما ينتظر قرارًا وسببه، وما صدر. القرار للمخوّل بالتصاريح */
const PAU = { L:null, at:0, busy:false, off:false };
const PAU_ST = { review:["يحتاج مراجعتك", "warn"], waiting:["بانتظار قراءة المرفقات", ""], issued:["صدر آليًا", "ok"], skipped:["له تصريح ساري", ""], dismissed:["لا يحتاج", ""], excluded:["مستثنى من الموافقة", "bad"] };
/* المتخطّى: له تصريح، أو انتهى موعده، أو ألغى موظف تصريحه */
const pauSt = x => x.state !== "skipped" ? PAU_ST[x.state] || [x.state, ""] : /^(انتهى موعده|موعد المحاضرة مضى|مدة الموافقة انتهت)/.test(x.reason || "") ? ["انتهى موعده", ""] : /^ألغى موظف/.test(x.reason || "") ? ["أُلغي", ""] : PAU_ST.skipped;
const PAU_LIVE = ["review", "waiting", "excluded"];
/* دروس استثنتها الجهة في ردها على هذا الكتاب (قرار الخادم لكل درس) */
const pauIsCut = x => ["no", "time"].includes(x.detail?.dec) && ["excluded", "dismissed"].includes(x.state);
/* v790: موافقة لا تصدر جماعيًا: كتابها لم يرجع رسميًا، أو معلّقة على موافقة جهة أخرى. تُحسم وحدها من لوحة التصاريح */
const pauHeld = x => x?.state === "review" && /لم يرجع كتابه|معلّقة على/.test(x.reason || "");
/* المحجوز فعلًا: رد أحدث على الكتاب نفسه صدر تصريحه يُسقط حجز الأقدم */
const pauHeldL = () => (PAU.L || []).filter(x => pauHeld(x) && !PAU.L.some(y => y.letter_id === x.letter_id && +y.reply_id > +x.reply_id && y.state === "issued"));
const pauHeldOf = (act, no) => !!act && pauHeldL().some(x => x.act_id === act && (!no || x.letter_no === no)), pauHeldW = w => pauHeldL().find(x => x.letter_id === (wqParent(w) || w).id);
const pauCut = w => (PAU.L || []).filter(x => (x.letter_id === w.id || x.reply_id === w.id) && pauIsCut(x));
/* النشاط نفسه في الكتاب نفسه، كحارس القاعدة permit_excluded_guard: يُقال السبب في النموذج قبل الضغط لا بعد رفض الخادم */
const pauCutOf = (act, no) => act && no ? (PAU.L || []).find(x => x.act_id === act && x.letter_no === no && pauIsCut(x)) : undefined;
async function pauLoad(){ if (PAU.busy || PAU.off || Date.now() - PAU.at < 3e4) return; PAU.busy = true;
  try { /* ما ينتظر قرارًا يُقرأ كله مهما قدم، والصادر أحدثه */
    const [a, b] = await Promise.all([sb.from("permit_auto").select("*").order("id", { ascending:false }).limit(200), sbAll("permit_auto", { filter:q => q.in("state", PAU_LIVE) })]); if (a.error) { PAU.off = true; return; }
    const seen = new Set((a.data || []).map(x => x.id)), was = JSON.stringify(PAU.L); PAU.L = [...(a.data || []), ...(b.data || []).filter(x => !seen.has(x.id))]; PAU.at = Date.now(); if (["permits", "watheqa", "inbox"].includes(S.view) && $("#drawer").hidden && !PAU.sync && JSON.stringify(PAU.L) !== was) render(); } finally { PAU.busy = false; } }
/* المستثنى بطاقة مفهومة: من، وموعده، وسببه، والمطلوب. لا زر أحمر ولا نص متناقض (v667) */
const pauExRow = x => `<div class="fx2-r pau-ex">` + ansCut(x) + `<div class="permit-list-actions"><button type="button" class="btn btn-ghost" data-pau="book" data-pauid="${esc(String(x.id))}">فتح الكتاب</button>${canPermit() ? `<button type="button" class="btn" data-pau="no" data-pauid="${esc(String(x.id))}">أبلغت المنسق</button>` : ""}</div></div>`;
const pauRow = x => { const has = pauHas(x).map(p => `${p.no} (${p.data?.sheikh || ""})`); if (has.length) x = { ...x, reason:`الكتاب بلا جدول، وصدر منه: ${has.join("، ")}. قارنها بدروس الكتاب، ثم «لا يحتاج» إن اكتملت.` }; const d = x.detail || {}, st = pauSt(x), live = PAU_LIVE.includes(x.state); if (x.state === "excluded") return pauExRow(x);
  return `<div class="fx2-r"><div class="fx2-t"><b>${esc(d.lect || d.lbl || "الدرس " + (d.row || "") + " في الكتاب")}</b><span>${esc([d.row && "الدرس " + d.row, d.mosque, d.no && "التصريح " + d.no].filter(Boolean).join(" · "))}</span>${x.reason ? `<span class="${live && !has.length ? "bad-t" : "s"}">${esc(x.reason)}</span>` : ""}${live && d.todo ? `<span class="s"><b>المطلوب:</b> ${esc(d.todo)}</span>` : ""}${d.ev && x.state !== "waiting" ? `<details class="pau-ev"><summary>النص الذي بُني عليه القرار</summary><q>${esc(d.ev)}</q></details>` : ""}</div>
    <div class="permit-list-actions"><span class="chip ${esc(st[1])}">${esc(st[0])}</span><button type="button" class="btn btn-ghost" data-pau="book" data-pauid="${esc(String(x.id))}">الكتاب</button>${x.permit_id ? `<button type="button" class="btn" data-permit="${esc(x.permit_id)}">التصريح</button><button type="button" class="btn btn-ghost" data-pau="file" data-pauid="${esc(String(x.id))}">PDF</button>` : ""}${live && canPermit() ? `${d.can ? `<button type="button" class="btn btn-primary" data-pau="yes" data-pauid="${esc(String(x.id))}">قرأته، أصدر التصريح</button>` : `<button type="button" class="btn btn-primary" data-pau="form" data-pauid="${esc(String(x.id))}">إصدار يدوي</button>`}<button type="button" class="btn btn-ghost" data-pau="no" data-pauid="${esc(String(x.id))}">لا يحتاج</button>` : ""}</div></div>`; };
/* الدروس تحت كتابها: عدد كل كتاب ظاهر في رأسه فلا يختلط بدروس كتاب آخر */
const pauGroups = L => { const m = new Map(); L.forEach(x => m.set(x.letter_id, [...(m.get(x.letter_id) || []), x])); return [...m.values()]; };
/* غير المكتمل: رئيس القسم يسنده لموظف مهمةً فيها أسباب كل درس، ورابطها يفتح هذه القائمة. متى اكتملت البيانات أصدر الخادم وحده خلال 10 دقائق */
linkOn("pau", () => { PAU.at = 0; go("permits"); });
const pauTask = x => linkedTask("#pau:" + x.reply_id);
const pauAssign = g => { const x = g[0], t = pauTask(x); return t ? `<button type="button" class="chip" data-task="${esc(String(t.id))}">أُسند إلى ${esc(pname(t.assignee))}</button>` : tkMgr() ? `<button type="button" class="btn" data-pau="task" data-pauid="${esc(String(x.id))}">إسناد لموظف</button>` : ""; };
const pauGroup = g => { const x = g[0], all = (PAU.L || []).filter(y => y.letter_id === x.letter_id), iss = all.filter(y => y.state === "issued").length, A = wqAns({ id:x.letter_id });
  return `<div class="pau-g">${A?.cut.length && g.some(y => y.state === "excluded") ? `<b class="wt-at">${esc(ansTitle(A))}</b>` : ""}<div class="pau-h"><b>كتابنا <bdi dir="ltr" class="num">${esc(x.letter_no)}</bdi></b><span>الرد <bdi dir="ltr">${esc(x.reply_no)}</bdi></span><span class="chip">${esc(`صدر ${iss} من ${all.length}`)}</span>${g.some(y => PAU_LIVE.includes(y.state)) ? pauAssign(g) : ""}</div><div class="fx-l">${g.sort((a, b) => (a.detail?.row || 0) - (b.detail?.row || 0)).map(pauRow).join("")}</div></div>`; };
/* v817 (طلب يوسف 29/12/2026): كتاب كُتب رده ولم يُحوَّل إلينا سطر واحد يقول من كتبه وأين هو الآن، بدل سبب أحمر مكرر لكل درس. وليس بانتظار الموظف */
const pauOut = x => /لم يرجع كتابه/.test(x.reason || "") && pauHeldL().includes(x);
const pauWait = g => !g.some(y => y.state === "excluded") && g.some(pauOut);
function pauWhere(x){ const q = wqById(x.reply_id), m = wpLastOf(wqById(x.letter_id)), by = String(q?.signer || "").split("\n").map(t => t.trim()).filter(Boolean).join(" ");
  return [q ? `كتب الرد${by ? " " + by : ""} في ${fmt(wqDate(q))}.` : "الرد مكتوب عند الجهة.", m ? `وآخر حركة للكتاب ${fmt(m.at)}${m.from ? ` من ${m.from} إلى ${m.to}` : ""}، ولم يُحوَّل إلينا بعد.` : "ولم يُحوَّل كتابه إلينا بعد."].join(" "); }
const pauWaitBox = g => { const H = g.filter(pauOut), O = g.filter(y => !H.includes(y)), x = H[0];
  return `<div class="pau-g pau-w"><div class="pau-h"><b>كتابنا <bdi dir="ltr" class="num">${esc(x.letter_no)}</bdi></b><span>الرد <bdi dir="ltr">${esc(x.reply_no)}</bdi></span><span class="chip t1">بانتظار تحويله إلينا</span>` + pauAssign(g) + `</div><div class="check"><b>${esc(arCount(H.length, "درس"))}: تصدر تصاريحها وحدها متى حُوّل الكتاب</b><span>${esc(pauWhere(x))}</span></div>
    <details class="pau-ev"><summary>الدروس، والإصدار قبل التحويل بقرارك</summary><div class="fx-l">${H.sort((a, b) => (a.detail?.row || 0) - (b.detail?.row || 0)).map(y => pauRow({ ...y, reason:"" })).join("")}</div></details>` + (O.length ? `<div class="fx-l">` + O.map(pauRow).join("") + `</div>` : "") + `</div>`; };
/* كتاب بلا جدول وصدر منه تصريح: تُعرض تصاريحه كلها ليقارنها الموظف بدروس الكتاب، ولا يُؤمر بإغلاقه (قد يبقى درس بلا تصريح) */
const pauHas = x => !/غير مقروء/.test(x.reason || "") ? [] : S.permits.filter(p => !p.revoked && (p.until || "") >= TODAY && [x.letter_no, x.reply_no].includes(p.data?.book?.no || S.byId.get(p.act_id)?.doc));
/* لوحة واحدة أول صفحة التصاريح في كل تبويباتها: الحال، وزر «مزامنة»، ثم ما ينتظر قرارًا، ثم السجل */
const pauLine = () => { const st = WQNOW.state(S.wqReq, S.wqSync, Date.now(), S.wqStep), I = wqSyncInfo();
  if (PAU.msg) return PAU.msg;
  if (["pending", "running"].includes(st.phase)) return "جارٍ جلب الجديد من وثيقة…";
  return `تصدر وحدها من موافقات وثيقة${I.last ? `. آخر وصول من وثيقة ${fmtTime(I.last)}` : ""}`; };
function pauBox(){ if (!S.canWrite && !canPermit()) return ""; const L = PAU.L || [], wait = L.filter(x => PAU_LIVE.includes(x.state)), done = L.filter(x => !PAU_LIVE.includes(x.state)).slice(0, 40), run = PAU.sync || ["pending", "running"].includes(WQNOW.state(S.wqReq, S.wqSync, Date.now()).phase);
  const out = wait.filter(pauOut).length, mine = wait.length - out;
  const chip = !PAU.L ? "" : `<span class="chip ${mine ? "warn" : "ok"}">${esc(!wait.length ? "لا شيء معلّق" : !mine ? "لا شيء بانتظارك" : wait.every(x => x.state === "excluded") ? "بقي إبلاغ المنسق" : arCount(mine, "درس") + " بانتظارك")}</span>${out ? `<span class="chip t1">${esc(arCount(out, "درس"))} عند الجهة</span>` : ""}`;
  return `<section id="pau-box" class="panel"><div class="panel-h"><h3>التصاريح التلقائية</h3>${chip}<button type="button" class="btn btn-primary pau-sync" data-pausync ${run ? "disabled" : ""}>${icon("i-refresh")} ${run ? "جارٍ…" : "مزامنة"}</button></div><p class="s pau-line" role="status">${esc(pauLine())}</p>${wait.length ? pauGroups(wait).map(g => pauWait(g) ? pauWaitBox(g) : pauGroup(g)).join("") : ""}${done.length ? `<details class="fx2-au"><summary>السجل <b class="num">${done.length}</b></summary>${pauGroups(done).map(pauGroup).join("")}</details>` : ""}</section>`; }
/* «مزامنة»: يطلب الكتب الجديدة من وثيقة، ويراجع الخادم الموافقات الواصلة، ثم تُحدَّث التصاريح. ومتى وصلت الكتب أُعيدت المراجعة وحدها */
async function pauReview(fresh){ let r = null; if (canPermit()) { const x = await sb.rpc("permit_sync_now"); if (x.error && x.error.code !== "PGRST202") logErr("add443:sync", x.error); r = x.data; }
  await loadPermits(); PAU.at = 0; await pauLoad();
  const left = (PAU.L || []).filter(x => ["review", "waiting"].includes(x.state) && !pauOut(x)).length;
  PAU.msg = r?.off ? "الإصدار التلقائي متوقف من الإعدادات" : [r?.issued ? `صدر ${arCount(r.issued, "تصريح")} الآن` : "حُدّثت التصاريح", left ? `بقي ${arCount(left, "درس")} بانتظارك` : "ولا شيء معلّق", fresh ? "" : "ولم يتصل جهاز بوثيقة الآن لجلب كتب جديدة"].filter(Boolean).join("، "); }
async function pauSync(){ if (PAU.sync) return; PAU.sync = true; PAU.msg = "جارٍ تحديث التصاريح…"; render();
  try { WQNOW.after = async ok => { WQNOW.after = null; await pauReview(ok); if (S.view === "permits") render(); };
    const asked = S.canWrite && await wqNowGo(); await pauReview(true); if (asked) PAU.msg = "حُدّثت التصاريح. وجارٍ جلب الجديد من وثيقة…"; else { WQNOW.after = null; if (S.canWrite) PAU.msg += "، وتعذّر طلب الكتب الجديدة من وثيقة"; }
  } catch (e) { logErr("add443:sync", e); PAU.msg = "تعذّر التحديث، أعد المحاولة"; } finally { PAU.sync = false; render(); } }
document.addEventListener("click", ev => { if (ev.target.closest?.("[data-pausync]")) pauSync(); });
function pauShow(v){ if (["permits", "inbox"].includes(v) || !PAU.L && S.me) pauLoad(); }
hookOn("afterRender:chain", pauShow, "add443:auto");
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-pau]"); if (!t || t.disabled) return; const x = (PAU.L || []).find(y => String(y.id) === t.dataset.pauid), k = t.dataset.pau; if (!x) return;
  if (k === "book") return openLink("wq:" + x.reply_id); if (k === "file") { const f = await sb.from("permit_files").select("path").eq("permit_id", x.permit_id).maybeSingle(), u = f.data?.path && await sb.storage.from("permits").createSignedUrl(f.data.path, 300, { download:true }); return u?.data?.signedUrl ? location.assign(u.data.signedUrl) : toast("ملف التصريح قيد التجهيز، أعد المحاولة بعد دقيقة"); }
  if (k === "task") return taskForm(null, { title:`استكمال تصاريح الكتاب ${x.letter_no}`, link:"#pau:" + x.reply_id, details:(PAU.L || []).filter(y => y.reply_id === x.reply_id && PAU_LIVE.includes(y.state)).map(y => [y.detail?.lect || y.detail?.lbl, y.reason, y.detail?.todo].filter(Boolean).join("، ")).join("\n") });
  if (k === "form") { permitForm({}); const i = $("#p-act"); if (i) { i.value = x.letter_no; pFind(i.value); } return; }
  if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "اضغط مرة ثانية للتأكيد"; return; } t.disabled = true;
  const { data, error } = await sb.rpc("permit_auto_decide", { p_id:x.id, p_issue:k === "yes" }); if (error) { t.disabled = false; return writeFail(error); }
  PAU.at = 0; if (data?.permit) { const { data:p } = await sb.from("permits").select("*").eq("id", data.permit).maybeSingle(); if (p && !S.permits.some(y => y.id === p.id)) S.permits = [p, ...S.permits]; }
  toast(k !== "yes" ? "حُفظ القرار" : data?.ok ? `صدر التصريح ${data.no}` : "لم يصدر: " + (data?.reason || "راجع البيانات")); render(); });
