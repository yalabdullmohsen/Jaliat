/* add450 (23/12/2026، أمر يوسف): «المطلوب منك الآن» في وثيقة: دروس الكتاب وحالة كل درس، والمطلوب بزر واحد، والتواريخ في سطر.
   شروط الرد وما يحتاج مراجعة في «التفاصيل» (v692: حُذفت الأيقونات والشرح المكرر). الحكم من نص الكتابين والأنشطة المسجّلة، ولا يغيّر شيئًا وحده. */
/*WC>*/
const WC = {
  KIND:{ add:"إضافة محاضر", renew:"تجديد دروس", hall:"حجز قاعة", lect:"محاضرة", lesson:"درس جديد", other:"كتاب" },
  norm:s => String(s || "").replace(/[\u200e\u200f\u2066-\u2069]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ـ/g, "").replace(/\s+/g, " ").trim(),
  tok:s => [...new Set(WC.norm(s).replace(/(^|\s)(عبد|ابو)\s+/g, "$1$2").split(/[^\u0621-\u064A]+/).filter(x => x.length > 1 && !["مسجد", "الشيخ", "حافظ", "بن"].includes(x)))],
  kind(subj) { const s = WC.norm(subj); return /اضافه\s+(?:ال)?(?:محاضر|شيخ)/.test(s) ? "add" : /تجديد/.test(s) ? "renew" : /قاعه|مسرح/.test(s) ? "hall" : /محاضره|محاضرات/.test(s) ? "lect" : /درس|دروس/.test(s) ? "lesson" : "other"; },
  /* حركات الكتاب في وثيقة: أول تاريخ وساعة = الإرسال، وآخرها = وصوله إلينا */
  times(actions, last) { const L = [...String(actions || "").matchAll(/(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2})/g)].map(m => `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`).sort(), m = /(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2})/.exec(String(last || ""));
    return { sent:L[0] || "", back:L.length > 1 ? L[L.length - 1] : m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}` : "" }; },
  hour(t) { const m = /T(\d{2}):(\d{2})/.exec(t || ""); if (!m) return ""; const h = +m[1]; return `${h % 12 || 12}:${m[2]} ${h < 12 ? "ص" : "م"}`; },
  iso(d) { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(d || ""); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : ""; },
  period(body) { const m = /من\s*(?:تاريخ\s*)?(\d{1,2}\/\d{1,2}\/\d{4})\s*م?\s*(?:إلى|الى|حتى)\s*(?:تاريخ\s*)?(\d{1,2}\/\d{1,2}\/\d{4})/.exec(body || ""); return m ? { start:WC.iso(m[1]), end:WC.iso(m[2]) } : null; },
  days(t, DAYS) { const s = WC.norm(t); return DAYS.map((d, i) => s.includes(WC.norm(d)) ? i : -1).filter(i => i >= 0); },
  people:t => String(t || "").split("/").map(x => ({ add:/\(\s*إضافة\s*\)/.test(x), name:x.replace(/\(\s*إضافة\s*\)/g, "").replace(/\s+/g, " ").trim() })).filter(x => x.name),
  same(a, b) { const x = WC.tok(a), y = WC.tok(b), n = x.filter(t => y.includes(t)).length; return n >= 2 || (n > 0 && n === x.length && n === y.length); },
  sub(a, b) { const x = WC.tok(a), y = WC.tok(b); return x.length > 0 && y.length > 0 && (x.every(t => y.includes(t)) || y.every(t => x.includes(t))); },
  /* نشاط مسجّل يطابق درسًا في الكتاب: المسجد نفسه وأحد محاضريه؛ واليوم يرجّح عند التعدد. التعدد بلا ترجيح = لا حكم */
  match(row, acts, DAYS) { const d = WC.days(row.day, DAYS), P = WC.people(row.lect), L = acts.filter(e => WC.sub(e.mosName, row.mosque) && (!e.area || !row.area || WC.sub(e.area, row.area.replace(/\(?ق\s*\d+\)?/, ""))) && P.some(p => WC.people(e.lect).some(q => WC.same(p.name, q.name))));
    const D = L.filter(e => d.some(x => (e.days || []).includes(x))); return D.length === 1 ? D[0] : !D.length && L.length === 1 ? L[0] : null; },
  /* الرد يشترط أن ينتهي الدرس مع أذان العشاء، والدرس نفسه بعد العشاء */
  isha:body => /ينتهي\s+(?:ال)?(?:درس|دروس)?\s*(?:مع|قبل|عند)\s*(?:أذان|اذان)\s*(?:صلاة\s*)?العشاء/.test(body || ""),
  conds(body) { const t = String(body || ""), o = []; if (/التنسيق مع (?:أئمة|إمام|ائمة|امام)/.test(t)) o.push("التنسيق مع إمام المسجد"); else if (/تحت إشراف إمام/.test(t)) o.push("إشراف إمام المسجد"); if (/تعاميم|بالتعميم|اللوائح/.test(t)) o.push("الالتزام بتعاميم الوزارة ولوائحها"); if (/فتح و(?:غلق|إغلاق)/.test(t)) o.push("مواعيد فتح المسجد وإغلاقه"); if (WC.isha(t)) o.push("أن ينتهي الدرس مع أذان العشاء"); return o; },
  /* c: { out, inn, rows, rows2, acts, permits, prev, DAYS, fmt, linked, today } */
  analyze(c) { const DAYS = c.DAYS, k = WC.kind(c.out?.subj || c.inn?.subj), chk = [], fixes = [], bad = [], badIds = [], note = (s, t, n) => chk.push({ s, t, n:n || "" }), body = c.inn?.body || "", yes = c.yes !== false;
    if (c.out) note(c.linked === false ? "warn" : "ok", c.linked === false ? "ربط الرد بكتابنا يحتاج تأكيدًا" : `الرد على كتابنا ${c.out.no} نفسه`); else note("warn", "لم يُعثر على كتابنا الأصلي لهذا الرد", "افتح الكتاب وتأكد من موضوعه");
    const dtxt = L => L.map(i => DAYS[i]).join(" و"), when = r => [r.day, r.time].filter(Boolean).join("، ");
    if (c.rows2?.length && c.rows?.length) { const df = c.rows.filter(r => !c.rows2.some(x => WC.sub(x.mosque, r.mosque) && WC.norm(x.day) === WC.norm(r.day) && WC.norm(x.time) === WC.norm(r.time))); note(df.length ? "warn" : "ok", df.length ? "جدول الرد يختلف عن طلبنا" : "جدول الرد مطابق لطلبنا", df.map(r => r.mosque).join("، ")); }
    const per = WC.period(c.out?.body); if (per && yes) { if (/من\s+تاريخ\s+الموافق/.test(body) && c.inn.date && c.inn.date !== per.start) note("info", "المدة تُحسب من تاريخ الموافقة", `ستة أشهر من ${c.fmt(c.inn.date)}، لا من ${c.fmt(per.start)} كما في كتابنا`); else note("ok", "المدة واضحة", `من ${c.fmt(per.start)} إلى ${c.fmt(per.end)}`); }
    if (c.prev?.end && k === "renew" && yes && c.inn?.date > c.prev.end) note("info", "الموافقة السابقة انتهت قبل هذا التجديد", `انتهت ${c.fmt(c.prev.end)}، والأيام بينهما بلا موافقة`);
    let target = null, neu = [];
    (c.rows || []).forEach((r, i) => { const e = WC.match(r, c.acts || [], DAYS), d = WC.days(r.day, DAYS), who = WC.people(r.lect).map(x => x.name).join(" / ");
      if (yes && WC.isha(body) && /بعد\s+صلا[ةه]\s+العشاء/.test(r.time)) { bad.push(i); if (e) badIds.push(e.id); note("bad", `درس ${who} وقته يخالف الرد`, `الرد يشترط أن ينتهي مع أذان العشاء، والدرس ${when(r)}`); }
      if (k === "add") { neu = WC.people(r.lect).filter(x => x.add).map(x => x.name); if (e) { target = e; note("ok", `الدرس مسجّل برقم ${e.n}`, [dtxt(e.days || []), e.time, e.mosName].filter(Boolean).join("، ")); const miss = neu.filter(n => !WC.people(e.lect).some(q => WC.same(q.name, n))); if (miss.length) fixes.push({ id:e.id, n:e.n, label:`إضافة ${miss.join(" و")} إلى الدرس رقم ${e.n}`, patch:{ lect:[e.lect, ...miss].filter(Boolean).join(" / ") } }); } else note("warn", "لم يُعرف الدرس المقصود بين الأنشطة المسجّلة", "حدّده بنفسك قبل الإضافة"); return; }
      if (k === "renew") { if (!e) return note("warn", `درس ${who} غير مسجّل بين الأنشطة`, when(r)); const same = d.length === (e.days || []).length && d.every(x => (e.days || []).includes(x)); if (d.length && !same) { note("warn", `يوم درس ${who} تغيّر`, `كان ${dtxt(e.days || [])} وصار ${dtxt(d)}`); if (!bad.includes(i)) fixes.push({ id:e.id, n:e.n, label:`تغيير يوم الدرس رقم ${e.n} من ${dtxt(e.days || [])} إلى ${dtxt(d)}`, patch:{ days:d } }); } } });
    return { k, chk, fixes, bad, badIds, target, neu, conds:yes ? WC.conds(body) : [], per }; },
};
/* تطبيع الاسم الواحد كان يُعاد آلاف المرات في كل رسم (كل مسجد لكل صف): يُحفظ بنصه. النتيجة للقراءة فقط */
const wcMemo = f => { const M = new Map(); return x => { const s = String(x || ""); if (s.length > 200) return f(s); let v = M.get(s); if (v === undefined) { if (M.size >= 5000) M.clear(); M.set(s, v = f(s)); } return v; }; };
WC.norm = wcMemo(WC.norm); WC.tok = wcMemo(WC.tok);
/*<WC*/

const wcYes = w => wqIsApproval(w);
function wqCase(w){ const p = wqParent(w), inn = { no:w.no, subj:w.subj, body:w.body0 ?? w.body, date:wqDate(w) }, out = p && { no:p.no, subj:p.subj, body:p.body0 ?? p.body, date:wqDate(p) }, T = p && wtRead({ body:out.body }), T2 = wtRead({ body:inn.body }), ren = p && pRenOf(p);
  const acts = S.E.filter(e => !["ملغى", "مكتمل"].includes(e.status)).map(e => ({ id:e.id, n:e.n, lect:e.lect, mosName:e.mosName, area:e.area, days:e.daily ? [0, 1, 2, 3, 4, 5, 6] : e.days || [], time:e.time }));
  const C = WC.analyze({ out, inn, rows:(T || T2)?.rows || [], rows2:T ? T2?.rows : null, acts, prev:ren && docBy[ren], DAYS, fmt, yes:wcYes(w), linked:p ? wqLinkConf(w, p)?.level !== "low" : undefined });
  C.rows = (T || T2)?.rows || []; C.p = p; C.t = WC.times(p?.actions, p?.last_action); C.permit = C.target && S.permits.find(x => !x.revoked && x.act_id === C.target.id && (x.until || "") >= TODAY);
  C.fresh = !!C.permit && C.neu.length > 0 && C.neu.every(n => WC.people(C.permit.data?.sheikh).some(q => WC.same(q.name, n))); return C; }

/* إضافة محاضر لدرس قائم: لا نشاط جديد ولا تصريح ثانٍ؛ يُحدَّث الدرس ثم تصريحه نفسه */
function wqCaseTodo(L){ return L.flatMap(t => { let C; try { C = t.c = wqCase(t.w); } catch (e) { logErr("add450", e); return [t]; } const reg = wqRegNo(t.w), n = C.neu.join(" و");
  if (t.k === 0) { t.ask = C.k === "add" && C.target ? `سجّل الموافقة وأضف المحاضر ${n} إلى الدرس رقم ${C.target.n}` : C.bad.length ? `سجّل الموافقة، ولا تصدر تصريح ${C.bad.length === 1 ? "الدرس المخالف" : "الدروس المخالفة"} قبل حسم الوقت` : "سجّل الموافقة ليبدأ إصدار التصاريح"; return [t]; }
  if (C.k === "add" && C.target && reg) { if (C.fresh) return []; if (!C.permit) { t.ask = "أصدر تصريح الدرس بأسماء المحاضرين كلهم"; return [t]; }
    t.k = 1; t.step = "تحديث التصريح"; t.ask = `أضف المحاضر ${n} إلى التصريح ${C.permit.no}`; t.btn = S.admin ? `<button class="btn btn-primary" type="button" data-pedit="${esc(C.permit.id)}">حدّث التصريح</button>` : `<span class="s">تعديل التصريح لرئيس القسم</span>`; return [t]; }
  /* درس يخالف شرط الرد لا يدخل في الإصدار: يُصدر السليم، ثم يُطلب من المنسق وقت آخر للمخالف برسالة جاهزة */
  if (t.k === 1) { const all = pWqItems(t.w), ok = pReady(t.w), off = all.filter(x => !ok.includes(x));
    /* لا زر إصدار بلا ما يُصدر: الموقوف للمراجعة يُفتح في لوحته بسببه، وغيره يُقال حاله */
    if (!all.length) { const R = pRevOf(t.w); t.step = R.length ? "مراجعة الموافقة" : t.step; t.ask = pNoneWhy(t.w); t.btn = R.length && canPermit() ? pRevBtn : `<button class="btn" type="button" data-wq="${esc(t.w.id)}">افتح الكتاب</button>`; return [t]; }
    if (ok.length) { if (canPermit()) t.btn = `<button class="btn btn-primary" type="button" data-pwball="${esc(t.w.id)}">${ok.length > 1 ? "أصدر التصاريح" : "أصدر التصريح"}</button>`; t.ask = ok.length > 1 ? `أصدر ${arCount(ok.length, "تصريح", { acc:1 })}` : `أصدر تصريح ${ok[0].row?.lect || ok[0].e?.lect || ok[0].a?.lect || "الدرس"}`; return [t]; }
    t.off = off; t.ask = `اطلب وقتًا آخر لدرس ${off.map(x => x.row?.lect || x.e?.lect).join(" و")}، ينتهي مع أذان العشاء`;
    t.btn = `<button class="btn btn-primary" type="button" data-wcask="${esc(t.w.id)}">راسل المنسق</button><button class="btn" type="button" data-wqmk="${esc(t.w.id)}">تم الإبلاغ</button>`; return [t]; }
  const left = t.k === 2 ? pRevOf(t.w) : []; if (left.length) { t.ask = pRevAsk(left, t.w); if (canPermit()) t.btn += pRevBtn.replace("btn btn-primary", "btn"); return [t]; }
  if (t.k === 2) return []; t.ask = "أبلغ المنسق باعتذار الجهة"; return [t]; }); }
/* رسالة المنسق عن درس وافقت عليه الجهة بشرط يخالف وقته */
function wcAskWa(id){ const t = wqTodo().find(x => x.w.id === id), x = t?.off?.[0], r = x?.row || {}, cm = x?.e?.comm || wqComm(t?.w || {}) || "", c = coFor(cm).sort((a, b) => (a.role === "منسق" ? 0 : 1) - (b.role === "منسق" ? 0 : 1))[0]; if (!x) return; if (!c) return toast("لا يوجد منسق بهاتف لهذه الجالية");
  waOpen(c.phone, waMsg({ t:"تعديل وقت درس", who:waTo(c.name), s:"وافقت إدارة المساجد على الدرس بشرط أن ينتهي مع أذان العشاء، ووقته الحالي بعد صلاة العشاء.", d:[["المحاضر", r.lect || x.e?.lect], ["المسجد", waMos(r.mosque || x.e?.mosName, r.area || x.e?.area)], ["الموعد الحالي", [r.day, r.time].filter(Boolean).join("، ")]], n:"نرجو تزويدنا بوقت آخر ينتهي قبل أذان العشاء، مثل بعد صلاة المغرب، لنكمل الإجراء." })); }

const wcAgo = t => t ? arAgo(t + ":00+03:00") : "";
const wcAt = (t, d) => { const x = t || d; return x ? `${fmt(x.slice(0, 10))}${WC.hour(t) ? "، " + WC.hour(t) : ""}` : "غير مسجّل"; };
const WC_IC = { ok:"سليم", info:"للعلم", warn:"راجعه", bad:"مخالف" };
/* فحص الإجراءات: في البطاقة وفي نافذة تسجيل الموافقة */
const wcChecks = C => `<ul class="wc-k">${C.chk.map(x => `<li class="${esc(x.s)}"><span><b>${esc(x.t)}</b>${x.n ? `<small>${esc(x.n)}</small>` : ""}</span><i>${esc(WC_IC[x.s])}</i></li>`).join("")}</ul>`;
/* «التفاصيل» مطوية، ويبقى ما فتحه الموظف */
const WC_OPEN = new Map();
function wqCaseCard(t){ const C = t.c, w = t.w, id = esc(w.id), p = C.p, no = t.k === 3, note = C.chk.filter(x => x.s !== "ok"), who = String(t.comm || "").replace(/\s*\(\d[\d\s]*\)\s*$/, "").replace(/^.* - /, "");
  const reg = [1, 2].includes(t.k), rev = reg ? pRevOf(w) : [], now = t.k === 1 && C.k !== "add" ? pWqItems0(w) : [], cut = reg ? wqAns(w)?.cut || [] : [], row = (L, r) => L.some(x => x.detail?.row === r.n);
  const wcRowSt = (r, i) => { if (no) return ["", ""]; const P = C.k === "add" ? null : wqPermitsOf(w, wqActsOf(w)).find(x => pRowPermit(r, w, y => y.id === x.id)?.id === x.id); return P ? null : C.bad.includes(i) ? ["bad", "الوقت يخالف الرد"] : now.some(x => x.row?.n === r.n) ? ["", "جاهز للإصدار"] : row(cut, r) ? ["bad", "استثنته الجهة"] : row(rev, r) ? ["warn", "ينتظر المراجعة"] : ["", ""]; };
  const rows = C.rows.map((r, i) => { const st = wcRowSt(r, i); if (!st) return ""; const [c, tx] = st; return `<li class="${esc(c)}"><b>${esc(r.lect)}</b><span>${esc([r.mosque && "مسجد " + String(r.mosque).replace(/^مسجد\s+/, ""), r.area].filter(Boolean).join("، "))}</span><span>${esc([r.day, r.time].filter(Boolean).join("، "))}</span>${tx ? `<i><bdi>${esc(tx)}</bdi></i>` : ""}</li>`; }).join("");
  const when = [["طُلب", wcAt(C.t.sent, p && wqDate(p))], ["الرد", wcAt("", wqDate(w))], C.t.back && ["وصل", `${wcAt(C.t.back)} (${wcAgo(C.t.back)})`]].filter(Boolean);
  return `<article class="wc"><header class="wc-h"><b>${esc(WC.KIND[C.k])}</b>${who ? `<span>${esc(who)}</span>` : ""}<button type="button" class="lnk" data-wq="${id}"><bdi dir="ltr">${esc(p?.no || w.no || "")}</bdi></button></header>
    ${rows ? `<ol class="wc-r">` + rows + `</ol>` : `<p class="wc-sj">${esc(String(w.subj || "").replace(/^بشأن\s*:?\s*/, "").slice(0, 110))}</p>`}
    <div class="wc-ask"><b>${esc(t.ask || t.step)}</b><div>` + t.btn + `</div></div>
    <p class="wc-w">${when.map(([k, v]) => `<span>${esc(k)} ${esc(v)}</span>`).join("")}</p>
    ${C.conds.length || note.length ? `<details class="wc-d" data-wcd="${id}"${WC_OPEN.get(w.id) ? " open" : ""}><summary>التفاصيل${note.length ? ` (${note.length})` : ""}</summary>${C.conds.length ? `<h4>شروط الموافقة</h4><ul class="wc-c">${C.conds.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${note.length ? `<h4>ملاحظات</h4>` : ""}` + (note.length ? wcChecks({ chk:note }) : "") + `</details>` : ""}</article>`; }
document.addEventListener("click", ev => { const b = ev.target.closest?.("[data-wcask]"); if (b) wcAskWa(b.dataset.wcask); });
document.addEventListener("toggle", ev => { const d = ev.target; if (d?.dataset?.wcd && d.isConnected) WC_OPEN.set(d.dataset.wcd, d.open); }, true);
/* ساعة الإرسال في حركات الكتاب، وهي لا تُحمَّل مع القائمة: تُجلب مرة لما في الصندوق وحده */
const WC_ASKED = new Set();
function wqCaseTimes(L){ const N = [...new Set(L.map(t => t.c?.p).filter(p => p && p.actions === undefined && !WC_ASKED.has(p.id)))]; if (!N.length) return; N.forEach(p => WC_ASKED.add(p.id)); Promise.all(N.map(wqLoadActions)).then(r => { if (r.some(Boolean) && S.view === "watheqa" && $("#drawer").hidden) render(); }).catch(e => logErr("add450:times", e)); }

/* نافذة تسجيل الموافقة: الفحص نفسه، والتحديثات المقترحة على الدروس المسجّلة بعلامة يملكها الموظف */
const wcFixBox = C => (C.chk.some(x => x.s !== "ok") ? `<div class="rq-sec"><b>فحص الإجراءات</b>` + wcChecks(C) + `</div>` : "") + (C.fixes.length ? `<div class="rq-sec"><b>تحديث الدروس المسجّلة حسب الكتاب</b>${C.fixes.map((f, i) => `<label class="ap-a"><input type="checkbox" data-apfix="${i}" checked><span>${esc(f.label)}</span></label>`).join("")}</div>` : "");
async function wcFixApply(C){ let n = 0; for (const x of document.querySelectorAll("[data-apfix]:checked")) { const f = C.fixes[+x.dataset.apfix], a = f && S.acts.get(f.id); if (!a) continue; const v = { ...a, ...f.patch }; await T.put("acts", f.id, v); S.acts.set(f.id, v); n++; } if (n) derive(); return n; }
/* v681: فتح تعثّر ثم نجح: يُسجَّل أين توقف، فيُعرف السبب دون انتظار بلاغ (src/base/index.html: bootNote) */
hookOn("boot9", () => { let b; try { b = JSON.parse(localStorage.getItem("boot-stuck") || "null"); localStorage.removeItem("boot-stuck"); } catch (_) { return; }
  if (b && Date.now() - b.at < 7 * 864e5) ceLog(`[boot-stuck] ${b.step} sw=${b.sw} online=${b.online}`); if (authLock.stuck) ceLog("[boot-stuck] auth lock"); }, "add450:bootStuck");
