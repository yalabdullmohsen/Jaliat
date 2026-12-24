/* ================= v398 (قرارات يوسف 16/12/2026): المنسق أولًا، ثم خطباؤه تحته، ثم مساجدهم =================
   1) صفحة «المنسقون»: بجانب كل منسق زر بعدد خطبائه يفتح قائمتهم ومساجدهم (الأساسي والاحتياطي، ومن سجّل تحته في البوابة بلا مسجد).
   2) «لم يُحدد منسقها»: اقتراح جاهز من حساب الخطيب أو المحاضر (coord_suggest)، يعتمده أي موظف في القسم بضغطة، واحدًا أو الكل.
      من سجّل خطيبه الأساسي تحت منسق واحد يُنسب له في الخادم تلقائيًا (private.kh_adopt) فلا يصل إلى هنا.
   3) «منسق مسجدها تغيّر» (أمر يوسف 24/12/2026): الدروس السارية الباقية باسم المنسق السابق، يُقترح نقلها ولا تُنقل إلا بقرار موظف (coord_move_list وcoord_move_decide).
   4) منع الخطيب من غير مسجده ومنع المنسق الموقوف من البوابة في الخادم: docs/migrations/2026-12-16_v398_coord_first.sql */
const CF368 = { sug:{}, mv:[], sig:"", busy:false };
async function cfLoad(){ if (!S.canWrite) return; const [{ data, error }] = await Promise.all([sb.rpc("coord_suggest"), cmLoad()]); if (error) throw error; CF368.sug = data && typeof data === "object" && !Array.isArray(data) ? data : {}; }
/* المقترح الوحيد لكل سجل ظاهر؛ ما له أكثر من منسق يختاره الموظف بنفسه */
const cfOne = () => Object.entries(CF368.sug).filter(([k, L]) => L.length === 1 && caOpen((k[0] === "k" ? S.khatibs : S.acts).get(k.slice(2))?.comm)).map(([k, L]) => [k, L[0].comm]);
const cfKh = comm => { const out = [], seen = new Set(); for (const [id, k] of S.khatibs) if (k.comm === comm) for (const r of ["pri", "bak"]) { const n = String(k[r] || "").trim(); if (!n || n === "لا يوجد") continue; seen.add(nkey(n)); out.push({ id, n, r, m:k.mosque || "", a:k.area || "" }); }
  const extra = (S.pacc || []).filter(a => a.comm === comm && a.role === "شيخ" && a.name && !seen.has(nkey(a.name))).map(a => a.name); return { L:out.sort((x, y) => (x.r === "pri" ? 0 : 1) - (y.r === "pri" ? 0 : 1) || x.n.localeCompare(y.n, "ar")), extra:[...new Set(extra)] }; };
const cfCount = comm => { const x = cfKh(comm); return new Set(x.L.map(y => nkey(y.n))).size + x.extra.length; };
function cfSheet(c){ const x = cfKh(c.comm);
  openDrawer(`خطباء ${c.name}`, `<div class="pa-h"><span>${esc(`${c.role || "منسق"} · ${c.comm || ""}`)}</span><span class="chip">${esc(arCount(cfCount(c.comm), "خطيب"))}</span></div><div class="pa-l">`
    + (x.L.map(y => `<button type="button" class="pa-i" data-open="kh:${esc(y.id)}"><span class="pa-t"><b>${esc(y.n)}</b><span class="s">${esc([y.m, y.a].filter(Boolean).join(" · "))}</span></span><span class="chip ${y.r === "pri" ? "ok" : ""}">${esc(y.r === "pri" ? "أساسي" : "احتياط")}</span></button>`).join("")
      + x.extra.map(n => `<div class="pa-i cf-x"><span class="pa-t"><b>${esc(n)}</b><span class="s">مسجّل في البوابة، بلا مسجد خطبة</span></span></div>`).join("") || `<div class="empty">لا خطباء مسجلون تحته</div>`) + `</div>`, ""); }
