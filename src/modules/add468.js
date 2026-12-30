/* add468 (30/12/2026، أمر يوسف): حجز المسرح والقاعات منفصل عن كتب الدروس، واعتماده بضغطة.
   كل طلب بند واحد: لمن، وأين، ومتى، وزر. موافقة الجهة تُعتمد فيُسجَّل الحجز، واعتذارها يُبلَّغ به المنسق، وما ينتظر الجهة مطوي أسفلها.
   المواعيد يقرؤها الخادم من الكتابين (wq_hall_pending)، والقرار يمر بـwq_hall_decide. لا يُعتمد شيء وحده. */
const HLX = { L:null, at:0, busy:false, err:false };
/* كتاب حجز، منا أو ردًّا علينا: يُعرف من موضوع كتابنا */
const wqHallW = w => { const p = wqDir(w) === "in" ? wqParentAny(w) : null; const t = (p || w).subj || ""; return /حجز|جدز/.test(t) && /قاع|مسرح|خيم|صال[ةه]/.test(t) && !wtRead(p || w)?.rows?.length; };   /* كتاب فيه جدول دروس مع الحجز يبقى مع الدروس */
async function hlxLoad(force){ if (!S.canWrite || !wqOn() || HLX.busy || !force && Date.now() - HLX.at < 6e4) return; HLX.busy = true;
  const { data, error } = await sb.rpc("wq_hall_pending"); HLX.busy = false; HLX.at = Date.now(); const was = JSON.stringify([HLX.L, HLX.err]); HLX.err = !!error; if (error) logErr("add468:load", error); else HLX.L = Array.isArray(data) ? data : [];
  if (was !== JSON.stringify([HLX.L, HLX.err]) && ["watheqa", "halls", "home"].includes(S.view) && $("#drawer").hidden) render(); }
/* اعتذار الجهة عن الحجز ولم يُبلَّغ المنسق، وموعده لم يمضِ */
const hlxLate = w => wpPast((wqParentAny(w) || w).body, wqDate(wqParentAny(w) || w), TODAY), hlxNew = w => wqDir(w) === "in" && wqDate(w) >= WQ_FROM && !S.wqn.has(w.id) && wqHallW(w) && !(HLX.L || []).some(x => x.reply === w.id) && !hlxLate(w);
const hlxNo = () => S.wq.filter(w => hlxNew(w) && wqOutcome(w) === "اعتذار");
/* موافقة لم يقترح لها الخادم حجزًا ولم يُسجَّل: لا تختفي، تُفتح وتُسجَّل باليد. وما نقص موعده في «يحتاج مراجعة» بصفحة القاعات */
const hlxRest = () => HLX.L ? S.wq.filter(w => hlxNew(w) && wqIsApproval(w) && !(S.hrev || []).some(r => r.doc_id === w.id) && !S.bks.some(b => (b.data?.watheqa_docs || []).includes(w.no))) : [];
const hlxWhen = s => `${DAYS[new Date(s.day + "T12:00:00Z").getUTCDay()]} ${fmt(s.day)}، من ${t12(s.from)} إلى ${t12(s.to)}`;
const hlxFor = x => x.comm || String(x.subj || "").replace(/^(?:طلب\s+)?حجز\s+/, "") || "حجز";
/* ما تشترطه الجهة قبل الموعد: المعاينة ورقم منسق القاعات من نص ردها */
function hlxCond(id){ const t = String((id && wqById(id) || {}).body || ""), ph = /ت\s*:?\s*(\d{8})/.exec(t); return [/معاينة/.test(t) && "معاينة المسرح قبل الموعد", ph && `منسق القاعات ${ph[1]}`].filter(Boolean).join("، "); }
const hlxNoBtn = (id, no) => id ? `<button type="button" class="lnk" data-wq="${esc(id)}"><bdi dir="ltr">${esc(no || "")}</bdi></button>` : `<bdi dir="ltr">${esc(no || "")}</bdi>`;
const hlxKey = x => x.ids.join();
function hlxCard(x){ const off = x.to === "ملغى", cl = x.clash || [], cond = off ? "" : hlxCond(x.reply);
  const act = cl.length ? `<button type="button" class="btn" data-bk="${esc(cl[0].id)}">افتح الحجز الآخر</button>` : `<button type="button" class="btn btn-primary" data-hlx="${esc(hlxKey(x))}">${off ? "ألغِ الحجز" : "اعتمد الحجز"}</button>`;
  return `<article class="wc hlx-c"><header class="wc-h"><b>${esc(hlxFor(x))}</b>` + hlxNoBtn(x.reply || x.req, x.no) + `</header>
    <ul class="hlx-s">${[...x.slots].sort((a, b) => (a.day + a.from).localeCompare(b.day + b.from)).map(s => `<li><b>${esc(hallName(s.hall))}</b><span>${esc(hlxWhen(s))}</span></li>`).join("")}</ul>
    ${cl.length ? `<p class="bad-t">${esc("في الوقت نفسه حجز آخر: " + cl.map(c => c.t).join("، "))}</p>` : cond ? `<p class="s">${esc(cond)}</p>` : ""}
    <div class="wc-ask"><b>${esc(off ? "اعتذرت الجهة عن حجز مسجّل" : cl.length ? "وافقت الجهة، والموعد متعارض" : "وافقت الجهة")}</b><div><button type="button" class="btn btn-ghost" data-hlxx="${esc(hlxKey(x))}">تجاهل</button>` + act + `</div></div></article>`; }
