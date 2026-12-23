/* add450 (23/12/2026، أمر يوسف): «المطلوب منك الآن» في وثيقة يقول كل شيء عن الكتاب: المطلوب بالضبط، ومتى طُلب ومتى وصل الرد،
   وماذا طلبنا، وماذا ردّوا، وهل الإجراءات سليمة، وما بقي، وما المقترح. الحكم من نص الكتابين والأنشطة المسجّلة، ولا يغيّر شيئًا وحده. */
/*WC>*/
const WC = {
  KIND:{ add:["إضافة محاضر", "users"], renew:["تجديد دروس", "refresh"], hall:["حجز قاعة", "hall"], lect:["محاضرة", "mic"], lesson:["درس جديد", "book"], other:["كتاب", "mail"] },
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
/*<WC*/

const wcYes = w => wqIsApproval(w);
function wqCase(w){ const p = wqParent(w), inn = { no:w.no, subj:w.subj, body:w.body0 ?? w.body, date:wqDate(w) }, out = p && { no:p.no, subj:p.subj, body:p.body0 ?? p.body, date:wqDate(p) }, T = p && wtRead({ body:out.body }), T2 = wtRead({ body:inn.body }), ren = p && pRenOf(p);
  const acts = S.E.filter(e => !["ملغى", "مكتمل"].includes(e.status)).map(e => ({ id:e.id, n:e.n, lect:e.lect, mosName:e.mosName, area:e.area, days:e.daily ? [0, 1, 2, 3, 4, 5, 6] : e.days || [], time:e.time }));
  const C = WC.analyze({ out, inn, rows:(T || T2)?.rows || [], rows2:T ? T2?.rows : null, acts, prev:ren && docBy[ren], DAYS, fmt, yes:wcYes(w), linked:p ? wqLinkConf(w, p)?.level !== "low" : undefined });
  C.rows = (T || T2)?.rows || []; C.p = p; C.t = WC.times(p?.actions, p?.last_action); C.permit = C.target && S.permits.find(x => !x.revoked && x.act_id === C.target.id && (x.until || "") >= TODAY);
  C.fresh = !!C.permit && C.neu.length > 0 && C.neu.every(n => WC.people(C.permit.data?.sheikh).some(q => WC.same(q.name, n))); return C; }

/* إضافة محاضر لدرس قائم: لا نشاط جديد ولا تصريح ثانٍ؛ يُحدَّث الدرس ثم تصريحه نفسه */
function wqCaseTodo(L){ return L.flatMap(t => { let C; try { C = t.c = wqCase(t.w); } catch (e) { logErr("add450", e); return [t]; } const reg = wqRegNo(t.w), n = C.neu.join(" و");
  if (t.k === 0) { t.ask = C.k === "add" && C.target ? `سجّل الموافقة وأضف الشيخ ${n} إلى الدرس رقم ${C.target.n}` : C.bad.length ? `سجّل الموافقة، ولا تصدر تصريح ${C.bad.length === 1 ? "الدرس المخالف" : "الدروس المخالفة"} قبل حسم الوقت` : "سجّل الموافقة ليبدأ إصدار التصاريح"; return [t]; }
  if (C.k === "add" && C.target && reg) { if (!C.permit || C.fresh) { if (t.k === 1 && C.fresh) { t.k = 2; t.step = "٣ إرسال التصريح للمنسق"; t.btn = `<button class="btn btn-ok" type="button" data-permit="${esc(C.permit.id)}">أرسله للمنسق</button>`; if (plvOf(C.permit)) return []; } t.ask = t.k === 2 ? "أرسل التصريح المحدّث للمنسق" : "أصدر تصريح الدرس بأسماء المحاضرين كلهم"; return [t]; }
    t.k = 1; t.step = "تحديث التصريح"; t.ask = `أضف اسم الشيخ ${n} إلى التصريح ${C.permit.no}`; t.btn = S.admin ? `<button class="btn btn-primary" type="button" data-pedit="${esc(C.permit.id)}">حدّث التصريح</button>` : `<span class="s">تعديل التصريح لرئيس القسم</span>`; return [t]; }
  /* درس يخالف شرط الرد لا يدخل في الإصدار الجماعي: يُصدر السليم وحده، ثم يبقى حسم المخالف */
  if (t.k === 1 && C.badIds.length) { const good = pWqItems(t.w).map(x => x.e?.id).filter(x => x && !C.badIds.includes(x)); t.ask = good.length ? "أصدر تصريح الدرس السليم وحده" : "احسم وقت الدرس مع المنسق قبل إصدار تصريحه"; t.btn = good.length ? canPermit() ? `<button class="btn btn-primary" type="button" data-wcp="${esc(good[0])}">أصدر التصريح</button>` : t.btn : `<button class="btn" type="button" data-wq="${esc(t.w.id)}">اقرأ الرد</button>`; return [t]; }
  t.ask = t.k === 1 ? "أصدر التصريح لكل درس وافقت عليه الجهة" : t.k === 2 ? "أرسل التصريح للمنسق" : "أبلغ المنسق باعتذار الجهة وسببه"; return [t]; }); }

function wcTip(t){ const C = t.c, r = C.rows[C.bad[0]]; if (t.k === 3) return "أبلغ المنسق بالسبب كما ورد في الرد، واسأله عن مسجد أو موعد بديل قبل كتابة طلب جديد.";
  if (C.bad.length) return `أكمل الدروس السليمة الآن. وللدرس المخالف: اتفق مع ${r ? "الشيخ " + WC.people(r.lect).map(x => x.name).join(" و") : "المنسق"} على وقت ينتهي مع أذان العشاء، مثل بعد صلاة المغرب، ثم اكتب للجهة بالوقت الجديد.`;
  if (C.k === "add") return C.target ? `لا تنشئ درسًا جديدًا ولا تصريحًا ثانيًا. يكفي تحديث الدرس رقم ${C.target.n}${C.permit ? ` والتصريح ${C.permit.no}، ويبقى الرقم والباركود نفسهما` : ""}.` : "افتح الكتاب وحدّد الدرس المقصود، ثم أضف المحاضر إليه.";
  if (C.chk.some(x => x.s === "warn")) return "راجع الملاحظات أعلاه أولًا، ثم أكمل الخطوة."; return "الإجراءات سليمة، أكمل الخطوة الآن."; }
const wcSteps = C => C.k === "add" ? ["تسجيل الموافقة وإضافة المحاضر", "تحديث التصريح", "إرساله للمنسق"] : ["تسجيل الموافقة", "إصدار التصاريح", "إرسالها للمنسق"];
const wcAgo = t => t ? arAgo(t + ":00+03:00") : "";
const wcAt = (t, d) => { const x = t || d; return x ? `${dayName(x.slice(0, 10))} ${fmt(x.slice(0, 10))}${WC.hour(t) ? "، " + WC.hour(t) : ""}` : "غير مسجّل"; }, dayName = d => DAYS[new Date(d + "T12:00:00").getDay()] || "";
const WC_IC = { ok:["check", "سليم"], info:["bulb", "للعلم"], warn:["warn", "راجعه"], bad:["ban", "مخالف"] };
/* فحص الإجراءات: في البطاقة وفي نافذة تسجيل الموافقة */
const wcChecks = C => `<ul class="wc-k">${C.chk.map(x => `<li class="${esc(x.s)}">${ei(WC_IC[x.s][0])}<span><b>${esc(x.t)}</b>${x.n ? `<small>${esc(x.n)}</small>` : ""}</span><i>${esc(WC_IC[x.s][1])}</i></li>`).join("")}</ul>`;
/* على الجوال تُفتح تفاصيل البطاقة الأولى وحدها، ويبقى ما فتحه الموظف أو طواه */
const WC_OPEN = new Map();
function wqCaseCard(t, i){ const C = t.c, w = t.w, K = WC.KIND[C.k], id = esc(w.id), p = C.p, no = t.k === 3, worst = C.chk.some(x => x.s === "bad") ? "bad" : C.chk.some(x => x.s === "warn") ? "warn" : "ok", ago = wcAgo(C.t.back), dl = (a, b) => `<div><dt>${esc(a)}</dt><dd>` + b + `</dd></div>`;
  const rows = C.rows.map((r, i) => `<li${C.bad.includes(i) ? ` class="bad"` : ""}><b>${esc(r.lect)}</b><span>${esc(["مسجد " + r.mosque, r.area].filter(Boolean).join("، "))}</span><span>${esc([r.day, r.time].filter(Boolean).join("، "))}</span></li>`).join("");
  return `<article class="wc ${esc(worst)}"><header class="wc-h"><span class="wc-ic">${ei(K[1])}</span><div class="wc-t"><span class="wc-n"><b>${esc(K[0])}</b>${t.comm ? ` · ${esc(t.comm)}` : ""}</span><button type="button" class="lnk" data-wq="${id}">${esc(String(w.subj || "").replace(/^بشأن\s*:?\s*/, "").slice(0, 110))}</button></div></header>
    <div class="wc-ask"><div><small>المطلوب منك</small><b>${esc(t.ask || t.step)}</b></div>` + t.btn + `</div>
    <dl class="wc-w">` + dl("وقت الطلب", `${esc(wcAt(C.t.sent, p && wqDate(p)))} <bdi dir="ltr">${esc(p?.no || "")}</bdi>`) + dl("تاريخ الرد", `${esc(wcAt("", wqDate(w)))} <bdi dir="ltr">${esc(w.no || "")}</bdi>`) + (C.t.back ? dl("وصل إلينا", `${esc(wcAt(C.t.back))} <span class="wc-ago">${esc(ago)}</span>`) : "") + `</dl>
    <details class="wc-d" data-wcd="${id}"${WC_OPEN.get(w.id) ?? (!i || innerWidth > 700 && i < 3) ? " open" : ""}><summary>التفاصيل وفحص الإجراءات</summary><div class="wc-g">
      <section><h4>ماذا طلبنا</h4>` + (rows ? `<ol class="wc-r">` + rows + `</ol>` : `<p>${esc(String(p?.subj || w.subj || ""))}</p>`) + `</section>
      <section><h4>بماذا ردّوا</h4><p><b class="${no ? "bad-t" : "ok-t"}">${no ? "اعتذار" : C.conds.length ? "موافقة بشروط" : "موافقة"}</b>${wqFrom(w) ? ` من ${esc(wqFrom(w))}` : ""}</p>${C.conds.length ? `<ul class="wc-c">${C.conds.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</section>
      <section><h4>هل الإجراءات سليمة؟</h4>` + wcChecks(C) + `</section>
      <section><h4>المتبقي</h4>${no ? `<ol class="wc-s"><li class="now">إبلاغ المنسق بالاعتذار</li></ol>` : `<ol class="wc-s">${wcSteps(C).map((x, i) => `<li class="${i < t.k ? "done" : i === t.k ? "now" : ""}">${esc(x)}</li>`).join("")}</ol>`}<div class="wc-p">${ei("bulb")}<span><b>المقترح</b>${esc(wcTip(t))}</span></div></section></div></details></article>`; }
document.addEventListener("click", ev => { const b = ev.target.closest?.("[data-wcp]"); if (b) openLink("pact:" + b.dataset.wcp); });
document.addEventListener("toggle", ev => { const d = ev.target; if (d?.dataset?.wcd && d.isConnected) WC_OPEN.set(d.dataset.wcd, d.open); }, true);
/* ساعة الإرسال في حركات الكتاب، وهي لا تُحمَّل مع القائمة: تُجلب مرة لما في الصندوق وحده */
const WC_ASKED = new Set();
function wqCaseTimes(L){ const N = [...new Set(L.map(t => t.c?.p).filter(p => p && p.actions === undefined && !WC_ASKED.has(p.id)))]; if (!N.length) return; N.forEach(p => WC_ASKED.add(p.id)); Promise.all(N.map(wqLoadActions)).then(r => { if (r.some(Boolean) && S.view === "watheqa" && $("#drawer").hidden) render(); }).catch(e => logErr("add450:times", e)); }

/* نافذة تسجيل الموافقة: الفحص نفسه، والتحديثات المقترحة على الدروس المسجّلة بعلامة يملكها الموظف */
const wcFixBox = C => (C.chk.some(x => x.s !== "ok") ? `<div class="rq-sec"><b>فحص الإجراءات</b>` + wcChecks(C) + `</div>` : "") + (C.fixes.length ? `<div class="rq-sec"><b>تحديث الدروس المسجّلة حسب الكتاب</b>${C.fixes.map((f, i) => `<label class="ap-a"><input type="checkbox" data-apfix="${i}" checked><span>${esc(f.label)}</span></label>`).join("")}</div>` : "");
async function wcFixApply(C){ let n = 0; for (const x of document.querySelectorAll("[data-apfix]:checked")) { const f = C.fixes[+x.dataset.apfix], a = f && S.acts.get(f.id); if (!a) continue; const v = { ...a, ...f.patch }; await T.put("acts", f.id, v); S.acts.set(f.id, v); n++; } if (n) derive(); return n; }
/* v681: فتح تعثّر ثم نجح: يُسجَّل أين توقف، فيُعرف السبب دون انتظار بلاغ (src/base/index.html: bootNote) */
hookOn("boot9", () => { let b = null; try { b = JSON.parse(localStorage.getItem("boot-stuck") || "null"); localStorage.removeItem("boot-stuck"); } catch (_) { return; }
  if (b && Date.now() - b.at < 7 * 864e5) ceLog(`[boot-stuck] ${b.step} sw=${b.sw} online=${b.online}`); if (authLock.stuck) ceLog("[boot-stuck] auth lock"); }, "add450:bootStuck");
