/* ================= v87 (JL-2): الصفحة الرئيسية على كل المقاسات ================= */
/* تاريخ مقروء: «الخميس 5 نوفمبر» بدل 05/11/2026 */
const dAr = s => { if (!s) return ""; const d = new Date(String(s).slice(0, 10) + "T12:00:00"); return isNaN(d) ? String(s) : d.toLocaleDateString("ar-KW-u-nu-latn", { weekday:"long", day:"numeric", month:"long" }); };
const taskRef = no => `مهمة رقم ${no}`;
const monthPermits = () => (S.permits || []).filter(p => !p.revoked && (p.issued_at || "").startsWith(monthNow()));
const permLine = p => [p.no ? `تصريح ${p.no}` : "تصريح", p.data?.sheikh, p.data?.mosque ? "مسجد " + String(p.data.mosque).replace(/^مسجد\s+/, "") : ""].filter(Boolean).join(" · ");

/* 1) «أنجزته هذا الشهر» يشمل التصاريح التي أصدرها الموظف نفسه (كان يعدّ المهام فقط)، وكل تصريح يُنسب لمُصدِره (issued_by) */
function myWork(){ const W = myWorkBase(); if (!W) return W; const me = S.me.id, M = monthPermits();
  const mine = M.filter(p => p.issued_by === me), others = M.filter(p => p.issued_by && p.issued_by !== me);
  const ref = s => s.replace(/^م-(\d+)/, (_, n) => taskRef(n)).replace(/(\d{2})\/(\d{2})\/(\d{4})/g, (_, d, m, y) => dAr(`${y}-${m}-${d}`));
  W.now = W.now.map(x => x.a === 'data-go="watheqa"' ? wqNowItem() : { ...x, s:ref(x.s) }).filter(Boolean);
  W.rest = W.rest.map(x => ({ ...x, s:ref(x.s) }));
  const pItem = p => ({ t:permLine(p), s:`أصدرته ${dAr(p.issued_at)}`, a:`data-permit="${esc(p.id)}"`, at:p.issued_at });
  W.done = [...W.done.map(x => ({ ...x, s:ref(x.s) })), ...mine.map(pItem)].sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  W.doneN += mine.length; W.permMine = mine; W.permOthers = others;
  W.openN += typeof wqPendList === "function" && S.canWrite ? wqPendList().length : 0;
  const wait = new Set(S.tasks.filter(t => t.waiting === "mgr").map(t => `data-task="${t.id}"`));
  W.now = W.now.filter(x => !wait.has(x.a)); return W; };

/* 2) «المطلوب منك الآن»: ما المطلوب وممّن بجملة واضحة، ومعه زر الإجراء */
function wqNowItem(){ const L = S.canWrite && typeof wqPendList === "function" ? wqPendList() : []; if (!L.length) return null;
  const ok = L.filter(w => wqOutcome(w) === "موافقة").length, no = L.length - ok;
  const what = [ok ? arCount(ok, "موافقة") : "", no ? arCount(no, "اعتذار") : ""].filter(Boolean).join(" و");
  return { k:"warn", t:`أبلغ المنسقين بـ${arCount(L.length, "رد")} من وثيقة`, s:`وصل من وثيقة رد على طلبات الجاليات (${what})، والمطلوب منك إرسال القرار لمنسق كل جالية`, a:'data-go="watheqa"', btn:"إبلاغ المنسقين" }; }

/* تُعرض التصاريح فور تحميلها إن كانت الصفحة الرئيسية مفتوحة */