const hlxNoCard = w => { const p = wqParentAny(w) || w; return `<article class="wc hlx-c"><header class="wc-h"><b>${esc(hlxFor({ comm:wqComm(p), subj:p.subj }))}</b>` + hlxNoBtn(w.id, p.no) + `</header><p class="wc-sj">${esc(String(w.body0 ?? w.body ?? "").replace(/^.*?(?=نحيطكم|نفيدكم|نعتذر|نأسف)/s, "").slice(0, 160))}</p>
    <div class="wc-ask"><b>اعتذرت الجهة</b><div><button type="button" class="btn" data-wnmk="${esc(w.id)}">تم الإبلاغ</button><button type="button" class="btn btn-primary" data-wnq="${esc(w.id)}">أبلغ المنسق</button></div></div></article>`; };
const hlxRestCard = w => { const p = wqParentAny(w) || w; return `<article class="wc hlx-c"><header class="wc-h"><b>${esc(hlxFor({ comm:wqComm(p), subj:p.subj }))}</b>` + hlxNoBtn(w.id, p.no) + `</header><div class="wc-ask"><b>وافقت الجهة، ولم يُسجَّل الحجز</b><div><button type="button" class="btn" data-wq="${esc(w.id)}">افتح الكتاب</button></div></div></article>`; };
/* القسم نفسه في صفحة وثيقة وأول صفحة القاعات */
function hlxBox(){ if (!S.canWrite || !wqOn()) return ""; hlxLoad().catch(e => logErr("add468", e)); const L = HLX.L || [], N = hlxNo(), R = hlxRest(), V = S.view === "watheqa" ? HREV.view(S.hrev).length : 0, W = S.view === "watheqa" ? wpList().filter(x => wqHallW(x.w)) : [], n = L.length + N.length + R.length + V;
  if (!n && !W.length && !HLX.err) return "";
  return `<section class="wqtodo hlx" aria-label="حجز المسرح والقاعات"><h2 class="wqtodo-h">حجز المسرح والقاعات${n ? ` <span class="num">${n}</span>` : ""}</h2>${HLX.err ? `<p class="s bad-t" role="status">تعذّر تحميل الحجوزات المنتظرة. <button type="button" class="lnk" data-hlxre>أعد المحاولة</button></p>` : ""}`
    + L.map(hlxCard).join("") + N.map(hlxNoCard).join("") + R.map(hlxRestCard).join("") + (V ? `<div class="wc hlx-c"><div class="wc-ask hlx-v"><b>${esc(arCount(V, "موافقة"))} ينقصها الموعد أو القاعة</b><div><button type="button" class="btn" data-go="halls">سجّلها من صفحة القاعات</button></div></div></div>` : "") + (W.length ? `<details class="panel wp wp-h"${S.wpHall ?? W.some(x => x.p.k === "ask") ? " open" : ""}><summary class="panel-b"><b>كتب حجز عند الجهة <span class="num">${W.length}</span></b></summary><div class="panel-b wp-l">` + W.map(wpRow).join("") + `</div></details>` : "") + `</section>`; }
async function hlxDecide(b, key, ok){ const x = (HLX.L || []).find(y => hlxKey(y) === key); if (!x) return render(); if (!ok && !await uiConfirm(x.to === "ملغى" ? "يبقى الحجز مسجّلًا مع اعتذار الجهة عنه." : "لا يُسجَّل الحجز، ويبقى الكتاب ورده كما هما.", { title:"تجاهل هذا الحجز؟", ok:"تجاهل" })) return; b.disabled = true;
  const { data, error } = await sb.rpc("wq_hall_decide", { p_ids:x.ids, p_accept:ok }); if (error) { b.disabled = false; if (error.code === "P0002") { toast("سبق حسم هذا الحجز"); return hlxLoad(true); } return writeFail(error); }
  HLX.L = HLX.L.filter(y => y !== x); await loadBks(); render(); hlxLoad(true).catch(e => logErr("add468", e)); if (!ok) return toast("تُجوهل الحجز");
  if (["conflict", "review"].includes(data?.hall)) { await hrevLoad(); go("halls"); return toast(data.hall === "conflict" ? "لم يُسجَّل: الموعد متعارض مع حجز آخر" : "لم يُسجَّل تلقائيًا، وسببه في «يحتاج مراجعة»"); }
  if (data?.no_comm && S.bks.some(y => y.id === data.no_comm)) { bkForm(data.no_comm); return toast("اعتُمد الحجز ✓ اختر الجالية ثم احفظ"); }
  toast(x.to === "ملغى" ? "أُلغي الحجز ✓" : "اعتُمد الحجز ✓"); }
document.addEventListener("click", ev => { const b = ev.target.closest?.("[data-hlx],[data-hlxx],[data-hlxre]"); if (!b || b.disabled) return; if (b.dataset.hlxre !== undefined) return hlxLoad(true); hlxDecide(b, b.dataset.hlx ?? b.dataset.hlxx, b.dataset.hlx !== undefined).catch(e => { b.disabled = false; logErr("add468:decide", e); }); });
hookOn("vHalls", h => part(hlxBox) + h, "add468:vHalls");
hookOn("priorities", P => { hlxLoad().catch(e => logErr("add468", e)); const n = (HLX.L || []).length + HREV.view(S.hrev).length; if (n && S.canWrite && wqOn()) P.push({ w:91, k:"warn", t:`${arCount(n, "حجز")} للمسرح والقاعات بانتظار اعتمادك`, s:"وافقت الجهة عليها", act:{ go:"halls", l:"اعتمدها" } }); return P.sort((a, b) => b.w - a.w); }, "add468:prio");
