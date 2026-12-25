/* v91 — «تذكيرات المنسقين»: ثلاثة أنواع واضحة (تجديد قريب · انتهت · تحديث بيانات)، رسالة واتساب مرتبة بلا تكرار أسماء وبلا رابط، وإرسال بضغطة */
Object.assign(TITLES, { renew:"تذكيرات المنسقين" });
S.rtTab = S.rtTab || "soon";
const RT_KINDS = {
  soon:{ label:"تذكير تجديد", tab:"تنتهي قريبًا", d:"موافقات قاربت على الانتهاء: نذكّر المنسق يجدّدها قبل ما تنتهي.", btn:"إرسال تذكير التجديد", cls:"k-soon" },
  expired:{ label:"إشعار انتهاء", tab:"انتهت", d:"موافقات انتهت وأنشطتها لسا مسجلة عليها: نبلّغ المنسق ونطلب التجديد.", btn:"إرسال إشعار الانتهاء", cls:"k-exp" },
  update:{ label:"تحديث بيانات", tab:"تحديث البيانات", d:"نطلب من منسق كل جالية يراجع بيانات أنشطته (المحاضرين، المساجد، الأوقات) ويبلّغنا بأي تغيير.", btn:"إرسال طلب التحديث", cls:"k-upd" } };
const RT_DB = { soon:"renew", expired:"expired", update:"update" };
const rtKey = (kind, x) => kind === "update" ? "upd:" + x.comm : x.d.no;
const rtSent = (kind, key) => S.renewLog.find(r => r.doc_no === key && (r.kind || "renew") === RT_DB[kind] && (kind !== "update" || (Date.now() - new Date(r.sent_at)) < 30 * 864e5));
function rtBuild(d){ const acts = S.E.filter(e => e.doc === d.no && !["ملغى", "مكتمل"].includes(e.status)), comm = d.comm || acts[0]?.comm || "";
  return { d, acts, comm, coords:coFor(comm, acts), left:diffDays(TODAY, d.end) }; }
function rtItems(kind){ return hookPipe("rtItems", rtItems0, ...arguments); }
function rtItems0(kind){
  if (kind === "soon") { const lim = addDays(TODAY, +S.renewDays); return S.docs.filter(d => d.end && d.end >= TODAY && d.end <= lim).map(rtBuild).filter(x => x.acts.length || x.coords.length).sort((a, b) => a.d.end.localeCompare(b.d.end)); }
  if (kind === "expired") return S.docs.filter(d => d.end && d.end < TODAY && d.end >= addDays(TODAY, -90)).map(rtBuild).filter(x => x.acts.length).sort((a, b) => b.d.end.localeCompare(a.d.end));
  const by = new Map(); for (const e of S.E) { if (["ملغى", "مكتمل"].includes(e.status) || !e.comm) continue; (by.get(e.comm) || by.set(e.comm, []).get(e.comm)).push(e); }
  return [...by.entries()].map(([comm, acts]) => ({ comm, acts, coords:coFor(comm, acts) }))
    .sort((a, b) => (rtSent("update", rtKey("update", a)) ? 1 : 0) - (rtSent("update", rtKey("update", b)) ? 1 : 0) || b.acts.length - a.acts.length); }
/* الأنشطة مجمّعة حسب المحاضر: كل اسم مرة واحدة فقط */
function rtActLines(acts){ const by = new Map(); for (const e of acts) { const k = (e.lect || "").replace(/\s+/g, " ").trim() || "محاضر غير محدد"; const w = `${[e.mosName, e.area].filter(Boolean).join("، ") || "مسجد غير محدد"}، ${[daysText(e), e.time].filter(Boolean).join(" ")}`.replace(/،\s*$/, "").trim(); const L = by.get(k) || by.set(k, []).get(k); if (!L.includes(w)) L.push(w); }
  const out = []; let n = 0; for (const [lect, L] of by) { if (++n > 25) { out.push(`… و${by.size - 25} محاضرين آخرين`); break; } out.push(`• ${lect}\n${L.map(w => `  - ${w}`).join("\n")}`); } return out.join("\n"); }