hookOn("boot9", bootLate(() => { cfLoad().then(() => { if ($("#drawer").hidden && ["khatibs", "fix"].includes(S.view)) render(); }).catch(e => logErr("add368:load", e)); }), "add368:boot");
hookOn("afterRender:chain", function(v){
  if (v === "coords") document.querySelectorAll('.corow[data-open^="co:"]').forEach(r => { if (r.querySelector(".cf-w")) return; const i = r.dataset.open.slice(3), c = S.coords[+i], a = r.querySelector(".pa-b"), n = c && c.role === "منسق" ? cfCount(c.comm) : 0; if (!a && !n) return;
    const w = document.createElement("span"); w.className = "cf-w"; if (a) w.appendChild(a); r.appendChild(w); if (!n) return;
    const b = document.createElement("button"); b.type = "button"; b.className = "chip pa-b cf-b"; b.dataset.cfco = i; b.title = "عرض خطباء المنسق ومساجدهم"; b.textContent = arCount(n, "خطيب"); w.prepend(b); });
  if (!S.canWrite || !document.querySelector(".ca-p")) return; const one = cfOne(), p = document.querySelector(".ca-p");
  if (one.length && !p.querySelector(".cf-all")) p.querySelector("summary").insertAdjacentHTML("afterend", `<div class="cf-all"><span>${esc(`${arCount(one.length, { one:"اقتراح واحد", two:"اقتراحان", few:"اقتراحات", many:"اقتراحًا" })} جاهز من حسابات الخطباء تحت منسقيهم`)}</span><button type="button" class="btn btn-primary" data-cfall>اعتماد كل المقترحات</button></div>`);
  p.querySelectorAll("select[data-ca]").forEach(s => { const L = CF368.sug[s.dataset.ca], box = s.closest(".ca-r"); if (!L || !L.length || !box || box.querySelector(".cf-s")) return;
    box.insertAdjacentHTML("beforeend", `<span class="cf-s">${L.map(x => `<button type="button" class="btn" data-cfk="${esc(s.dataset.ca)}" data-cfc="${esc(x.comm)}"><b>${esc("اعتماد: " + x.comm)}</b><span class="s">${esc(x.why)}</span></button>`).join("")}</span>`); }); }, "add368:ui");
async function cfApply(L){ if (CF368.busy) return; CF368.busy = true; let n = 0;
  try { for (const [k, c] of L) { await caSet([k], c); delete CF368.sug[k]; n++; } toast(`✓ اعتُمد ${arCount(n, { one:"اقتراح واحد", two:"اقتراحان", few:"اقتراحات", many:"اقتراحًا" })}`); } catch (e) { writeFail(e); } finally { CF368.busy = false; }
  S.f.caop = 1; const y = scrollY; render(); scrollTo(0, y); cfLoad().then(() => { if ($("#drawer").hidden && S.view === "khatibs") { render(); scrollTo(0, y); } }).catch(e => logErr("add368:reload", e)); }
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-cfco],[data-cfk],[data-cfall]"); if (!t) return; ev.preventDefault(); ev.stopPropagation(); const D = t.dataset;
  if (D.cfco !== undefined) { const c = S.coords[+D.cfco]; return void (c && cfSheet(c)); }
  if (D.cfk) { t.disabled = true; return void cfApply([[D.cfk, D.cfc]]); }
  const L = cfOne(); if (L.length && await uiDialog({ title:"اعتماد المقترحات", msg:`يُحدَّد المنسق في ${arCount(L.length, "سجل")} حسب من سجّل الخطيب أو المحاضر تحته. ما له أكثر من منسق يبقى لاختيارك.`, ok:"اعتماد" })) { t.disabled = true; cfApply(L); } }, true);

