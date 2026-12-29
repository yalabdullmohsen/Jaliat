/* ================= v83: flexible permit schedule — time optional (prayer / exact hours / none), monthly rules, notes ================= */
const isTouch = () => matchMedia("(pointer:coarse)").matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
const PREP = [["weekly", "كل أسبوع"], ["n1", "الأسبوع الأول من كل شهر"], ["n2", "الأسبوع الثاني من كل شهر"], ["n3", "الأسبوع الثالث من كل شهر"], ["n4", "الأسبوع الرابع من كل شهر"], ["last", "الأسبوع الأخير من كل شهر"], ["start", "بداية كل شهر (أول 7 أيام)"], ["once", "مرة واحدة (تاريخ الدرس فقط)"], ["free", "حسب الملاحظات"]];
const PORD = { n1:"أول", n2:"ثاني", n3:"ثالث", n4:"رابع", last:"آخر" };
const PNTH = { n1:1, n2:2, n3:3, n4:4, last:-1, start:0 };
hookOn("permitForm", (_r, preset, grant) => { if (S.form?.kind !== "permit") return;
  const s = $("#p-pray"); if (s && !s.querySelector('[value="none"]')) { s.insertAdjacentHTML("afterbegin", `<option value="none">بدون وقت محدد</option><option value="clock">وقت محدد بالساعة</option>`); if (preset?.time_mode) s.value = preset.time_mode; else if (!preset?.prayer && !(preset?.act_id && S.byId?.get(preset.act_id)?.time)) s.value = "none"; }
  const dw = $("#pd-days")?.closest(".fld"); const lab = dw?.querySelector("label .s"); if (lab) lab.textContent = "(اختياري — بدونها يصلح أي يوم)";
  dw?.insertAdjacentHTML("beforebegin", fld("p-rep", "التكرار (اختياري)", `<select class="f" id="p-rep">${PREP.map(([k, l]) => `<option value="${k}"${k === (preset?.rep || "weekly") ? " selected" : ""}>${l}</option>`).join("")}</select>`));
  const g = $("#p-date")?.closest(".g3,.g2"), rw = $("#p-rep")?.closest(".fld"), dw2 = $("#pd-days")?.closest(".fld");
  if (g && rw) { g.insertAdjacentHTML("afterend", `<div class="p-sched"></div>`); const box = g.nextElementSibling; box.append(rw); if (dw2) box.append(dw2); }
  pTimeSync();
  if (!grant && !$("#p-act")) {
  const at = $("#p-sheikh")?.closest(".fld"); at?.insertAdjacentHTML("beforebegin", pActBox());
  const e = preset?.act_id ? S.E.find(x => x.id === preset.act_id) : null; if (e && !preset._edit) { $("#p-act").value = pActLabel(e); pUse(e); } }
  pRangeAdd(); const u = grant?.preset?.until || preset?.until; if (u && $("#p-date2")) $("#p-date2").value = u; }, "add63:permitForm");
function pTimeSync(){ const m = $("#p-pray")?.value, clock = m === "clock"; const fw = $("#p-from")?.closest(".fld"), tw = $("#p-to")?.closest(".fld"); if (fw) fw.hidden = !clock; if (tw) tw.hidden = !clock; }
document.addEventListener("change", ev => { if (ev.target.id === "p-pray") pTimeSync(); });
function pRepText(rep, days, date){ const dn = days.length && days.length < 7 ? days.map(x => DAYS[x].replace(/^ال/, "")).join(" و") : "";
  if (rep === "weekly") return days.length ? pdText(days) : ""; if (PORD[rep]) return dn ? `${PORD[rep]} ${dn} من كل شهر` : `${PREP.find(x => x[0] === rep)[1]}`;
  if (rep === "start") return dn ? `${dn} في بداية كل شهر` : "بداية كل شهر"; if (rep === "once") return `مرة واحدة ${fmt(date)}`; return ""; }
/* نهاية التصريح: مدة لها نهاية ثابتة (نهاية الموافقة أو «إلى») لا تتحرك بتغيير تاريخ البداية، ولا يتجاوز التصريح نهاية موافقته (أمر يوسف 21/12/2026) */
const durEnd = (k, from) => k[3] || addDays(from, k[2] - 1);
const pDocNo = () => S.form?.doc || (S.form?.act ? S.byId?.get?.(S.form.act)?.doc : "") || "";
const pCap = u => { const d = docBy[pDocNo()], from = $("#p-date")?.value || TODAY; return d?.end && d.end >= from && u > d.end ? d.end : u; };
/* الإصدار: الحرّاس (permitIssue:guard) من الأحدث إلى الأقدم وأول من يعيد قيمة يوقفه، ثم الحفظ، ثم permitIssue:done إن صدر تصريح جديد */
async function permitIssue(){ const n0 = S.permits.length, nd = S.form?.newDoc; if (hookFirst("permitIssue:guard") !== undefined) return null;
  const r = window.PBULK ? await permitIssue0() : await saveOnce(S.form, permitIssue0); if (S.permits.length > n0) await hookSeq("permitIssue:done", nd); return r; }
/* تصريح ثانٍ لا يضيف شيئًا: الدرس والمحاضر والمسجد والأيام نفسها، ومدته داخل مدة تصريح ساري، ووقته وقته كاملًا أو تُرك فارغًا (واقعة 28/12/2026).
   ما يضيف وقتًا أو مدة أو يومًا يصدر. والاسم نفسه في منطقتين مسجدان، إلا إن كان النشاط واحدًا */
const pSame = (a, b) => [a, b].map(t => String(t || "").replace(/\s+/g, " ").trim()).reduce((x, y) => x === y), pMos1 = x => String(x?.mosque || "").split("،")[0];
const pCovered = (list, d, until, act) => { const D = d.days || [], bare = x => pMos1(x).replace(/\([^)]*\)/g, ""), free = !d.t_from && !d.prayer;
  return D.length ? list.find(({ revoked, act_id, until:u, data:x }) => !revoked && x && pSame(x.sheikh, d.sheikh) && (act && act_id === act ? pSame(bare(x), bare(d)) : pSame(x.mosque, d.mosque))
    && x.date <= d.date && u >= until && (x.rep || "weekly") === (d.rep || "weekly") && (d.rep !== "free" || pSame(x.note, d.note)) && D.every(k => (x.days || []).includes(k)) && (free || (pSame(x.t_from, d.t_from) && pSame(x.t_to, d.t_to) && pSame(x.prayer, d.prayer) && (x.t_from || x.prayer || pSame(x.time, d.time))))) : undefined; };
async function permitIssue0(){ const F = S.form, v = id => $("#" + id)?.value.trim() || "", days = typeof pdGet === "function" ? pdGet() : [];
  if (!v("p-sheikh") || !v("p-mosque") || !v("p-date")) return toast("أكمل اسم المحاضر والمسجد والتاريخ");
  const mode = v("p-pray"), rep = v("p-rep") || "weekly", prayer = PRAYERS.includes(mode) ? mode : "";
  if (prayer === "بعد صلاة الجمعة" && days.length && !days.every(x => x === 5)) return toast("«بعد صلاة الجمعة» يكون يوم الجمعة فقط");
  if (mode === "clock" && !v("p-from")) return toast("اكتب وقت البداية، أو اختر «بدون وقت محدد»");
  const tTxt = mode === "clock" ? `من ${t12(v("p-from"))}${v("p-to") ? " إلى " + t12(v("p-to")) : ""}` : prayer;
  const time = [pRepText(rep, days, v("p-date")), tTxt].filter(Boolean).join("، ") || (v("p-note") ? "حسب الملاحظات" : "");
  const dur = DUR.find(x => x[0] === v("p-dur")) || DUR.find(x => x[0] === "180") || DUR[0]; const until = rep === "once" ? v("p-date") : pCap(durEnd(dur, v("p-date")));
  const data = { sheikh:v("p-sheikh"), mosque:v("p-mosque"), topic:v("p-topic"), lang:v("p-lang"), date:v("p-date"), t_from:mode === "clock" ? v("p-from") : "", t_to:mode === "clock" ? v("p-to") : "",
    time_mode:mode, prayer, days, rep, ...(rep in PNTH ? { nth:PNTH[rep] } : {}), ...(rep === "once" ? { once:true } : {}), time, dur:rep === "once" ? `يوم ${permitKind({ act_id:S.form?.act }).noun} فقط` : dur[1], kind:permitKind({ act_id:S.form?.act }).type, head:v("p-head"), note:v("p-note"), ...pBookD() };
  if (S.form?.edit) { if (!S.admin) return toast("تعديل التصريح لرئيس القسم أو مدير النظام"); const eid = S.form.edit; let er; try { er = await T.save("permits", eid, T.base("permits", eid), { ...T.base("permits", eid), ...data }, { until }, { until:T.row("permits", eid)?.until }); } catch (e) { return writeFail(e); }
    const mine = closeForm(F); toast(`تعدّل التصريح ${er.no}، نفس الرقم والباركود`); render(); return mine ? permitView(er.id) : null; }
  { const dup = S.permits.find(x => !x.revoked && pSame(x.data?.sheikh, data.sheikh) && pSame(pMos1(x.data), pMos1(data)) && x.data?.date === data.date && pSame(x.data?.time, data.time));
    if (dup) { if (window.PBULK) window.PBULK.why = `له تصريح مطابق (${dup.no})`; else { toast(`يوجد تصريح مطابق تمامًا (${dup.no})، ما يتكرر`); render(); } return null; }
    const cov = pCovered(S.permits, data, until, F?.act); if (cov) { const why = `له تصريح ساري يغطي المدة نفسها (${cov.no})`; if (window.PBULK) window.PBULK.why = why; else toast(`هذا الدرس ${why}. ${S.admin ? "لتغيير بياناته عدّله أو ألغه" : "لتغيير بياناته اطلب من رئيس القسم"}`); return null; } }
  const { data:row, error } = await insNew("permits", { id:formId(F), data, until, act_id:F?.act || "", ...(F?.grant ? { grant_id:F.grant } : {}) }); if (error) return writeFail(error);
  S.permits = [row, ...S.permits.filter(x => x.id !== row.id)]; if (row.grant_id) { const g = S.grants.find(x => x.id === row.grant_id); if (g) g.permit_id = row.id; } if (window.PBULK) { window.PBULK.push(row); return row; } const mine = closeForm(F); toast(`صدر التصريح ${row.no}`); render(); if (mine) permitView(row.id); }