function rtMsg(kind, x, c){
  const who = c ? waTo(c.name) : `منسق الجالية ${commBase(x.comm)}`, X = x.acts.length ? ["*الأنشطة:*", rtActLines(x.acts)] : [], cm = ["الجالية", commBase(x.comm)];
  if (kind === "update") return waMsg({ t:"تحديث بيانات الأنشطة", who, s:"نرجو مراجعة أنشطة الجالية المسجلة لدينا، وإفادتنا بأي تغيير.", d:[cm], x:X, n:"إن لم يتغير شيء فيكفي الرد بـ «لا تغيير»." });
  const gone = kind === "expired", no = ["رقم الموافقة", x.d.no];
  return waMsg({ t:gone ? "انتهاء الموافقة" : "تجديد الموافقة", who, s:gone ? "انتهت موافقة أنشطتكم، ولم تُسجَّل موافقة جديدة." : `موافقة أنشطتكم تنتهي ${x.left === 0 ? "اليوم" : arIn(x.left)}.`, d:[no, cm, [gone ? "انتهت في" : "تنتهي في", fmt(x.d.end)]], x:X, n:`أرسلوا طلب التجديد هنا ${gone ? "في أقرب وقت" : "قبل الانتهاء"}، مع أي تعديل على الأنشطة.`, end:WA_W }); }