/* ---------- نقل الدروس عند تغيّر منسق المسجد ---------- */
const cmSig = () => [...S.khatibs].map(([id, k]) => id + k.comm).join("|") + MC361.gen;
async function cmLoad(){ CF368.sig = cmSig(); const { data, error } = await sb.rpc("coord_move_list"); if (error) return logErr("add368:moves", error); CF368.mv = Array.isArray(data) ? data : []; }
/* ما زال قائمًا على هذا الجهاز: النشاط باسم المنسق السابق */
const cmList = () => S.canWrite ? CF368.mv.filter(m => m && m.from && S.acts.get(m.id)?.comm === m.from) : [];
/* درس له أكثر من منسق جديد يختاره الموظف وحده، ولا يدخل في «نقل الكل» */
const cmOne = L => L.filter(m => L.filter(x => x.id === m.id).length === 1);
function cmPanel(){ const L = cmList(); if (!L.length) return ""; const n = new Set(L.map(m => m.id)).size, one = cmOne(L).length;
  return `<section class="panel ca-p cm-p"><div class="cf-all"><div><h3>دروس تغيّر منسق مسجدها</h3><span class="s">ما زالت باسم المنسق السابق. النقل ينقلها إلى بوابة المنسق الجديد، ويحدّث اسمه في التصريح الساري بالرقم والباركود نفسيهما.</span></div>` + (one > 1 ? `<button type="button" class="btn btn-primary" data-cmall>` + esc(`نقل الكل (${one})`) + `</button>` : `<span class="chip warn">${esc(arCount(n, "درس"))}</span>`) + `</div><section><div class="ca-g">` +
    L.map(m => { const e = S.E.find(x => x.id === m.id) || {}, i = CF368.mv.indexOf(m); return `<div class="ca-r"><span><b>${esc([e.type, e.lect].filter(Boolean).join(" · "))}</b><span class="s">${esc([m.mosque, daysText(e), e.time].filter(x => x && x !== "—").join(" · "))}</span><span class="s">${esc("المنسق السابق: " + m.from)}</span></span><span class="cf-s"><button type="button" class="btn" data-cmy="${esc(i)}"><b>نقل إلى المنسق الجديد</b><span class="s">${esc(m.to)}</span></button><button type="button" class="btn btn-ghost" data-cmn="${esc(i)}">يبقى مع السابق</button></span></div>`; }).join("") + `</div></section></section>`; }
async function cmApply(L, ok){ if (CF368.busy) return; CF368.busy = true; let n = 0;
  try { for (const m of L) { const { data, error } = await sb.rpc("coord_move_decide", { p_act:m.id, p_from:m.from, p_to:m.to, p_ok:ok }); if (error) throw error; if (data && data.comm) S.acts.set(m.id, data); CF368.mv = CF368.mv.filter(x => x !== m); n++; }
    toast(ok ? `✓ نُقل ${arCount(n, "درس")} إلى المنسق الجديد` : "✓ يبقى الدرس مع منسقه"); }
  catch (e) { toast(/[؀-ۿ]/.test(e.message || "") ? e.message : "تعذّر حفظ القرار، حاول مرة أخرى"); } finally { CF368.busy = false; }
  derive(); await cmLoad(); const y = scrollY; render(); scrollTo(0, y); }
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-cmy],[data-cmn],[data-cmall]"); if (!t || t.disabled) return; const D = t.dataset;
  if (D.cmall === undefined) { t.disabled = true; return void cmApply([CF368.mv[+(D.cmy ?? D.cmn)]].filter(Boolean), D.cmy !== undefined); }
  const L = cmOne(cmList()); if (L.length && await uiDialog({ title:"نقل الدروس", msg:`يُنقل ${arCount(L.length, "درس")} إلى منسق المسجد الجديد. ما له أكثر من منسق يبقى لاختيارك.`, ok:"نقل" })) { t.disabled = true; cmApply(L, true); } });
hookOn("ibDecisions", L => { const M = cmList(); return M.length ? [...L, { k:"تغيّر منسق", t:`${arCount(new Set(M.map(m => m.id)).size, "درس")} باسم منسق سابق: نقل أم إبقاء؟`, s:[[...new Set(M.map(m => m.mosque))].slice(0, 3).join("، ")], at:M[0].at, go:"khatibs" }] : L; }, "add368:dec");
/* تغيّر منسق مسجد على هذا الجهاز أو وصل من موظف آخر: يُعاد السؤال مرة واحدة لكل تغيّر */
hookOn("afterRender:chain", function(v){ if (!S.canWrite || !CF368.sig || CF368.busy || !["khatibs", "myinbox", "mosques"].includes(v) || CF368.sig === cmSig()) return; const n = CF368.mv.length; cmLoad().then(() => { if ((n || CF368.mv.length) && $("#drawer").hidden && S.view === v) render(); }).catch(e => logErr("add368:moves", e)); }, "add368:moves");