/* 3) «عرض الحل»: ما يتعارض بالضبط، ثم خطوات حل بالترتيب، ثم زر التنفيذ بعد الاتفاق، بلا «حل جاهز» */
const cfCoords = comm => (typeof coFor === "function" ? coFor(comm, []) : (S.coords || []).filter(c => c.comm === comm && c.phone)).slice(0, 2);
function cfWaText(e, o){ return waMsg({ t:"تعارض موعدين", who:"الأخ الفاضل", s:"يوجد تعارض بين نشاطين في المسجد والوقت نفسيهما.", d:[["المسجد", waMos(e.mosName || o.mosName)], ["الوقت", e.time], ["الأول", commBase(e.comm)], ["الثاني", commBase(o.comm)]], n:"أفيدونا بوقت أو مسجد بديل مناسب لكم.", end:WA_W }); }
function cfPanel(e){
  if (!e?.cf?.length) return "";
  const row = (k, v) => `<div class="cf-r"><span>${k}</span><b>${v}</b></div>`;
  const actTxt = a => `#${a.n} ${esc(a.title || a.type || "")} · ${esc(a.comm || "جالية غير محددة")}${a.lect ? " · " + esc(a.lect) : ""}`;
  const blocks = e.cf.map(c => { const o = c.o, days = e.days.filter(d => o.days.includes(d)).map(d => DAYS[d]).join("، ");
    const w = cfWhy(e, c), co = [...new Map([...cfCoords(e.comm), ...cfCoords(o.comm)].map(x => [x.phone, x])).values()];
    const alts = [...altFixes(e, 2), ...altFixes(o, 2)].slice(0, 3);
    const steps = [
      `<li><b>تواصل مع منسق الجالية</b>${co.length ? `<div class="cf-wa">${co.map(x => `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${waNum(x.phone)}?text=${encodeURIComponent(cfWaText(e, o))}">واتساب ${esc(x.name || "المنسق")} (${esc(x.comm || "")})</a>`).join("")}</div>` : `<span class="s">لا يوجد رقم منسق مسجّل لهاتين الجاليتين.</span>`}</li>`,
      `<li><b>غيّر الوقت أو المسجد</b>${alts.length ? `<span class="s">بدائل متاحة بلا أي تعارض (فُحصت مع كل الأنشطة). نفّذ البديل بعد موافقة المنسق:</span><div class="ai-fix">${alts.map(f => `<button type="button" class="btn" data-cffix="${esc(JSON.stringify(f))}">${esc(f.label)}</button>`).join("")}</div>` : `<span class="s">لا يوجد وقت أو يوم بديل خالٍ في نفس المسجد؛ اتفق مع المنسق على مسجد آخر ثم عدّل النشاط.</span>`}</li>`,
      `<li><b>أو أوقف النشاط المكرر</b><span class="s">إن كان أحدهما مسجلًا مرتين بالخطأ${e.doc && e.doc === o.doc ? " (النشاطان على نفس الموافقة، وهذا يرجّح التكرار)" : ""}:</span><div class="ai-fix"><button type="button" class="btn btn-ghost" data-cfstop="${esc(e.id)}">إيقاف #${e.n}</button><button type="button" class="btn btn-ghost" data-cfstop="${esc(o.id)}">إيقاف #${o.n}</button></div></li>`];
    if (S.canWrite && c.k !== "lect") steps.unshift(`<li><b>إن لم يكن تعارضًا فاحسمه</b><span class="s">يُحفظ القرار ولا يعود التنبيه إلا إن تغيّر المسجد أو اليوم أو الوقت:</span><div class="ai-fix">` + cfOkBtn(e, o, "المسجد يتسع للنشاطين") + (o.mosque !== e.mosque ? cfOkBtn(e, o, "مسجدان مختلفان") : "") + `</div></li>`);
    return `<div class="cf-b"><b class="cf-t">${c.k === "lect" ? "المحاضر نفسه في نشاطين بنفس الوقت" : o.mosque !== e.mosque ? "قد يكون مسجدًا واحدًا باسمين، وفيه نشاطان بنفس الوقت" : "المسجد نفسه يستضيف نشاطين بنفس الوقت"}</b>
      <div class="cf-g">${row("النشاط الأول", actTxt(e))}${row("النشاط الثاني", actTxt(o))}${row("المسجد", esc(c.k === "lect" || o.mosque !== e.mosque ? `${e.mosName || "—"} / ${o.mosName || "—"}` : e.mosName || "—"))}${row("اليوم والوقت", esc(`${days} · ${e.time || "—"}${o.time && o.time !== e.time ? " / " + o.time : ""}`))}${row("المنسق", co.length ? esc(co.map(x => x.name).join("، ")) : "غير مسجّل")}</div>
      <ul class="cf-why">${w.root.map(r => `<li>${esc(r)}</li>`).join("")}</ul>
      <span class="s">خطوات الحل بالترتيب:</span><ol class="cf-steps">${steps.join("")}</ol></div>`; });
  return `<div class="ai-an cf87"><b>ما يتعارض بالضبط وكيف يُحل</b>${blocks.join("")}
    ${S.admin ? `<button type="button" class="btn btn-ghost" data-tkfrom="cf|${esc(e.id)}">أو أسند حل التعارض لموظف</button>` : ""}</div>`; }