function rtCard(kind, x){ return hookPipe("rtCard", rtCard0, ...arguments); }
function rtCard0(kind, x){ const K = RT_KINDS[kind], key = rtKey(kind, x), s = rtSent(kind, key);
  const left = kind === "soon" ? `<span class="rt-left ${x.left <= 7 ? "bad" : x.left <= 14 ? "warn" : "ok"}">${x.left === 0 ? "تنتهي اليوم" : arIn(x.left)}</span>` : kind === "expired" ? `<span class="rt-left bad">${arAgoDays(-x.left)}</span>` : "";
  const sub = kind === "update" ? `${arCount(x.acts.length, "نشاط", { adj:"مسجّل" })}` : `موافقة <bdi dir="ltr">${esc(x.d.no)}</bdi> · ${kind === "expired" ? "انتهت" : "تنتهي"} ${fmt(x.d.end)} · ${arCount(x.acts.length, "نشاط")}`;
  let h = `<div class="rt-c${s ? " sent" : ""}"><div class="rt-top"><span class="rt-badge ${K.cls}">${K.label}</span>${left}${s ? `<span class="rt-ok">✓ أُرسل ${ago(s.sent_at)}، ${esc(pname(s.sent_by) || "")}</span>` : ""}</div>
    <div class="rt-t"><b>${esc(x.comm || "—")}</b><span>${sub}</span></div>
    ${new Set(x.coords.map(c => c.comm)).size > 1 ? `<div class="rn-none">تنبيه: «${esc(x.comm)}» تضم ${arCount(new Set(x.coords.map(c => c.comm)).size, "جالية", { acc:1 })} ولم يتحدد صاحب الموافقة، تأكد من المنسق قبل الإرسال.</div>` : ""}${x.coords.length ? `<div class="rt-co">${x.coords.map((c, i) => `<div class="rt-p"><span class="rt-av">${esc((c.name || "؟").trim().charAt(0))}</span><div class="rt-pn"><b>${esc(c.name)}</b><span>${esc(c.role || "منسق")} · <bdi dir="ltr">${esc(c.phone)}</bdi></span></div>
        <button type="button" class="btn ${s ? "" : "btn-primary"} rt-send" data-rtsend="${kind}|${esc(key)}|${i}">${icon("i-wa")} ${s ? "إعادة الإرسال" : K.btn}</button>${s ? "" : `<button type="button" class="btn rt-done" data-rtdone="${kind}|${esc(key)}|${i}">✓ تم إرسال التذكير</button>`}<button type="button" class="btn btn-ghost" data-rtcopy="${kind}|${esc(key)}|${i}">نسخ</button></div>`).join("")}</div>`
      : `<div class="rn-none">لا يوجد رقم منسق لهذه الجالية، <button type="button" class="lnk" data-go="coords">أضف المنسق</button></div>`}
    <div class="rt-more"><details class="rn-pre"><summary>معاينة الرسالة</summary><pre>${esc(rtMsg(kind, x, x.coords[0]))}</pre></details>${kind !== "update" ? `<button type="button" class="btn btn-ghost" data-letter="renew:${esc(x.d.no)}">${icon("i-doc")} كتاب التجديد</button>` : ""}</div></div>`; if (kind !== "update" && x.d) { if (!S.wqOutR) rnLoad(); h = h.replace(/(<div class="rt-t">.*?<\/div>)/s, `$1${rnStrip(x.d.no)}`); }
  if (kind !== "update" && x.d) h = h.replace('<div class="rt-c', `<div data-rtno="${esc(x.d.no)}" class="rt-c${S.rtFocus === x.d.no ? " rt-focus" : ""}`)
    .replace(/(<\/ol>)/, `$1<div class="rn2-now"><b>الآن:</b> ${esc(rnNext(x.d.no))}</div>`);
  /* النسخ ينتقل إلى «معاينة الرسالة»، والإرسال البارز للمنسق الأول فقط */
  let first = true;
  h = h.replace(/<button type="button" class="btn btn-ghost" data-rtcopy="([^"]+)">نسخ<\/button>/g, "")
    .replace(/<button type="button" class="btn btn-primary rt-send"/g, m => { if (first) { first = false; return m; } return '<button type="button" class="btn rt-send"'; })
    .replace(/<summary>معاينة الرسالة<\/summary>/, () => { const k = kind === "update" ? rtKey(kind, x) : x.d.no; return `<summary>معاينة الرسالة ونسخها</summary><button type="button" class="btn btn-ghost" data-rtcopy="${esc(kind)}|${esc(k)}|0">نسخ نص الرسالة</button>`; });
  return h;
}
function vRenew(){ return hookPipe("vRenew", vRenew0); }
const vRenew0 = function(){ const tab = RT_KINDS[S.rtTab] ? S.rtTab : "soon", K = RT_KINDS[tab], all = { soon:rtItems("soon"), expired:rtItems("expired"), update:rtItems("update") }, L = [...all[tab]].sort((a, b) => (rtSent(tab, rtKey(tab, a)) ? 1 : 0) - (rtSent(tab, rtKey(tab, b)) ? 1 : 0));
  const todo = L.filter(x => !rtSent(tab, rtKey(tab, x))).length;
  return `<div class="rt"><div class="rt-tabs">${Object.entries(RT_KINDS).map(([k, v]) => { const n = all[k].filter(x => !rtSent(k, rtKey(k, x))).length; return `<button type="button" class="rt-tab ${v.cls}${k === tab ? " on" : ""}" data-rttab="${k}"><b>${n}</b><span>${v.tab}</span><small>${n ? "لم يُرسل لها" : "الكل أُرسل ✓"}</small></button>`; }).join("")}</div>
    <div class="rt-info"><div><span class="rt-badge ${K.cls}">${K.label}</span><p>${K.d}</p></div></div>
    <div class="rt-sum"><span>${arCount(L.length, tab === "update" ? "جالية" : "موافقة", { num:v => `<b>${v}</b>` })}</span><span><b>${todo}</b> باقي عليها إرسال</span></div>
    ${L.map(x => rtCard(tab, x)).join("") || `<div class="rn-empty"><b>${tab === "soon" ? `لا توجد موافقات تنتهي خلال ${arCount(S.renewDays, "يوم", { acc:1 })}` : tab === "expired" ? "لا توجد موافقات منتهية تحتاج متابعة" : "لا توجد أنشطة مسجلة"} ✓</b></div>`}</div>`; };