/* the delegation form (head of section) gets the same flexible schedule; the employee's permit inherits it */
function grantForm83(preset){ const fw = $("#p-from")?.closest(".fld"); if (!fw || $("#p-pray")) return;
  const act = preset?.act_id ? S.byId?.get(preset.act_id) : null, cur = prayerOf(preset?.prayer || act?.time || "") || "none";
  let days = preset?.days || (act ? (act.daily ? [...PD_ALL] : act.days || []) : []);
  const g = $("#p-date").closest(".g3,.g2");
  g.insertAdjacentHTML("afterend", `<div class="p-sched">
    ${fld("p-pray", "الوقت", `<select class="f" id="p-pray"><option value="none">بدون وقت محدد</option><option value="clock">وقت محدد بالساعة</option>${PRAYERS.map(p => `<option${p === cur ? " selected" : ""}>${p}</option>`).join("")}</select>`)}
    ${fld("p-rep", "التكرار (اختياري)", `<select class="f" id="p-rep">${PREP.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select>`)}
    <div class="fld"><label>أيام الدرس <span class="s">(اختياري — بدونها يصلح أي يوم)</span></label><div class="pd-days" id="pd-days">${pdBtns(days)}</div></div></div>`);
  if (cur === "none") $("#p-pray").value = "none"; pTimeSync(); }
async function grantSave(){ const F = S.form; return saveOnce(F, () => grantSave0(F)); }
async function grantSave0(F){ { const e = $("#p-date2")?.value, d = $("#p-date")?.value; if (e && d) { if (e < d) return toast("تاريخ «إلى» قبل تاريخ «من»");
    const n = Math.round((dOf(e) - dOf(d)) / 864e5) + 1, k = "rng" + e; if (!DUR.find(x => x[0] === k)) DUR.push([k, `حتى ${fmt(e)}`, n, e]); const sel = $("#p-dur"); if (sel && !sel.querySelector(`[value="${k}"]`)) sel.insertAdjacentHTML("beforeend", `<option value="${k}">حتى ${fmt(e)}</option>`); if (sel) sel.value = k; } }
  const v = id => $("#" + id)?.value.trim() || "", days = pdGet();
  if (!v("g-to") || !v("p-sheikh") || !v("p-mosque") || !v("p-date")) return toast("اختر الموظف وأكمل اسم المحاضر والمسجد والتاريخ");
  if (!sane(v("p-sheikh")) || HDR_GLUE.test(v("p-mosque"))) return toast("اسم المحاضر أو المسجد رأس جدول وليس اسمًا، صحّحه قبل الإرسال");
  const mode = v("p-pray") || "none", rep = v("p-rep") || "weekly", prayer = PRAYERS.includes(mode) ? mode : "";
  const dur = DUR.find(x => x[0] === v("p-dur")) || DUR[0];
  const preset = { sheikh:v("p-sheikh"), mosque:v("p-mosque"), topic:v("p-topic"), lang:v("p-lang"), date:v("p-date"), t_from:mode === "clock" ? v("p-from") : "", t_to:mode === "clock" ? v("p-to") : "",
    time_mode:mode, prayer, rep, days, dur:dur[0], until:pCap(durEnd(dur, v("p-date"))), head:permitHead(), act_id:S.form?.act || "", note:v("g-note") };
  const when = [pRepText(rep, days, preset.date), mode === "clock" && preset.t_from ? `من ${t12(preset.t_from)}${preset.t_to ? " إلى " + t12(preset.t_to) : ""}` : prayer].filter(Boolean).join("، ");
  const { data:g, error } = await sb.from("permit_grants").insert({ grantee:v("g-to"), preset, source:S.form?.src || "", note:v("g-note"), expires:addDays(v("p-date"), 3) }).select().single(); if (error) return writeFail(error);
  const { data:t, error:e2 } = await sb.from("tasks").insert({ title:`إصدار ${permitKind(preset?.act_id ? { act_id:preset.act_id } : null).title}، ${preset.sheikh}`, details:`${preset.mosque}\nتاريخ الدرس: ${fmt(preset.date)}${when ? "\nالموعد: " + when : ""}${g.note ? "\nملاحظات: " + g.note : ""}\nصلاحيتك على هذا التصريح فقط.`, assignee:g.grantee, due:preset.date, prio:"عالية", link:`#pgrant:${g.id}` }).select().single();
  if (!e2 && t) { await sb.from("permit_grants").update({ task_id:t.id }).eq("id", g.id); g.task_id = t.id; S.tasks = [t, ...S.tasks]; }
  S.grants = [g, ...S.grants.filter(x => x.id !== g.id)]; closeForm(F); render(); toast(`فُوِّض ${pname(g.grantee)} بإصدار التصريح ووصله إشعار`); }
/* auto-fill: pick the activity (or its approval) and every field is filled — the head only reviews and issues/sends */
const pActLabel = e => `#${e.n} · ${e.lect || "—"} · ${e.mosName || ""}${e.area ? "، " + e.area : ""} · ${daysText(e) || ""} ${e.time || ""}${e.doc ? " · موافقة " + e.doc : ""}`;

function pActBox(){ const L = S.E.filter(e => !["ملغى", "مكتمل"].includes(e.status)).sort((a, b) => (b.n || 0) - (a.n || 0));
  return `<div class="p-auto">${fld("p-act", "" + ei("spark") + "اكتب رقم الكتاب أو اختر النشاط، وتُملأ البيانات تلقائيًا", `<input class="f" id="p-act" list="p-acts" placeholder="اكتب رقم الكتاب (مثل 2610-6416) أو اسم المحاضر أو المسجد…"><datalist id="p-acts">${L.slice(0, 600).map(e => `<option value="${esc(pActLabel(e))}">`).join("")}</datalist>`)}<span class="hint">بعد التعبئة راجع البيانات وعدّل ما يلزم، ثم ${S.form?.kind === "permit" ? "«إصدار التصريح»" : "«تفويض وإرسال المهمة»"}.</span></div>`; }
const pMos = (name, area, gov) => [name, area, gov ? (/^محافظة/.test(gov) ? gov : "محافظة " + gov) : ""].filter((x, i, a) => x && a.indexOf(x) === i).join("، ");
function pFill0(e){ if (!e) return; const set = (id, v) => { const x = $("#" + id); if (x && v != null && !x.readOnly) x.value = v; };
  const dno = S.form?.doc || e.doc, doc = docBy[dno], comm = S.comms.find(c => c.name === e.comm);
  set("p-sheikh", (e.lect || "").split(" / ").filter(Boolean).join(" و ")); set("p-mosque", e.mosName ? pMos(e.mosName, e.area, e.gov) : (e.mosRaw || ""));
  set("p-lang", e.lang || (comm?.lang && !/متعدد/.test(comm.lang) ? comm.lang : "")); set("p-topic", e.title && e.title !== e.type ? e.title : (e.type || ""));
  const days = e.daily ? [...PD_ALL] : (e.days || []); document.querySelectorAll("#pd-days .pd-d").forEach(b => b.classList.toggle("on", days.includes(+b.dataset.pdd)));
  const pr = prayerOf(e.time) || letterTime(e); const s = $("#p-pray"); if (s) { s.value = pr || "none"; pTimeSync(); }
  set("p-rep", e.rep || "weekly");
  let d0 = doc?.start > TODAY ? doc.start : TODAY; for (let i = 0; i < 7 && days.length && !days.includes(dOf(d0).getDay()); i++) d0 = addDays(d0, 1); set("p-date", d0);
  pDurDoc(doc);
  const note = [dno ? `موافقة ${dno}${doc?.end ? " سارية حتى " + fmt(doc.end) : ""}` : "", e.notes && !/⚠/.test(e.notes) ? e.notes : ""].filter(Boolean).join(" · "); // emoji-ok: بيانات/نص رسالة لا عرض
  set($("#g-note") ? "g-note" : "p-note", note);
  if (S.form) S.form.act = e.id; pRangeSync(); }
/* v692 (أمر يوسف 23/12/2026: تصريح نهايته قبل بدايته): النشاط الذي انتهت موافقته ووصلت موافقة تجديده يُصدر على الموافقة الجديدة، وبيومه ووقته في كتابها */
const pIshaBad = (w, time) => WC.isha(w?.body0 ?? w?.body) && AP_ISHA.test(time || "");
const pRowOf = (e, w) => (wtRead(w)?.rows || []).find(x => WC.match(x, [pMini(e)], DAYS));
function pNewer(e){ const d = e?.doc && docBy[e.doc]; if (!e?.doc || (d && (!d.end || d.end >= TODAY))) return null;
  return S.wq.filter(w => wqDir(w) === "out" && !wqParent(w) && pRenOf(w) === e.doc && ok443(w) && !pIshaBad(ok443(w), e.time) && (pRowOf(e, w) || apRuling(e, w)?.k === "ok")).sort((a, b) => wqDate(b).localeCompare(wqDate(a)))[0] || null; }
const pMini = e => ({ id:e.id, n:e.n, lect:e.lect, mosName:e.mosName, area:e.area, days:e.daily ? PD_ALL : e.days || [], time:e.time });
function pUse(e, w, row){ const top = w || pNewer(e); if (top) { pFind(top.no); $("#p-act-pick")?.remove(); }
  const r = row || (top && pRowOf(e, top)), d = r ? WC.days(r.day, DAYS) : []; pFill(r ? { ...e, days:d.length ? d : e.days, daily:d.length ? false : e.daily, time:r.time || e.time } : e); }
function pDurDoc0(doc){ const sel = $("#p-dur"); if (!sel) return; const from = $("#p-date")?.value || TODAY;
  if (doc?.end && doc.end >= from) { const n = Math.round((dOf(doc.end) - dOf(from)) / 864e5) + 1, k = "doc" + doc.end; if (!DUR.find(x => x[0] === k)) DUR.push([k, `حتى نهاية الموافقة ${fmt(doc.end)}`, n, doc.end]);
    if (!sel.querySelector(`[value="${k}"]`)) sel.insertAdjacentHTML("beforeend", `<option value="${k}">حتى نهاية الموافقة ${fmt(doc.end)}</option>`); sel.value = k; }
  else sel.value = "180"; }
const pNo = s => { const m = String(s || "").match(/(\d{4})\s*[-ـ–]+\s*(\d{4})/); if (!m) return ""; return +m[1] < +m[2] && m[2].startsWith("26") ? `${m[2]}-${m[1]}` : `${m[1]}-${m[2]}`; };
function pPick(L, title){ $("#p-act-pick")?.remove(); $("#p-act")?.closest(".fld")?.insertAdjacentHTML("afterend", `<div id="p-act-pick" class="p-pick"><span class="s">${esc(title)}</span>${L.map(x => `<button type="button" class="chip t1" data-pfill="${esc(x.k)}">${esc(x.l)}</button>`).join("")}</div>`); }
const PPLAN = new Map();
function pFillPlan(a, w){ if (!a) return; const m = mosBy[a.mosque]; const fake = { id:"", n:0, lect:a.lect, mosName:m ? "مسجد " + m.name : "", area:m?.area || "", gov:m?.gov || "", mosRaw:a.mosRaw, days:a.days || [], daily:a.daily, time:a.time, type:a.type, title:a.title, comm:a.comm, doc:docBy[w.no] ? w.no : "", notes:"" };
  pFill(fake); if (S.form) S.form.act = ""; const nt = $("#g-note") ? "g-note" : "p-note"; const x = $("#" + nt); if (x && !x.value) x.value = `كتاب ${w.no}`; }
function pFindBase(v){ const val = String(v || "").trim(); if (!val) return;
  const byLabel = S.E.find(e => pActLabel(e) === val); if (byLabel) { $("#p-act-pick")?.remove(); return pFill(byLabel); }
  const n = val.match(/^#?(\d{1,4})$/); if (n) { const e = S.E.find(x => x.n === +n[1]); if (e) { $("#p-act-pick")?.remove(); return pFill(e); } }
  const no = pNo(val); if (!no) return;
  const w = S.wq.find(x => x.no === no), rel = new Set([no, w && wqParent(w)?.no, ...(w ? wqKids(w).map(k => k.no) : [])].filter(Boolean));
  /* كتاب التجديد يُربط بأنشطة الموافقة التي يجدّدها، والتصريح يأخذ مدة الموافقة الجديدة */
  const top = w ? (wqParent(w) || w) : null, ren = top ? pNo(((`${top.subj || ""} ${top.body || ""}`).match(/تجديد[^0-9]{0,40}(\d{4}\s*[-ـ–]\s*\d{4})/) || [])[1]) : "";
  if (ren) rel.add(ren); if (S.form) { const dn = docBy[no] ? no : top && docBy[top.no] ? top.no : top ? wqRegNo(top) : ""; S.form.doc = dn; if (dn) S.form.book = { no:dn, to:docBy[dn].end || "", req:dn, date:docBy[dn].date || "" }; }
  /* ما استثنته الجهة لا يُعبَّأ ولا يُعرض للاختيار، ويُقال سببه */
  const cuts = (PAU.L || []).filter(x => pauIsCut(x) && (x.letter_no === no || x.letter_no === top?.no)), cutRows = top && cuts.length ? wqRowActs(top).filter((_, i) => cuts.some(c => c.detail.row === i + 1)) : [];
  const pCutRow = a => cutRows.some(r => nkey(r.lect) === nkey(a.lect) && WC.norm(r.time) === WC.norm(a.time) && (!(a.days || []).length || !r.days.length || r.days.some(d => a.days.includes(d))));
  $("#p-act-cut")?.remove(); if (cuts.length) $("#p-act")?.closest(".fld")?.insertAdjacentHTML("afterend", `<div id="p-act-cut" class="check warn"><b>${esc(cuts.length === 1 ? "استثنت الجهة درسًا من هذا الكتاب" : `استثنت الجهة ${arCount(cuts.length, "درس")} من هذا الكتاب`)}</b>${cuts.map(c => `<span>${esc([c.detail.lect || "الدرس " + c.detail.row, pauWhy(c)].filter(Boolean).join(": "))}</span>`).join("")}</div>`);
  const all = S.E.filter(e => rel.has(e.doc) && !["ملغى", "مكتمل"].includes(e.status)), L = all.filter(e => !cuts.some(c => c.act_id === e.id));
  if (all.length && !L.length) { $("#p-act-pick")?.remove(); return toast("استثنت الجهة كل أنشطة هذا الكتاب"); }
  if (L.length === 1) { $("#p-act-pick")?.remove(); return pFill(L[0]); }
  if (L.length > 1) { pFill(L[0]); return pPick(L.map(e => ({ k:"a:" + e.id, l:`${e.lect || "—"} · ${e.mosName || ""} · ${daysText(e) || ""} ${e.time || ""}` })), `الكتاب ${no} فيه ${arCount(L.length, "نشاط")}، مُلئت بيانات الأول، واختر غيره إن أردت:`); }
  const src = w ? [wqParent(w), w].filter(Boolean) : []; for (const x of src) { let P = null; try { P = wqPlan(x); } catch (e) { logErr("add63:92", e); } if (P?.acts?.length && cutRows.length) P = { ...P, acts:P.acts.filter(a => !pCutRow(a)) }; if (P?.acts?.length) { PPLAN.set(x.no, { w:x, acts:P.acts });
      if (P.acts.length === 1) { $("#p-act-pick")?.remove(); return pFillPlan(P.acts[0], x); }
      pFillPlan(P.acts[0], x); return pPick(P.acts.map((a, i) => ({ k:`w:${x.no}:${i}`, l:`${a.lect || "—"} · ${mosBy[a.mosque]?.name || a.mosRaw || ""} · ${daysText(a) || ""} ${a.time || ""}` })), `من الكتاب ${x.no} مُلئت بيانات الأول، واختر غيره إن أردت:`); } }
  for (const x of src) { const R = wqRowActs(x).filter(a => !pCutRow(a)); if (!R.length) continue; PPLAN.set(x.no, { w:x, acts:R }); pFillPlan(R[0], x); if (R.length < 2) return $("#p-act-pick")?.remove();
    return pPick(R.map((a, i) => ({ k:`w:${x.no}:${i}`, l:`${a.lect} · ${a.mosRaw} · ${daysText(a) || ""} ${a.time}` })), `من الكتاب ${x.no} مُلئت بيانات الأول، واختر غيره إن أردت:`); }
  if (cutRows.length) return $("#p-act-pick")?.remove();
  if (w) return pFillLetter(w);
  toast("رقم الكتاب غير موجود في إنجاز"); }
/* دروس جدول الكتاب الواصل من وثيقة ملتصق الكلمات، بقارئ الجداول نفسه (WT) */
const pMosId = (name, area) => { const ar = String(area || "").replace(/\(?ق\s*\d+\)?/, ""), L = S.mosques.filter(m => [m.name, ...mosAka(m)].some(x => WC.sub(x, name)) && (!ar || !m.area || WC.sub(m.area, ar))), X = L.filter(m => nkey(m.name) === nkey(String(name).replace(/^مسجد\s+/, ""))); return (X.length === 1 ? X[0] : L.length === 1 ? L[0] : null)?.id || ""; };   // التعدد لا يُخمَّن
const wqRowActs = w => (wtRead(w)?.rows || []).map(r => ({ lect:r.lect, mosRaw:[r.mosque, r.area].filter(Boolean).join("، "), days:DAYS.map((d, i) => r.day.includes(d) ? i : -1).filter(i => i >= 0), time:r.time, type:r.prog, title:r.title || "", comm:wqComm(w) || "", mosque:pMosId(r.mosque, r.area) }));
/* الشيخ والمسجد من نص الكتاب: درس واحد في الجدول يُؤخذ منه، وعدة دروس لا يُخمَّن أيها، والنص بلا جدول يُقرأ بعبارته */
function wqLectMos(w){ const L = [wqParent(w), w].filter(Boolean); for (const x of L) { const R = wqRowActs(x); if (R.length) return R.length > 1 ? { lect:"", mos:"" } : { lect:R[0].lect, mos:"مسجد " + R[0].mosRaw }; }
  const t = L.map(x => x.body || "").join("\n"), lect = ((t.match(/(?:فضيلة\s*)?(?:الشيخ|الداعية|الدكتور)\s*\/?\s*([^\n،,.(]{4,40})/) || [])[1] || "").trim(), mos = ((t.match(/(مسجد\s*\/?\s*[^\n،,.(]{3,40})/) || [])[1] || "").trim();
  return { lect:sane(lect) ? lect : "", mos:HDR_GLUE.test(mos) ? "" : mos }; }
function pFillLetter(w){ const { lect, mos } = wqLectMos(w);
  const set = (id, v) => { const x = $("#" + id); if (x && v && !x.readOnly && !x.value) x.value = v; };
  set("p-sheikh", lect); set("p-mosque", mos); set("p-topic", permitTopic(w.subj) === "درس ديني" ? "" : w.subj); set($("#g-note") ? "g-note" : "p-note", `كتاب ${w.no}`);
  if (S.form) S.form.act = ""; toast(lect || mos ? "تعبّأت البيانات من نص الكتاب، راجعها وكمّل الناقص" : "الكتاب ما فيه اسم محاضر ولا مسجد واضح، كمّل يدويًا"); }
document.addEventListener("input", ev => { if (ev.target.id !== "p-act") return; clearTimeout(pFind._t); const v = ev.target.value; pFind._t = setTimeout(() => pFind(v), 350); });
document.addEventListener("click", ev => { const b = ev.target.closest("[data-pfill]"); if (!b) return; const k = b.dataset.pfill;
  if (k.startsWith("a:")) pFill(S.E.find(e => e.id === k.slice(2))); else { const [, no, i] = k.split(":"); const P = PPLAN.get(no); if (P) pFillPlan(P.acts[+i], P.w); } $("#p-act-pick")?.remove(); });
function grantForm84(preset){ if ($("#p-act")) return; const at = $("#p-sheikh")?.closest(".fld"); at?.insertAdjacentHTML("beforebegin", pActBox());
  const e = preset?.act_id ? S.E.find(x => x.id === preset.act_id) : null; if (e) { $("#p-act").value = pActLabel(e); pFill(e); } }

/* approvals → permits: the head sees every approved activity without a permit, and issues it himself or delegates it in one tap (all data prefilled) */
/* حالة الموافقة لكل نشاط، من كتابه في وثيقة: تمت الموافقة (مسجّلة في الوثائق، أو وصل كتاب موافقة، أو مكتوبة في الإجراءات) / لم تتم الموافقة (رفض) / لم تصل بعد */
const apprCtx = () => ({ reply:wqIndex(), by:new Map((S.wq || []).filter(w => w.no).map(w => [wqKeyNo(w.no), w])) });
/* موافقة جزئية: كتاب الموافقة يذكر في جدوله الأنشطة الموافَق عليها فقط. مثال حقيقي: طلبنا درسين يوم الجمعة في نفس المسجد (بعد المغرب وبعد العشاء) فجاء كتاب إدارة مساجد حولي بذكر «بعد المغرب» فقط، أي أن درس العشاء لم تتم الموافقة عليه.
   الفحص: نبحث عن اسم المسجد في نص كتاب الموافقة، وبعده مباشرة (حتى المسجد التالي أو 80 حرفًا) يجب أن يظهر اليوم والفترة نفسها. إن لم يُذكر المسجد إطلاقًا (موافقة عامة) فالنشاط موافَق عليه. */
const PRAY_KEYS = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء", "الضحى"], cmp = s => nkey(String(s || "")).replace(/\s+/g, "");
function apPartial(e, r){ const core = cmp(String(e.mosName || "").replace(/^\s*(مسجد|جامع)\s+/, "")); if (core.length < 4 || !r?.body) return null;
  const body = cmp(r.body), key = PRAY_KEYS.find(p => cmp(e.time).includes(cmp(p))), days = (e.days || []).map(d => cmp(DAYS[d])).filter(Boolean), seen = new Set(); let at = body.indexOf(core), found = false;
  if (at < 0) return null;
  for (; at >= 0; at = body.indexOf(core, at + 1)) { const start = at + core.length, nx = body.indexOf(core, start), w = body.slice(start, Math.min(start + 80, nx > 0 ? nx : 1e9)); found = true;
    PRAY_KEYS.forEach(p => { if (w.includes(cmp(p))) seen.add(p); });
    if ((!days.length || days.some(d => w.includes(d))) && (!key || w.includes(cmp(key)))) return null; }
  return found ? { no:r.no, seen:[...seen] } : null; }
const apNoLabel = p => `كتاب الموافقة ${p.no} ${p.seen.length ? "ذكر المسجد " + p.seen.map(x => "بعد " + x).join(" و") + " فقط" : "لم يذكر هذا الموعد"}`;
/* قاعدة الحكم: ردود الإدارة على الطلب تُقرأ بالترتيب والأحدث يغلب. الرفض الذي سببه «بعد صلاة العشاء» يسقط أنشطة العشاء وحدها، والموافقة تسقط ما لم يُذكر في جدولها (apPartial). مثال: لا مانع (-02) ثم عدم موافقة بسبب دروس بعد العشاء (-03): المغرب موافَق، العشاء غير موافَق. */
const AP_ISHA = /بعد\s*(?:صلاة\s*)?العشاء/;
function apRuling(e, w){ const kids = wqKids(w).filter(x => wqDir(x) === "in").sort((a, b) => (wqDate(a) + a.no).localeCompare(wqDate(b) + b.no)); let st = null;
  const cut = pauCut(w).find(x => x.act_id === e.id); if (cut) return { k:"no", partial:true, label:`كتاب الموافقة ${cut.reply_no}: ${cut.reason}`, r:kids.find(k => k.id === cut.reply_id) || kids[0] || w };
  for (const r of kids) { if (wqRes(r) === "no") { if (!AP_ISHA.test(r.body || "") || AP_ISHA.test(e.time || "")) st = { k:"no", r }; }
    else if (r.approval) { const p = apPartial(e, r); st = p ? { k:"no", partial:true, label:apNoLabel(p), r } : { k:"ok", r }; } }
  return st; }
function apprOf0(e, c){ if (!e.doc) return { k:"none", label:"بلا رقم كتاب" }; c = c || apprCtx(); const d = docBy[e.doc], w = c.by.get(wqKeyNo(e.doc));
  const fin = (ok, r) => { if (ok.k !== "ok") return ok; const p = apPartial(e, r || (w && wqDir(w) === "in" ? w : w && c.reply.get(w.id))); return p ? { k:"no", partial:true, label:apNoLabel(p) } : ok; };
  if (w && wqDir(w) === "out") { const g = apRuling(e, w); if (g) return g.k === "ok" ? { k:"ok", date:wqDate(g.r) || "", end:addMonths(wqDate(g.r) || TODAY, 6) } : g.partial ? g : { k:"no", label:"رفض كتاب " + (g.r.no || "") + (wqWhy(g.r) ? ": " + wqWhy(g.r) : "") }; }
  if (d) return fin({ k:"ok", date:d.date || d.start || "", end:d.end || "" });
  if (!w) return { k:"wait", label:"الكتاب غير موجود في وثيقة" };
  const mk = (r, dt) => fin({ k:"ok", date:wqDate(r || w) || dt || "", end:addMonths(wqDate(r || w) || TODAY, 6) }, r);
  const no = r => ({ k:"no", label:"رفض كتاب " + (r.no || "") + (wqWhy(r) ? ": " + wqWhy(r) : "") });
  if (wqDir(w) === "in") return wqRes(w) === "no" ? no(w) : w.approval ? mk(w) : { k:"wait", label:"لم تصل موافقة" };
  const st = wqState(w, c.reply); return st[1] === "ok" ? mk(st[2]) : st[1] === "bad" ? no(st[2] || w) : { k:"wait", label:st[0] }; }
/* JL-PERMIT-EPOCH: بداية احتساب التصاريح (settings.permit_epoch). كل ما يُبنى على موافقة قبلها لا يظهر كمطلوب أو ناقص؛ التصاريح الصادرة لا تُمس.
   بلا epoch يبقى السلوك القديم (آخر 45 يومًا). مصدر واحد: permitSince/permitFresh/permitDue. */
function permitSince(){ const s = String(S.permitEpoch || "").slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : addDays(TODAY, -45); }
function permitFresh(d){ return (d || "") >= permitSince(); }
function permitDue(e, c){ const a = apprOf(e, c); return a.k === "ok" && permitFresh(a.date); }
/* تُطلب مرات في الرسم الواحد (العداد والتبويب والأولويات): تُحسب مرة لكل رسم */
let PNEED = null; function permitNeeds(){ const k = PNEED?.k; if (!k || k[0] !== S.permits || k[1] !== S.E || k[2] !== S.pdone?.size || k[3] !== S.grants || k[4] !== PAU.L) { const m = PNEED = { k:[S.permits, S.E, S.pdone?.size, S.grants, PAU.L], L:permitNeedsNow() }; queueMicrotask(() => { if (PNEED === m) PNEED = null; }); } return PNEED.L.slice(); }
function permitNeedsNow(){ const since = permitSince(), has = new Set(S.permits.filter(p => !p.revoked).map(p => p.act_id).filter(Boolean)), gr = new Set((S.grants || []).filter(g => !g.permit_id).map(g => g.preset?.act_id).filter(Boolean)), c = apprCtx();
  const L = S.E.filter(e => e.doc && !["ملغى", "مكتمل"].includes(e.status) && !has.has(e.id) && !S.pdone?.has(e.id) && !pauHeldOf(e.id, e.doc)).map(e => ({ e, delegated:gr.has(e.id), ap:apprOf(e, c) }))
    .filter(x => x.ap.k === "ok" && (x.ap.date || "") >= since && (!x.ap.end || x.ap.end >= TODAY)).sort((a, b) => (b.ap.date || "").localeCompare(a.ap.date || ""));
  const seen = new Set();
  return L.filter(x => { if (crsCovered(x.e)) return false; const G = crsGroup(x.e); if (G.length < 2) return true; const k = G[0].id; if (seen.has(k)) return false; seen.add(k); return true; }); }
/* أرقام منسقي الجالية: نسخ الرقم أو فتح المحادثة مباشرة في تطبيق واتساب */
/* منسقو جالية النشاط: تطابق تام، وإلا فبالجالية الأساسية («الهندية – المليبارية» ← كل منسقي المليبارية ونوابهم) */
function coFor(comm, acts){ const live = c => c.status !== "سابق" && c.phone, all = (S.coords || []).filter(live), cm = String(comm || "").trim();
  if (!cm) return [];   /* بلا جالية لا منسق: لا يُختار منسق محفوظ بلا جالية */
  const nz = x => String(x || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim().replace(/(^|\s)ال/g, "$1");
  let L = all.filter(c => c.comm === cm); if (L.length) return L;
  const gm = new Set((S.comms || []).filter(g => g.group && nz(g.group) === nz(cm)).map(g => g.name)); if (gm.size) { L = all.filter(c => gm.has(c.comm));
    /* اسم المجموعة يشمل عدة جاليات: يُحصر في الجالية التي منسقها أو نائبه محاضر في هذه الأنشطة، وإلا يبقى الكل ويُنبَّه المستخدم */
    const ls = (acts || []).flatMap(e => String(e.lect || "").split(/\s*[\/،,]\s*/)).map(nz).filter(x => x.length > 2), hit = new Set(L.filter(c => { const n = nz(c.name); return n.length > 2 && ls.some(l => l === n || l.includes(n) || n.includes(l)); }).map(c => c.comm));
    if (hit.size) L = L.filter(c => hit.has(c.comm)); if (L.length) return L; }
  const parts = cm.split(/\s+[–-]\s+/).map(x => x.trim()).filter(Boolean).reverse(), base = c => String(c.comm || "").split(/\s+[–-]\s+/)[0].trim();
  for (const p of parts) { L = all.filter(c => nz(base(c)) === nz(p)); if (L.length) return L; }
  for (const p of parts) { L = all.filter(c => c.name && c.name.length > 2 && (c.name === p || c.name.includes(p) || p.includes(c.name))); if (L.length) return L; }
  return []; }
function coPhones(comm, pid){ const L = coFor(comm).sort((a, b) => String(a.comm).localeCompare(String(b.comm), "ar") || (a.role === "نائب منسق") - (b.role === "نائب منسق")); if (!L.length) return `<div class="pn-co none">لا يوجد رقم منسق لهذه الجالية</div>`;
  return `<div class="pn-co">${L.map(c => `<div class="cph"><span class="cph-n"><b>${esc(c.name)}</b><small>${esc(c.role || "منسق")}${new Set(L.map(x => x.comm)).size > 1 ? " · " + esc(c.comm) : ""}</small></span><bdi dir="ltr" class="cph-p">${esc(c.phone)}</bdi><button type="button" class="btn btn-ghost cph-b" data-cpph="${esc(c.phone)}">نسخ الرقم</button><a class="btn cph-b" href="whatsapp://send?phone=${waNum(c.phone)}"${pid ? ` data-wapid="${esc(pid)}"` : ""}>${icon("i-wa")} محادثة مباشرة</a></div>`).join("")}</div>`; }
document.addEventListener("click", async ev => { const t = ev.target.closest("[data-cpph]"); if (!t) return; ev.preventDefault(); toast(await cpCopy(t.dataset.cpph) ? "نُسخ الرقم" : "تعذّر النسخ"); });
const pNeedBtns = (e, delegated) => `<button type="button" class="btn btn-primary" data-pact="${esc(e.id)}">إصدار تصريح</button>${S.admin && !delegated ? `<button type="button" class="btn btn-ghost" data-gact="${esc(e.id)}">تفويض موظف</button>` : ""}<button type="button" class="btn btn-ghost" data-pdone="${esc(e.id)}" title="تؤكد أن التصريح صدر أو أُرسل فيختفي من القائمة">✓ تم الإصدار</button>` + pmAttachBtn(e);
/* ربط ذكي: الدولة ← اللغة/الجالية ← المنسق. الكتاب أحيانًا يذكر الجالية فقط («الهندية – المليبارية»)، فيُستنتج المنسق من نفس المسجد أو الشيخ في أنشطة أخرى، وإلا يبقى «غير محدد» مع أرقام كل منسقي تلك الجالية */
const dsh = s => String(s || "").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
function pCommOf(e){ const cm = String(e.comm || "").replace(/\s+/g, " ").trim(), cs = S.comms || [], c = cs.find(x => x.name === cm && x.coord);
  if (c) return { spec: c.name, coord: c.coord, group: c.group || c.name, lang: c.lang || "" };
  const gm = cs.filter(x => x.coord && dsh(x.group) === dsh(cm));
  if (gm.length) return { spec: "", group: gm[0].group, lang: gm.every(x => x.lang === gm[0].lang) ? gm[0].lang || "" : "", cands: gm.map(x => x.name) };
  return { spec: "", group: cm, lang: "", cands: [] }; }
const pCountry = g => String(g || "").split(/\s+[–-]\s+/)[0].trim() || "—";
function pGroups(L){ const A = new Map(), B = new Map(), add = (m, k, v) => { if (!k) return; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(v); };
  for (const a of S.E) { const i = pCommOf(a); if (i.spec) { add(A, nkey(a.mosName || ""), i.spec); add(B, nkey(a.lect || ""), i.spec); } }
  const G = new Map();
  for (const x of L) { const i = pCommOf(x.e), pick = (m, k) => [...(m.get(k) || [])].filter(n => i.cands?.includes(n)); let via = "";
    if (!i.spec && i.cands?.length) { let c = pick(A, nkey(x.e.mosName || "")); if (c.length === 1) via = "المسجد"; else { c = pick(B, nkey(x.e.lect || "")); if (c.length === 1) via = "المحاضر"; else c = []; } if (c.length === 1) { const f = (S.comms || []).find(y => y.name === c[0]); i.spec = c[0]; i.coord = f?.coord; i.lang = f?.lang || i.lang; } }
    const country = pCountry(i.group), lang = i.lang || (dsh(i.group).split(" - ")[1] || ""), key = i.spec || "؟" + dsh(i.group);
    if (!G.has(key)) G.set(key, { key, country, lang, spec: i.spec, coord: i.coord, group: i.group, comm: x.e.comm, items: [] }); G.get(key).items.push({ ...x, via }); }
  return [...G.values()].sort((a, b) => a.country.localeCompare(b.country, "ar") || a.lang.localeCompare(b.lang, "ar") || (!a.spec - !b.spec) || String(a.coord || "").localeCompare(String(b.coord || ""), "ar")); }
hookOn("vPermits:list", h => { if (!canPermit()) return h; const L = permitNeeds(), D = S.pdone?.size || 0, tab = S.f.ptab || (L.length ? "need" : D ? "done" : "all");
  const tabs = [["need", "تحتاج تصريح", L.length], ["done", "تم إصدارها / إرسالها", D], ["all", "كل التصاريح الصادرة", S.permits.length]],
    bar = prAgainCard() + `<div class="pt-bar"><div class="pt-tabs" role="tablist">${tabs.map(([k, l, n]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="pt-tab${tab === k ? " on" : ""}" data-ptab="${k}">${l}<span class="chip${k === "need" && n ? " gold" : ""}">${n}</span></button>`).join("")}</div>${tab === "all" ? "" : `<button type="button" class="btn btn-primary" data-pnew>${icon("i-plus")} إصدار تصريح جديد</button>`}</div>`;
  if (tab === "all") return bar + h;
  if (tab === "done") return bar + `<div class="panel pt-p"><div class="panel-h"><h3>تم إصدارها أو إرسالها</h3><span class="s">لكل صف: فتح التصريح للتعديل أو الإلغاء، تغيير الحالة، أو التراجع وإرجاعه لقائمة «تحتاج تصريح»</span></div>${D ? pDoneList() : `<div class="empty">لا يوجد شيء بعد. عند الضغط على «✓ تم الإصدار» في أي موافقة تظهر هنا.</div>`}</div>`;
  const G = pGroups(L), cn = new Map(); for (const g of G) cn.set(g.country, (cn.get(g.country) || 0) + g.items.length);
  const fc = S.f.pcomm && cn.has(S.f.pcomm) ? S.f.pcomm : "", N = d => `<bdi dir="ltr" class="num">${esc(d)}</bdi>`,
    chips = cn.size > 1 ? `<div class="pt-chips"><button type="button" class="pt-chip${fc ? "" : " on"}" data-pcomm="">كل الدول <b>${L.length}</b></button>${[...cn].map(([k, n]) => `<button type="button" class="pt-chip${fc === k ? " on" : ""}" data-pcomm="${esc(k)}">${esc(k)} <b>${n}</b></button>`).join("")}</div>` : "";
  let last = "";
  const cards = G.filter(g => !fc || g.country === fc).map(g => { const sec = g.country + "|" + g.lang, head = sec !== last ? `<h4 class="pt-lang">${esc(g.country)}${g.lang ? ` <span>· ${esc(g.lang)}</span>` : ""}</h4>` : ""; last = sec;
    const rows = g.items.map(({ e, delegated, via }) => `<div class="pt-row"><div class="pt-info"><b>${esc(e.lect || "—")}</b><span class="s">${esc([e.mosName, e.area || e.gov].filter(Boolean).join("، "))}</span><span class="s">${[daysText(e) !== "—" && daysText(e), e.time].filter(Boolean).map(x => esc(x) + " · ").join("")}كتاب ${N(e.doc)}</span>${via ? `<span class="chip pt-via">المنسق مُستنتج من ${via} في أنشطة أخرى</span>` : ""}${pmMissHtml(e)}</div><div class="pt-act">${delegated ? `<span class="chip">مفوَّض، بانتظار الموظف</span>` : ""}${pNeedBtns(e, delegated)}</div></div>`).join(""), ids = [...rows.matchAll(/data-pact="([^"]+)"/g)].map(x => x[1]);
    return head + `<section class="pt-g${g.spec ? "" : " pt-un"}"><header class="pt-gh"><div><h4>${g.spec ? esc(g.coord || g.spec) : "المنسق غير محدد في الكتاب"}</h4><span class="s">${g.spec ? "منسق الجالية " + esc(g.lang || commBase(g.spec)) : esc(g.group) + " · أي المنسقين أدناه مسؤول عن المسجد؟"}</span></div><span class="chip gold">${g.items.length}</span>${ids.length > 1 ? `<button type="button" class="btn btn-primary pi-all" data-pbulk="${esc(ids.join(","))}">إصدار الكل (${ids.length})</button>` : ""}</header>${coPhones(g.spec || g.comm)}
      <div class="pt-rows">${rows}</div></section>`; }).join("");
  return bar + `<div class="panel pt-p"><div class="panel-h"><h3>موافقات وصلت وتحتاج تصريحًا</h3><span class="s">مرتّبة: الدولة ← اللغة ← المنسق. البيانات تُملأ تلقائيًا، راجعها ثم أصدر التصريح</span></div>${chips}${cards}${!L.length ? `<div class="empty">لا توجد تصاريح معلّقة ✓</div>` : ""}</div>`; }, "add63:vPermits");
document.addEventListener("click", ev => { const t = ev.target.closest("[data-ptab],[data-pcomm]"); if (!t) return; if (t.dataset.ptab) S.f.ptab = t.dataset.ptab; else S.f.pcomm = t.dataset.pcomm; render(); });
/* confirmation that a permit was issued / sent: hides the approval from the list above (settings key pdone:<act id>) */
async function loadPermits(){ try { await loadPermitsBase(); { const { data, error } = await sb.from("settings").select("key,value").or("key.like.pdone:*,key.eq.permit_epoch"); if (!error) { S.permitEpoch = (data || []).find(r => r.key === "permit_epoch")?.value?.since || ""; S.pdone = new Map((data || []).filter(r => r.key.startsWith("pdone:")).map(r => [r.key.slice(6), r.value])); } }
  const a = S.pAssets || {}; if (a._flat) return;
  const [sig, stamp] = await Promise.all([flatImg(a.sig), flatImg(a.stamp)]); S.pAssets = { ...a, ...(sig ? { sig } : {}), ...(stamp ? { stamp } : {}), _flat:1 };
  } finally { if (S.view === "home" && $("#drawer").hidden) render(); } };
function pDoneList(){ const L = [...(S.pdone || [])].sort((a, b) => (b[1].at || "").localeCompare(a[1].at || ""));
  return `<div class="pn-grid pn-dn">${L.map(([id, v]) => { const e = S.E.find(x => x.id === id), p = S.permits.find(x => x.act_id === id && !x.revoked), sent = v.st === "sent";
    return `<div class="pn-dr"><span class="pn-dw"><b>${esc(e?.lect || "نشاط محذوف أو غير موجود")}</b><span class="s">${esc([e?.mosName, e && daysText(e) !== "—" && daysText(e), e?.time].filter(Boolean).join(" · "))}</span></span>
      <span class="chip ${sent ? "ok" : "gold"}">${sent ? "أُرسل" : "صدر"}</span><span class="s">${esc(fmt(kwIso(v.at)))}${v.by ? " · " + esc(v.by) : ""}</span>
      <span class="pn-da">${p ? `<button type="button" class="btn" data-permit="${esc(p.id)}">فتح التصريح (تعديل / إلغاء)</button>` : ""}<button type="button" class="btn btn-ghost" data-pdset="${sent ? "issued" : "sent"}" data-pid="${esc(id)}">${sent ? "غيّرها إلى: صدر" : "غيّرها إلى: أُرسل"}</button><button type="button" class="btn btn-ghost bad-t" data-pundo="${esc(id)}">↺ تراجع وإرجاع للقائمة</button></span></div>`; }).join("")}</div>`; }
function pDoneForm(id){ const e = S.E.find(x => x.id === id); if (!e) return;
  openDrawer("تأكيد التصريح", `<div class="card pad"><b>${esc(e.lect || "—")}</b><br><span class="s">${esc([e.mosName, daysText(e), e.time].filter(Boolean).join(" · "))}</span></div>
    <p class="hint" style="margin:12px 2px">اختر الحالة، فتخرج من القائمة. ويمكنك إرجاعها من «المؤكدة».</p>
    <button type="button" class="btn btn-done tk-open" data-pdset="issued" data-pid="${esc(id)}"><svg class="ei" aria-hidden="true"><use href="#i-doc"/></svg>تم إصدار التصريح</button>
    <button type="button" class="btn btn-primary tk-open" style="margin-top:10px" data-pdset="sent" data-pid="${esc(id)}"><svg class="ei" aria-hidden="true"><use href="#i-send"/></svg>تم إرسال التصريح</button>`,
    `<button class="btn btn-ghost" data-close>إغلاق</button>`); }
async function pDoneSet(id, st){ const shut = drawerNow(); const v = { st, at:new Date().toISOString(), by:S.me?.name || S.me?.username || "" };
  const { error } = await setSave("pdone:" + id, v); if (error) return writeFail(error);
  (S.pdone = S.pdone || new Map()).set(id, v); shut(); render(); toast(st === "sent" ? "تم تأكيد إرسال التصريح، واختفت من القائمة" : "تم تأكيد إصدار التصريح، واختفت من القائمة"); }
async function pDoneUndo(id){ const { error } = await setDel("pdone:" + id); if (error) return writeFail(error); S.pdone?.delete(id); render(); toast("رجعت للقائمة"); }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-pdone],[data-pdset],[data-pundo]"); if (!t) return;
  if (t.dataset.pdone) return pDoneForm(t.dataset.pdone);
  if (t.dataset.pdset) return pDoneSet(t.dataset.pid, t.dataset.pdset); if (t.dataset.pundo) return pDoneUndo(t.dataset.pundo); });
hookOn("priorities", P0 => { const P = P0; if (canPermit()) { const n = permitNeeds().length; if (n) P.push({ w:86, k:"gold", t:`${arCount(n, "موافقة")} وصلت وتحتاج تصريح`, s:"البيانات جاهزة، راجع وأصدر التصريح مباشرة", act:{ go:"permits", l:"إصدار التصاريح" } }); } return P.sort((a, b) => b.w - a.w); }, "add63:_prio85");
document.addEventListener("click", ev => { const t = ev.target.closest("[data-pact],[data-gact]"); if (!t) return; const id = t.dataset.pact || t.dataset.gact; closeDrawer();
  setTimeout(() => t.dataset.pact ? permitForm({ act_id:id }) : grantForm({ act_id:id }), 60); });

/* lesson date: «من» and «إلى» — the end date decides the permit validity (the duration list fills it) */
function pRangeAdd(){ const d = $("#p-date"); if (!d || $("#p-date2")) return; const f = d.closest(".fld"); const lab = f?.querySelector("label"); if (lab) lab.textContent = "تاريخ الدرس: من";
  f.insertAdjacentHTML("afterend", fld("p-date2", "إلى", `<input class="f" type="date" id="p-date2">`)); pRangeSync(); }
function pRangeSync(){ const d = $("#p-date")?.value, sel = $("#p-dur"), e = $("#p-date2"); if (!d || !e) return; const k = DUR.find(x => x[0] === sel?.value) || DUR[DUR.length - 1]; e.value = pCap(durEnd(k, d)); }
document.addEventListener("change", ev => { if (ev.target.id === "p-dur" || ev.target.id === "p-date") pRangeSync(); });
function grantForm(preset){ grantFormBase(preset); grantForm83(preset); grantForm84(preset); pRangeAdd(); }
function pDurDoc(doc){ pDurDoc0(doc); pRangeSync(); }
hookOn("permitIssue:guard", () => { const e = $("#p-date2")?.value, d = $("#p-date")?.value; if (e && d) { if (e < d) { toast("تاريخ «إلى» قبل تاريخ «من»"); return null; }
    const n = Math.round((dOf(e) - dOf(d)) / 864e5) + 1, k = "rng" + e; if (!DUR.find(x => x[0] === k)) DUR.push([k, n === 1 ? "يوم الدرس فقط" : `من ${fmt(d)} إلى ${fmt(e)}`, n, e]);
    const sel = $("#p-dur"); if (sel && !sel.querySelector(`[value="${k}"]`)) sel.insertAdjacentHTML("beforeend", `<option value="${k}">${n === 1 ? "يوم الدرس فقط" : "حتى " + fmt(e)}</option>`); if (sel) sel.value = k; if ($("#p-rep")?.value === "once" && n > 1) $("#p-rep").value = "weekly"; } }, "add63:range");
/* permit → PDF file sent on WhatsApp (no link): the PDF is prepared when the permit opens, one tap shares it */
/* اسم ملف التصريح: لاتيني فقط (يظهر اسم المسجد واضحًا قبل فتح الملف): Tasreeh-<Mosque>-<number>.pdf */
const EN_W = { "مسجد":"Masjid", "جامع":"Jame", "الله":"Allah", "عبد":"Abd", "عبدالله":"Abdullah", "عبدالعزيز":"Abdulaziz", "عبدالرحمن":"Abdulrahman", "عبدالوهاب":"Abdulwahab", "عبداللطيف":"Abdullatif", "بن":"bin", "ابن":"ibn", "أبو":"Abu", "ابو":"Abu", "أبي":"Abi", "محمد":"Muhammad", "أحمد":"Ahmad", "احمد":"Ahmad", "يوسف":"Yousef", "سعد":"Saad", "سعود":"Saud", "فهد":"Fahad", "ناصر":"Nasser", "صالح":"Saleh", "حمد":"Hamad", "حمود":"Hamoud", "خالد":"Khalid", "علي":"Ali", "عمر":"Omar", "عمرو":"Amr", "عثمان":"Othman", "سليمان":"Sulaiman", "إبراهيم":"Ibrahim", "ابراهيم":"Ibrahim", "إسماعيل":"Ismail", "راشد":"Rashid", "سالم":"Salem", "مبارك":"Mubarak", "جابر":"Jaber", "فيصل":"Faisal", "سلمان":"Salman", "حسين":"Hussein", "حسن":"Hassan", "الرومي":"Al-Roumi", "العثمان":"Al-Othman", "الحمدان":"Al-Hamdan", "الصباح":"Al-Sabah", "الغانم":"Al-Ghanem", "الشايجي":"Al-Shaiji", "الرشيد":"Al-Rasheed", "العاص":"Al-As", "الحارث":"Al-Harith", "الزين":"Al-Zain", "العصفور":"Al-Asfour", "التركيت":"Al-Turkait", "السلوم":"Al-Salloum", "الحماد":"Al-Hammad", "المصيبليت":"Al-Musaibleet", "ولؤلؤة":"wa-Lulwa", "الزبر":"Al-Zubar", "الفداغ":"Al-Fadagh", "القطان":"Al-Qattan", "الكردي":"Al-Kurdi", "الطخيم":"Al-Tukhaim", "النجاة":"Al-Najat", "العلي":"Al-Ali", "المطوع":"Al-Mutawa", "الحبيب":"Al-Habib", "مرزوقة":"Marzouqa", "حصة":"Hessa", "مساعد":"Musaed", "سفيان":"Sufyan", "الوهاب":"Wahab", "العزيز":"Aziz", "الرحمن":"Rahman", };
const EN_L = { "ا":"a","أ":"a","إ":"i","آ":"a","ء":"","ئ":"e","ؤ":"o","ب":"b","ت":"t","ث":"th","ج":"j","ح":"h","خ":"kh","د":"d","ذ":"dh","ر":"r","ز":"z","س":"s","ش":"sh","ص":"s","ض":"d","ط":"t","ظ":"z","ع":"a","غ":"gh","ف":"f","ق":"q","ك":"k","ل":"l","م":"m","ن":"n","ه":"h","ة":"a","ى":"a","و":"w","ي":"y" };
function enWord(w){ if (!w) return ""; const k = w.replace(/[ً-ٰٟـ]/g, ""); if (EN_W[k]) return EN_W[k];
  let al = ""; let r = k; if (/^ال./.test(r) && r.length > 3) { al = "Al-"; r = r.slice(2); } else if (EN_W["ال" + r]) return EN_W["ال" + r];
  let o = ""; for (let i = 0; i < r.length; i++) { const c = r[i], n = r[i + 1]; let t = EN_L[c] ?? ""; if (c === "و" && o && !/[aeiou]$/.test(o) && i > 0) t = i === r.length - 1 ? "w" : "u"; else if (c === "ي" && o && !/[aeiou]$/.test(o) && i > 0 && i < r.length - 1) t = "i"; o += t; if (t && !/[aeiouy]/.test(t) && n && EN_L[n] && !/[ا-يءآأإؤئةى]/.test("") && !/[اويةىأإآ]/.test(n) && !/[aeiou]$/.test(t)) o += "a"; }
  o = o.replace(/aa+/g, "a").replace(/^([a-z])/, m => m.toUpperCase()); return al + o; }
function enName(t){ return String(t || "").replace(/[()،,]/g, " ").split(/\s+/).filter(Boolean).reduce((a, w, i, A) => { if (A[i - 1] === "عبد") { a[a.length - 1] = w === "الله" ? "Abdullah" : "Abdul" + enWord(w).replace(/^Al-/, "").toLowerCase(); return a; } a.push(w); return a; }, []).map(w => /^Abdul/.test(w) ? w : enWord(w)).filter(Boolean).join("-").replace(/[^A-Za-z0-9-]/g, "").replace(/-+/g, "-"); }
function permitFileName(p, id, mos){ const n = String(p?.no || id).replace(/^JL-/, "").replace(/[^A-Za-z0-9-]/g, ""), m = enName(String(mos || "").replace(/^(مسجد|جامع)\s*/, "")).slice(0, 60);
  return `Tasreeh-${m ? "Masjid-" + m + "-" : ""}${n}.pdf`; }
const PPDF = new Map(), PPNG = new Map();
async function permitPdf(id){ if (PPDF.has(id)) return PPDF.get(id); const src = $("#permit-paper"); if (!src) return null;
  const job = (async () => { await loadScript("vendor/html2canvas-pro@1.5.8/html2canvas-pro.min.js"); await loadScript("vendor/jspdf@2.5.1/jspdf.umd.min.js");
    /* نسخة خارج الشاشة بعرض ثابت (A4)، فلا يقصّها صندوق التمرير ولا ضيق النافذة، ويخرج التصريح كاملًا */
    await Promise.all(['700 40px Cairo', '400 16px Cairo'].map(f => document.fonts.load(f, "تصريح"))).catch(() => {}); const host = document.createElement("div"); host.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#fff;z-index:-1"; const el = src.cloneNode(true); el.removeAttribute("id"); el.classList.remove("editing"); el.style.cssText = "width:794px;min-height:1123px;max-width:none;margin:0;box-sizing:border-box;zoom:1"; host.appendChild(el); document.body.appendChild(host);
    const cv = await html2canvas(el, { scale:3, width:794, windowWidth:794, backgroundColor:"#ffffff", useCORS:true, logging:false, onclone:d => { d.querySelectorAll(".permit [contenteditable]").forEach(x => x.removeAttribute("contenteditable")); const st = d.createElement("style"); st.textContent = ".permit,.permit *{letter-spacing:0!important;word-spacing:normal!important;font-feature-settings:normal!important;text-rendering:auto!important}"; d.head.appendChild(st); } }).finally(() => host.remove()); const { jsPDF } = window.jspdf; const pdf = new jsPDF({ unit:"mm", format:"a4", compress:true });
    const W = 210, H = 297, m = 8, r = Math.min((W - 2 * m) / cv.width, (H - 2 * m) / cv.height), w = cv.width * r, h = cv.height * r; pdf.addImage(cv.toDataURL("image/png"), "PNG", (W - w) / 2, m, w, h); PPNG.set(id, await new Promise(ok => cv.toBlob(ok, "image/png")));
    const p = S.permits.find(x => x.id === id), d = p?.data || {}, clean = t => String(t || "").replace(/[\\/:*?"<>|\u200e\u200f\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim(), mos = clean(String(d.mosque || "").split("،")[0]), shk = clean(d.sheikh),
      ttl = [permitKind(p).title, shk && shk.replace(/^الشيخ\s+/, ""), mos].filter(Boolean).join(" - ").slice(0, 120), u16 = "\xFE\xFF" + [...ttl].map(c => { const k = c.charCodeAt(0); return String.fromCharCode(k >> 8, k & 255); }).join("");
    /* اسم الملف لاتيني فقط: الآيفون/واتساب يكسرون ترميز الأسماء العربية (Ø§Ù…) عند المشاركة من المتصفح، والعنوان العربي في داخل الملف وفي الرسالة */
    const fname = permitFileName(p, id, mos);
    pdf.setProperties({ title:u16 }); return new File([pdf.output("blob")], fname, { type:"application/pdf" }); })();
  PPDF.set(id, job); job.catch(() => PPDF.delete(id)); return job; }
hookOn("permitView", id => { { const pp = S.permits.find(x => x.id === id), cm = (pp?.act_id && S.byId?.get(pp.act_id)?.comm) || pp?.data?.comm; if (cm) $(".drawer-b .check")?.insertAdjacentHTML("afterend", `<div class="panel"><div class="panel-h"><h3>أرقام المنسقين للإرسال المباشر</h3></div><div class="panel-b">${coPhones(cm, id)}</div></div>`); } const b = $(`.drawer-f [data-pwa="${id}"]`); if (b) { b.innerHTML = `${icon("i-wa")} إرسال PDF واتساب`; b.classList.add("btn-ok"); } setTimeout(() => permitPdf(id).catch(() => {}), 300); }, "add63:permitView");
/* بطاقة عائمة: ملف PDF قابل للسحب مباشرة إلى محادثة واتساب (Chrome يمرّر الملف للتطبيق عبر DownloadURL) */
function pdfChip(f, url){ document.getElementById("pdf-chip")?.remove(); const c = document.createElement("div"); c.id = "pdf-chip";
  c.innerHTML = `<div class="pc-f" draggable="true" title="اسحب إلى المحادثة">${icon("i-doc")}<b dir="ltr">${esc(f.name)}</b></div><span>اسحب الملف إلى محادثة واتساب (نزل أيضًا في التنزيلات)</span><button type="button" aria-label="إغلاق">×</button>`;
  const close = () => { c.remove(); URL.revokeObjectURL(url); };
  c.querySelector(".pc-f").addEventListener("dragstart", e => { e.dataTransfer.effectAllowed = "copy"; e.dataTransfer.setData("DownloadURL", `application/pdf:${f.name}:${url}`); try { e.dataTransfer.items.add(f); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ } });
  c.querySelector("button").addEventListener("click", close); document.body.appendChild(c); setTimeout(close, 180000); }
/* محادثة مباشرة مع منسق: يُنسخ التصريح صورةً وينزل PDF وتظهر بطاقة السحب ويُفتح واتساب على محادثته والرسالة جاهزة؛ المتصفح لا يسمح بإرفاق الملف تلقائيًا فيبقى لصقه أو سحبه ثم «إرسال» */
document.addEventListener("click", async ev => { const a = ev.target.closest("a[data-wapid]"); if (!a) return; ev.preventDefault(); ev.stopImmediatePropagation();
  const id = a.dataset.wapid, p = S.permits.find(x => x.id === id); if (!p) return; const phone = new URL(a.href.replace("whatsapp://", "https://x/")).searchParams.get("phone"), d = p.data || {},
    txt = `${permitKind(p).title} رقم \u2066${p.no}\u2069\nالمحاضر: ${d.sheikh || ""}\nالمسجد: ${d.mosque || ""}${d.time ? "\nالموعد: " + d.time : ""}`, touch = isTouch();
  const open = () => { const w = document.createElement("a"); w.href = `whatsapp://send?phone=${phone}&text=${encodeURIComponent(txt)}`; document.body.appendChild(w); w.click(); w.remove(); };
  let copied = Promise.resolve(false);
  if (!touch && window.ClipboardItem && navigator.clipboard?.write) copied = navigator.clipboard.write([new ClipboardItem({ "image/png": permitPdf(id).then(() => PPNG.get(id)) })]).then(() => true, () => false);
  const old = a.innerHTML; a.style.pointerEvents = "none"; a.textContent = "يجهّز التصريح…";
  try { const f = await permitPdf(id); if (!f) throw new Error("no pdf");
    if (touch && navigator.canShare && navigator.canShare({ files:[f], text:txt })) { try { await navigator.share({ files:[f], text:txt }); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ } return; }
    const bu = URL.createObjectURL(f), dl = document.createElement("a"); dl.href = bu; dl.download = f.name; document.body.appendChild(dl); dl.click(); dl.remove(); pdfChip(f, bu); open();
    toast(await copied ? "فُتحت المحادثة: الصق التصريح (⌘V) أو اسحب الملف من البطاقة، ثم إرسال" : "فُتحت المحادثة: اسحب الملف من البطاقة إليها، ثم إرسال"); }
  catch (e) { toast("تعذّر تجهيز التصريح، استخدم «طباعة / PDF»"); open(); }
  finally { a.style.pointerEvents = ""; a.innerHTML = old; } }, true);
document.addEventListener("click", async ev => { const b = ev.target.closest("[data-pwa]"); if (!b) return; ev.preventDefault(); ev.stopImmediatePropagation();
  const id = b.dataset.pwa, p = S.permits.find(x => x.id === id); if (!p) return; const old = b.innerHTML; b.disabled = true; b.textContent = "يجهّز PDF…";
  /* قائمة المشاركة في ماك وويندوز لا تعرض واتساب إلا إن وُجد له امتداد مشاركة، لذا تُستعمل على الجوال واللوحي فقط؛ وعلى الكمبيوتر يُنزَّل الملف ويُفتح تطبيق واتساب نفسه (whatsapp://) برسالة جاهزة */
  const touch = isTouch();
  try { const f = await permitPdf(id); if (!f) throw new Error("no pdf");
    /* الأولوية لقائمة المشاركة في النظام (فيها واتساب إن كان مثبّتًا)؛ فإن لم تتوفر أو أُغلقت على الكمبيوتر يُنزَّل الملف وتظهر بطاقة السحب */
    let done = false; if (navigator.canShare && navigator.canShare({ files:[f] })) { try { await navigator.share({ files:[f] }); done = true; } catch (_) { done = touch; } }
    if (!done) { const bu = URL.createObjectURL(f), a = document.createElement("a"); a.href = bu; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); pdfChip(f, bu);
      toast("اسحب ملف PDF من البطاقة إلى محادثة واتساب"); if (!touch) { const w = document.createElement("a"); w.href = "whatsapp://"; document.body.appendChild(w); w.click(); w.remove(); } } }
  catch (e) { toast("تعذّر تجهيز PDF، استخدم «طباعة / PDF»"); }
  finally { b.disabled = false; b.innerHTML = old; } }, true);
/* the head can always issue the permit himself, wherever «تفويض» appears */
document.addEventListener("click", ev => { const t = ev.target.closest("[data-pgself]"); if (!t) return;
  const g = S.grants.find(x => x.id === t.dataset.pgself); if (!g) return; closeDrawer(); setTimeout(() => { permitForm({ ...(g.preset || {}) }); if (S.form) S.form.grant = g.id; const u = g.preset?.until; if (u && $("#p-date2")) $("#p-date2").value = u; }, 60); });