const cfOkBtn = (e, o, why) => `<button type="button" class="btn" data-cfok="${esc(JSON.stringify([e.id, o.id, why]))}">${esc(why)}</button>`;
document.addEventListener("click", async ev => { const b = ev.target.closest("[data-cfok]"); if (!b) return; ev.preventDefault(); if (!S.canWrite) return toast("صلاحيتك عرض فقط");
  const shut = drawerNow(), [i, j, why] = JSON.parse(b.dataset.cfok), a = S.acts.get(i), e = S.byId.get(i), o = S.byId.get(j); if (!a || !e || !o) return; b.disabled = true;
  try { await T.put("acts", i, { ...a, cfok:[...(a.cfok || []).filter(x => x.o !== j), { o:j, k:cfSig(e, o), why, by:S.me?.name || "", at:TODAY }] }); toast(`حُسم: ${why}، ولن يظهر هذا التعارض`); shut(); render(); } catch (err) { b.disabled = false; writeFail(err); } });
document.addEventListener("click", async ev => { const shut = drawerNow(); const b = ev.target.closest("[data-cfstop]"); if (!b) return;
  if (!S.canWrite) return toast("صلاحيتك عرض فقط"); const id = b.dataset.cfstop, a = S.acts.get(id), e = S.byId.get(id); if (!a) return;
  if (!(await uiConfirm("ستصبح حالته «ملغى» ويمكن إرجاعه بتعديل الحالة.", { title:`إيقاف النشاط #${e?.n ?? ""} لأنه مكرر؟`, ok:"إيقاف النشاط", danger:true }))) return;
  try { await T.put("acts", id, { ...a, status:"ملغى" }); toast(`أُوقف النشاط #${e?.n ?? ""}${bkStill(a) ? "، و" + BK_STILL : ""}`); shut(); } catch (err) { writeFail(err); } });
hookOn("priorities", P0 => { return P0.map(p => p.act?.l === "عرض الحل" ? { ...p, s:"افتح التعارض لترى ما يتعارض بالضبط وخطوات حله مع المنسق" } : p); }, "add87:_prio87");

/* 4-هـ) «أنشطة اليوم»: «· المنطقة» تلتصق باسم المسجد فلا تبقى النقطة وحدها في سطر */
function actRow(e){
  const h = `<button class="li" data-open="act:${esc(e.id)}"><span class="time">${esc(e.time || "—")}</span>
    <span class="li-m"><span class="t">${esc(e.mosName || "مسجد غير محدد")}</span>${e.area ? `<span class="s nw"> · ${esc(e.area)}</span>` : ""}<br><span class="s">${esc(e.comm || "جالية غير محددة")}${e.lect ? " · " + esc(e.lect) : ""}</span></span>
    ${typeChip(e.type)}</button>`;
  if (e.grp !== "past") return h;
  const i = h.lastIndexOf('<span class="chip'), j = h.lastIndexOf("</span>", i);
  return (i < 0 || j < 0 ? h : h.slice(0, j) + `<span class="av-l">${avBadge(e)}</span>` + h.slice(j)).replace('<button class="li"', '<button class="li av-past"'); }

/* 4-أ،ب،ج) «الأيام السبعة القادمة»: العنوان سطر واحد، والبطاقات كاملة، والتاريخ والعدد مفهومان */