/* زر الإرسال يفتح الواتساب فقط؛ التسجيل «أُرسل» بزر «تم إرسال التذكير» بعد أن يرسل الموظف فعلًا */
async function rtSend0(spec, copyOnly, markOnly){ const [kind, key, i] = spec.split("|"), x = rtItems(kind).find(y => rtKey(kind, y) === key); if (!x) return; const c = x.coords[+i], msg = rtMsg(kind, x, c);
  if (copyOnly) { const ok = await cpCopy(msg); return toast(ok ? "نُسخت الرسالة" : "تعذّر النسخ"); }
  if (!markOnly) return waOpen(c?.phone || "", msg);
  if (rtSent(kind, key)) return;
  const { data } = await sb.from("renew_reminders").insert({ doc_no:key, doc_end:x.d?.end || null, phone:c?.phone || "", coord:c?.name || "", sent_by:S.me.id, kind:RT_DB[kind] }).select().single();
  if (data) { S.renewLog = [data, ...S.renewLog]; toast("سُجّل: تم إرسال التذكير"); if (S.view === "renew" && $("#drawer").hidden) render(); } else toast("تعذّر التسجيل، حاول مرة أخرى"); }
document.addEventListener("click", ev => { const t = ev.target.closest("button"); if (!t || S.view !== "renew") return; const D = t.dataset;
  if (D.rttab) { S.rtTab = D.rttab; return render(); }
  if (D.rtsend) return rtSend(D.rtsend); if (D.rtdone) return rtSend(D.rtdone, false, true); if (D.rtcopy) return rtSend(D.rtcopy, true); });

/* v91 — التفويض بضغطة: أول ما يفتح الموظف النظام وعنده تفويض يطلع له نموذج التصريح معبّأ مباشرة، يراجع ويضغط إصدار */
(() => { const seen = (id) => { try { return sessionStorage.getItem("pg-auto-" + id); } catch (_) { return "1"; } }, mark = (id) => { try { sessionStorage.setItem("pg-auto-" + id, "1"); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } };
  setInterval(() => { try { if (S.admin || !S.me?.id || !$("#drawer")?.hidden || document.hidden || typeof myGrants !== "function") return; const g = myGrants().find(x => !x.permit_id && !seen(x.id)); if (!g) return; mark(g.id); toast("فوّضك رئيس القسم بإصدار تصريح، البيانات جاهزة"); grantUse(g.id); } catch (e) { logErr("add66:57", e); } }, 4000); })();

/* v92 — الربط التلقائي: أي بيانات تدخل تُربط ببعضها بدون طلب (للمدير ورئيس القسم): الجالية من الموافقة أو من محاضرها، الموافقة من أنشطتها، والتصريح بنشاطه.
   v708: العمل يُحسب محليًا أولًا، والقفل الخادمي (job_lease) يُطلب حين يوجد ما يُربط فقط: كانت كل نافذة مفتوحة تطلبه كل 30 ثانية (7 آلاف طلب يوميًا بلا عمل) */
function autoLinkPlan(){ const one = t => String(t || "").split(" / ")[0].replace(/\s+/g, " ").trim(), nk = t => String(t || "").replace(/\s+/g, " ").trim();
  const A = [...S.acts].map(([id, a]) => ({ ...a, id })), commOf = new Map(), byDoc = new Map(), commAdd = (m, k, v) => (m.get(k) || m.set(k, new Set()).get(k)).add(v), only = s => s && s.size === 1 ? [...s][0] : "";
  for (const a of A) if (a.comm) { if (one(a.lect)) commAdd(commOf, one(a.lect), a.comm); if (a.doc) commAdd(byDoc, a.doc, a.comm); }
  const acts = A.filter(a => !a.comm && a.id).map(a => ({ id:a.id, comm:docBy[a.doc]?.comm || only(commOf.get(one(a.lect))) })).filter(x => x.comm);
  const docs = S.docs.filter(d => !d.comm && only(byDoc.get(d.no))).map(d => ({ no:d.no, comm:only(byDoc.get(d.no)) }));
  const used = new Set(S.permits.filter(p => !p.revoked && p.act_id).map(p => p.act_id)), permits = [];
  for (const p of S.permits) { if (p.revoked || p.act_id) continue; const sh = nk(String(p.data?.sheikh || "").split("  -  ")[0]), mo = nk(String(p.data?.mosque || "").split("،")[0]);
    const m = S.E.filter(e => !used.has(e.id) && !["ملغى", "مكتمل"].includes(e.status) && nk(one(e.lect)) === sh && e.mosName && (mo === nk(e.mosName) || mo === nk(e.mosName.replace(/^مسجد /, ""))));
    if (m.length === 1) { used.add(m[0].id); permits.push({ p, act:m[0].id }); } }
  /* v710: درس جُدّد وصدر تصريحه من الموافقة الجديدة: ينتقل إليها يوم تنتهي القديمة، وإلا ظهر «منتهيًا» وتصريحه ساري.
     لا ينتقل إلا إذا طابقت نهاية الموافقة المسجلة نهاية التصريح (كتاب إضافة محاضر مثلًا ليس تجديدًا)،
     ولا ينتقل وللدرس تصريح آخر ساري: مزامنة القاعدة تمدّد التصريح الساري القديم إلى نهاية الموافقة الجديدة */
  const sameEnd = (a, b) => a && b && Math.abs(diffDays(a, b)) <= 1, rolls = A.filter(a => a.status === "مجدول" && docBy[a.doc]?.end && docBy[a.doc].end < TODAY).map(a => {
    const L = S.permits.filter(p => p.act_id === a.id && !p.revoked && p.until >= TODAY), to = [...new Set(L.map(p => p.data?.book?.no || ""))], d = to.length === 1 && to[0] !== a.doc && docBy[to[0]];
    return { id:a.id, from:a.doc, to:d && d.start && d.start <= TODAY && L.every(p => sameEnd(p.until, d.end)) ? d.no : "" }; }).filter(x => x.to);
  return { acts, docs, permits, rolls }; }
const autoLinkRun = (() => { let busy = false; const tried = new Set();
  return async function(){ if (busy || !S.admin || !S.acts || !S.permits) return; const P = autoLinkPlan(), W = { acts:P.acts.filter(x => !tried.has("a" + x.id)), docs:P.docs.filter(x => !tried.has("d" + x.no)), permits:P.permits.filter(x => !tried.has("p" + x.p.id)), rolls:P.rolls.filter(x => !tried.has("r" + x.id + x.to)) };
    if (!W.acts.length && !W.docs.length && !W.permits.length && !W.rolls.length) return; busy = true; const done = []; let lerr = null;   /* البند نفسه لا يُحاوَل مرتين في الجلسة: ما رُفض يبقى لمراجعة الموظف */
    try { if (!(await jobLease("auto_link", 120))) return; W.acts.forEach(x => tried.add("a" + x.id)); W.docs.forEach(x => tried.add("d" + x.no)); W.permits.forEach(x => tried.add("p" + x.p.id)); W.rolls.forEach(x => tried.add("r" + x.id + x.to));
      try {
        for (const a of W.acts) { const { data:r } = await sb.from("acts").select("data").eq("id", a.id).maybeSingle(); if (!r || r.data?.comm) continue; const { error } = await sb.from("acts").update({ data:{ ...r.data, comm:a.comm } }).eq("id", a.id); if (!error) done.push("نشاط " + a.id); }
        if (W.docs.length) { const by = new Map(W.docs.map(d => [d.no, d.comm])); await T.ref("docs", S.docs.map(d => !d.comm && by.has(d.no) ? { ...d, comm:by.get(d.no) } : d)); done.push("موافقات"); }
        for (const { p, act } of W.permits) { const { error } = await sb.from("permits").update({ act_id:act }).eq("id", p.id); if (!error) { p.act_id = act; done.push("تصريح " + p.no); } }
        for (const x of W.rolls) { const { data:r } = await sb.from("acts").select("data").eq("id", x.id).maybeSingle(); if (!r || r.data?.doc !== x.from) continue; const end = r.data.end && r.data.end <= docBy[x.from].end ? "" : r.data.end || "", start = r.data.start && r.data.start < docBy[x.to].start ? "" : r.data.start || "";
          const { error } = await sb.from("acts").update({ data:{ ...r.data, doc:x.to, doc_prev:x.from, start, end } }).eq("id", x.id).eq("data->>doc", x.from); if (!error) done.push("تجديد " + x.id); }
      } catch (e) { lerr = e; logErr("auto_link", e); } finally { jobDone("auto_link", done.length, lerr); } } finally { busy = false; }
    if (done.length) { try { toast(`ربط تلقائي: ${arCount(done.length, "عنصر")}`); } catch (_) { /* لا يُسجَّل فشل الإبلاغ نفسه حتى لا يتكرر */ } } };
})();
setInterval(() => { try { autoLinkRun(); } catch (e) { logErr("add66:78", e); } }, 30000); setTimeout(() => { try { autoLinkRun(); } catch (e) { logErr("add66:78", e); } }, 9000);

/* v93 — الكتب المرسلة تلقائيًا لوثيقة: تنبيه في الأولويات ما دام فيها شيء بانتظار الحفظ */
hookOn("priorities", P0 => { const P = P0; const n = (S.wqOut || []).filter(o => o.status === "pending" || o.status === "working").length; if (S.canWrite && n) P.push({ w:80, k:"gold", t:`${arCount(n, "كتاب")} بانتظار الحفظ التلقائي في وثيقة`, s:"اتركه ليكمل أو ألغِ إرساله", act:{ go:"watheqa", l:"عرض" } }); return P.sort((a, b) => b.w - a.w); }, "add66:_prio93");

/* v94 — صفحة المساجد: ترقيم تسلسلي للصفوف المعروضة (لا رقم المسجد في الكشف، حتى يطابق آخر رقم العدد) + فلتر نوع النشاط (درس، دورة، محاضرة، خطبة، تحفيظ) */
const MQ_TYPES = [["", "كل الأنواع"], ["درس", "درس ديني"], ["دورة", "دورة علمية"], ["محاضرة", "محاضرة"], ["خطبة", "خطبة جمعة"], ["تحفيظ", "حلقات تحفيظ"]];
/* صفحة المساجد على مراحل: mosTable (الجدول) ← mosKind (النوع والمنسق والمكافآت) ← mosTabs (اللسانان) ← vMosques (البطاقات) */
function mosTable(){ const f = S.f, q = nkey(f.mq || ""), ty = f.mtype || ""; const cnt = {}, byT = {};
  S.E.forEach(e => { if (!e.mosque) return; cnt[e.mosque] = (cnt[e.mosque] || 0) + 1; const t = String(e.type || "") + " " + String(e.title || ""); (byT[e.mosque] = byT[e.mosque] || []).push(t); });
  const khM = new Set([...S.khatibs.values()].map(k => nkey(String(k.mosque || "").replace(/^مسجد\s+/, ""))));
  const khL = typeof mosLink === "function" ? mosLink().ids : null; /* مساجد الخطب من ربط الخطباء بالكشف نفسه (mosLink)، حتى يطابق عدد «مساجد الجاليات» */
  const has = m => !ty ? true : ty === "خطبة" ? (khL ? khL.has(m.id) : khM.has(nkey(m.name))) : (byT[m.id] || []).some(t => t.includes(ty));
  const num = m => +(String(m.id).match(/\d+/) || [0])[0];
  const rows = S.mosques.filter(m => (!f.mgov || m.gov === f.mgov) && (!q || qhas(m.name + m.area, q)) && has(m)).sort((a, b) => num(a) - num(b));
  return `<div class="toolbar"><div class="search"><svg><use href="#i-search"/></svg><input id="mq" class="f" placeholder="ابحث باسم المسجد أو المنطقة…" value="${esc(f.mq || "")}" data-fk="mq"></div>
    <select class="f" data-fk="mgov">${opts(GOVS, f.mgov, "كل المحافظات")}</select>
    <select class="f" data-fk="mtype">${MQ_TYPES.map(([v, l]) => `<option value="${v}"${v === ty ? " selected" : ""}>${l}</option>`).join("")}</select>${S.canWrite ? `<button class="btn btn-primary" data-new="mos"><svg width="16" height="16"><use href="#i-plus"/></svg>إضافة مسجد</button>` : ""}<span class="count">${arCount(rows.length, "مسجد")}</span></div>
  <div class="panel"><div class="table-wrap"><table><thead><tr><th>م</th><th>المسجد</th><th>المنطقة</th><th>المحافظة</th><th>الأنشطة</th></tr></thead><tbody>
  ${rows.map((m, i) => `<tr data-open="mos:${esc(m.id)}"><td class="n">${i + 1}</td><td>مسجد ${esc(m.name)}</td><td>${esc(m.area)}</td><td>${esc(m.gov || "—")}</td><td class="num">${cnt[m.id] || ""}</td></tr>`).join("")}</tbody></table></div></div>`; }

/* v95 — بوابة تدقيق التصريح: التاريخ والوقت لازم يكونوا منطقيين قبل الإصدار */
function pGate(){ const g = id => document.querySelector("#" + id)?.value || "", E = [], date = g("p-date"), dno = pDocNo(), doc = dno ? docBy[dno] : null;
  const on = [...document.querySelectorAll("#pd-days .pd-d.on")].map(b => +b.dataset.pdd), rep = g("p-rep") || "weekly", mode = g("p-pray");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(dOf(date))) return ["تاريخ الدرس غير صحيح"];
  const y = +date.slice(0, 4), cy = +TODAY.slice(0, 4); if (y < cy - 1 || y > cy + 1) E.push(`سنة التاريخ ${y} غير معقولة`);
  const diff = Math.round((dOf(date) - dOf(TODAY)) / 864e5);
  if (!doc && diff < -60) E.push(`التاريخ ${fmt(date)} قديم (قبل ${arCount(-diff, "يوم", { acc:1 })})`); if (diff > 400) E.push("التاريخ بعيد أكثر من سنة");
  if (rep !== "once" && on.length && !on.includes(dOf(date).getDay())) E.push(`${fmt(date)} يوم ${DAYS[dOf(date).getDay()]} وليس من أيام الدرس المختارة`);
  if (doc) { if (doc.start && date < doc.start) E.push(`التاريخ قبل بداية الموافقة ${dno} (${fmt(doc.start)})`); if (doc.end && date > doc.end) E.push(`الموافقة ${dno} انتهت ${fmt(doc.end)}، ولم تُسجَّل موافقة أحدث لهذا الدرس`); }
  if (g("p-date2") && g("p-date2") < date) E.push("نهاية التصريح قبل بدايته");
  if (mode === "clock") { const a = g("p-from"), b = g("p-to"); if (!a) E.push("وقت البداية ناقص"); else if (b && b <= a) E.push("وقت النهاية يجب أن يكون بعد البداية"); else if (a < "04:00" || (b || a) > "23:30") E.push("الوقت خارج ساعات الدروس المعتادة"); }
  if (g("p-pray") === "بعد صلاة الجمعة" && dOf(date).getDay() !== 5) E.push("«بعد صلاة الجمعة» والتاريخ ليس يوم جمعة");
  return E; }
hookOn("permitIssue:guard", () => { const E = pGate(); if (E.length) { if (!window.PBULK) toast("دقّق قبل الإصدار: " + E[0] + (E.length > 1 ? ` (+${E.length - 1})` : "")); return null; } }, "add66:gate");

/* v96: PDF لبيانات الطلب لإرفاقه بالكتاب الموجه لإدارة المساجد */
async function rqPdf(id){ const r = S.reqs.find(x => x.id === id); if (!r) return; const d = r.data || {}, acts = d.acts || [];
  const box = document.createElement("div"); box.dir = "rtl"; box.style.cssText = "position:fixed;left:-9999px;top:0;width:760px;background:#fff;color:#111;font-family:Tajawal,Cairo,Arial,sans-serif;padding:28px;line-height:1.8;font-size:14px";
  const row = (k, v) => v ? `<tr><td style="border:1px solid #999;padding:5px 8px;background:#e8f3ec;width:150px;font-weight:700">${k}</td><td style="border:1px solid #999;padding:5px 8px">${esc(v)}</td></tr>` : "";
  box.innerHTML = `<h2 style="text-align:center;color:#006C35;margin:0 0 4px">بيانات طلب نشاط</h2><div style="text-align:center;margin-bottom:12px">رقم الطلب ${esc(rqNo ? rqNo(r) : "")} · ${esc(fmt(d.date || (r.created_at || "").slice(0, 10)))}</div>
  <table style="width:100%;border-collapse:collapse;margin-bottom:14px">${row("الجهة الطالبة", d.org)}${row("الجالية", d.comm)}${row("المنسق", d.coord)}${row("الهاتف", d.phone)}${row("الموضوع", d.subj)}</table>
  ${acts.map((a, i) => `<table style="width:100%;border-collapse:collapse;margin-bottom:12px"><tr><td colspan="2" style="background:#006C35;color:#fff;padding:5px 8px;font-weight:700">النشاط ${i + 1}</td></tr>${row("النوع", a.type)}${row("عنوان الدرس", a.title)}${row("النبذة", a.summary)}${row("المسجد", a.mosRaw || a.mosque)}${row("المحافظة", a.gov)}${row("الأيام", (a.days || []).join("، "))}${row("الوقت", a.time)}${row("المحاضر", a.lect)}${row("اعتماد المحاضر", a.lectOk)}</table>`).join("")}
  ${d.notes ? `<p><b>ملاحظات:</b> ${esc(d.notes)}</p>` : ""}`;
  document.body.appendChild(box); toast("يجهّز PDF…");
  try { await loadScript("https://cdn.jsdelivr.net/npm/html2canvas-pro@1.5.8/dist/html2canvas-pro.min.js"); await loadScript("vendor/jspdf@2.5.1/jspdf.umd.min.js");
    const cv = await html2canvas(box, { scale:2, backgroundColor:"#ffffff", logging:false }); const { jsPDF } = window.jspdf; const pdf = new jsPDF({ unit:"mm", format:"a4", compress:true });
    const W = 210, H = 297, m = 8, pw = W - 2 * m, ph = cv.height * pw / cv.width, pageH = H - 2 * m; let y = 0;
    while (y < ph) { if (y) pdf.addPage(); const sh = Math.min(pageH, ph - y), c2 = document.createElement("canvas"); c2.width = cv.width; c2.height = Math.ceil(sh * cv.width / pw); c2.getContext("2d").drawImage(cv, 0, Math.floor(y * cv.width / pw), cv.width, c2.height, 0, 0, cv.width, c2.height); pdf.addImage(c2.toDataURL("image/jpeg", .92), "JPEG", m, m, pw, sh); y += pageH; }
    const f = new File([pdf.output("blob")], `Request-${String(r.no || id).replace(/[^A-Za-z0-9-]/g, "") || "req"}.pdf`, { type:"application/pdf" });
    const u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000); toast("تم تنزيل PDF الطلب");
  } catch (e) { toast("تعذر إنشاء PDF"); } finally { box.remove(); } }
reqFormHook(async function(id){ if (S.form?.id !== id) return; const f = $(".drawer-f"); if (f && !f.querySelector("[data-rqpdf]")) f.insertAdjacentHTML("afterbegin", `<button type="button" class="btn" data-rqpdf="${id}">${icon("i-doc")} تحميل PDF للطلب</button>`); });
document.addEventListener("click", ev => { const b = ev.target.closest("[data-rqpdf]"); if (b) { ev.preventDefault(); rqPdf(b.dataset.rqpdf); } });
