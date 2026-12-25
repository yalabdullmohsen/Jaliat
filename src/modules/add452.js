/* ================= v712 (أمر يوسف 25/12/2026): مراجعة خطب الشهر دفعة واحدة =================
   الخادم (reward_review) يوصي بمن خطب من التسجيل والتكليف ويذكر سبب كل حالة تحتاج نظرًا. لا يُحتسب شيء إلا ما يحدّده الموظف ويؤكده،
   والحفظ في reward_mark_batch: الأسماء والأرقام من سجلات القسم، وما عدّله زميل بعد العرض لا يُكتب فوقه. الاعتماد المالي يبقى لرئيس القسم. */
const RV = { m:"", data:null, err:"", busy:false, f:"ready", fri:"", q:"", sel:new Set(), who:new Map(), why:new Map(), left:new Map() };
const RV_F = [["ready", "جاهزة"], ["look", "تحتاج نظرًا"], ["norec", "بلا تسجيل"], ["done", "مؤكدة"]];
const RV_W = { pri:"الأساسي", bak:"الاحتياط", other:"البديل المعتمد", none:"لم تُلقَ" };
const rvKey = r => r.fri + "|" + r.kh_id, rvMonth = () => ymOf(...srMonth());
const rvGroup = r => r.saved?.done ? "done" : r.state;
const rvPick = r => RV.who.get(rvKey(r)) ?? (r.state === "ready" ? r.who : r.state === "look" ? r.who || "" : "");
/* السبب لازم إن احتُسبت خطبة لا يثبتها تسجيل صاحبها */
const rvNeedWhy = r => { const w = rvPick(r); return !!w && w !== "none" && (!r.rec_id || r.who !== w); };
async function rvLoad(){ if (RV.busy) return; RV.busy = true; const m = rvMonth(), scope = aprScope();
  const { data, error } = await sb.rpc("reward_review", { p_month:m }); RV.busy = false;
  if (scope !== aprScope() || m !== rvMonth()) return S.view === "rewards" && render();
  if (RV.m !== m) { RV.sel.clear(); RV.who.clear(); RV.why.clear(); RV.left.clear(); RV.fri = ""; }
  RV.m = m; RV.data = error ? null : data; RV.err = error ? (/[\u0600-\u06FF]/.test(error.message || "") ? error.message : "تعذّر تحميل المراجعة") : "";
  if (S.view === "rewards" && SR.tab === "review") render(); }
function rvRows(){ const L = RV.data.rows.filter(r => r.state !== "future"), q = nkey(RV.q);
  return L.filter(r => rvGroup(r) === RV.f && (!RV.fri || r.fri === RV.fri) && (!q || qhas([r.mosque, r.comm, r.name, r.plan_name].join(" "), q))); }
function rvRow(r, lock){ const k = rvKey(r), w = rvPick(r), done = r.saved?.done, opt = ["pri", "bak", ...(r.plan === "other" ? ["other"] : []), "none"];
  return `<tr>${lock || done ? "" : `<td class="c"><input type="checkbox" data-rvsel="${esc(k)}" aria-label="${esc("تحديد خطبة " + (r.mosque || ""))}"${RV.sel.has(k) ? " checked" : ""}></td>`}
    <td class="num">${esc(fmt(r.fri).slice(0, 5))}</td><td class="nm">${esc(r.mosque || "")}<span class="s">${esc(r.comm || "")}</span></td>
    <td>${done ? `${esc(r.saved.who === "none" ? "لم تُلقَ" : r.saved.name || "")}${r.saved.note ? `<span class="s">${esc(r.saved.note)}</span>` : ""}` : `${esc(r.name || r.plan_name || "")}<span class="s">${esc(RV_W[r.who] || r.plan_src)}</span>`}</td>
    <td>${r.rec_id ? `<button type="button" class="btn btn-ghost" data-srplay="${esc(r.rec_id)}">${icon("i-mic")} ${esc(Math.round((r.secs || 0) / 60) + " د")}</button><div id="sra-${esc(r.rec_id)}"></div>` : `<span class="s">${r.rec_n > 1 ? "أكثر من تسجيل" : "لا تسجيل"}</span>`}${done ? "" : (r.why || []).filter(x => !/^لا تسجيل/.test(x)).map(x => `<span class="s">${esc(x)}</span>`).join("")}${RV.left.has(k) ? `<b class="s bad" role="alert">${esc(RV.left.get(k))}</b>` : ""}</td>
    ${lock || done || RV.f === "ready" ? "" : `<td><span class="rv-w"><select class="f" data-rvwho="${esc(k)}" aria-label="من خطب"><option value="">اختر</option>${opt.map(o => `<option value="${esc(o)}"${w === o ? " selected" : ""}>${esc(RV_W[o])}</option>`).join("")}</select>${rvNeedWhy(r) ? `<input class="f" data-rvwhy="${esc(k)}" maxlength="200" placeholder="سبب الاحتساب" aria-label="سبب الاحتساب" value="${esc(RV.why.get(k) || "")}">` : ""}</span></td>`}</tr>`; }
function vReview(){
  const m = rvMonth(); if (RV.m !== m && !RV.busy) void rvLoad();
  if (RV.m !== m || (!RV.data && !RV.err)) return `<div class="loading">جارٍ تجهيز المراجعة…</div>`;
  if (RV.err) return `<div class="check warn"><b>${esc(RV.err)}</b><button type="button" class="btn" data-rvload>إعادة المحاولة</button></div>`;
  const D = RV.data, live = D.rows.filter(r => r.state !== "future"), rvCnt = g => live.filter(r => rvGroup(r) === g).length, lock = D.locked || !D.live || !S.canWrite;
  const L = rvRows(), F = [...new Set(live.map(r => r.fri))], sel = L.filter(r => RV.sel.has(rvKey(r))).length, all = L.length > 0 && sel === L.length;
  return (!D.live ? `<div class="check"><b>التسجيل والمكافآت بالنظام من يناير 2027</b><span>هذا الشهر للاطلاع فقط.</span></div>` : D.locked ? `<div class="check ok"><b>كشف هذا الشهر معتمد ومقفل</b><span>للاطلاع فقط.</span></div>` : "") +
    `<div class="toolbar"><div class="seg" role="group" aria-label="حالة الخطب">${RV_F.map(([k, t]) => `<button type="button" data-rvf="${esc(k)}" aria-pressed="${RV.f === k}">${esc(t)} <b class="num">${esc(rvCnt(k))}</b></button>`).join("")}</div>
      <select class="f" id="rv-fri" aria-label="الجمعة"><option value="">كل الجمع</option>${F.map(f => `<option value="${esc(f)}"${RV.fri === f ? " selected" : ""}>${esc(fmt(f))}</option>`).join("")}</select>
      <div class="search"><svg><use href="#i-search"/></svg><input id="rvq" class="f" placeholder="المسجد أو الجالية أو الخطيب" value="${esc(RV.q)}"></div></div>` +
    (!L.length ? `<div class="empty">${RV.f === "done" ? "لم تُؤكَّد خطبة بعد" : "لا خطب في هذه القائمة"}</div>` : `<div class="panel"><div class="table-wrap"><table class="stbl rv-t"><thead><tr>${lock || RV.f === "done" ? "" : `<th class="c">تحديد</th>`}<th>الجمعة</th><th>المسجد</th><th>${RV.f === "done" ? "من خطب" : "المقترح"}</th><th>التسجيل والملاحظات</th>${lock || RV.f === "done" || RV.f === "ready" ? "" : "<th>قرارك</th>"}</tr></thead><tbody>${L.map(r => rvRow(r, lock)).join("")}</tbody></table></div></div>`) +
    (lock || RV.f === "done" || !L.length ? "" : `<div class="toolbar rv-bar"><label class="rv-all"><input type="checkbox" data-rvall${all ? " checked" : ""}> تحديد المعروض</label><span class="count">${sel ? `${sel} من ${L.length}` : ""}</span><button type="button" class="btn btn-primary" data-rvgo${sel ? "" : " disabled"}>تأكيد المحدَّد</button></div>`); }
async function rvGo(btn){
  const rows = rvRows().filter(r => RV.sel.has(rvKey(r))), bad = rows.find(r => !rvPick(r)), nowhy = rows.find(r => rvNeedWhy(r) && (RV.why.get(rvKey(r)) || "").trim().length < 3);
  if (!rows.length) return; if (bad) return toast(`حدّد من خطب في ${bad.mosque}`); if (nowhy) return toast(`اكتب سبب الاحتساب في ${nowhy.mosque}`);
  btn.disabled = true;
  const { data, error } = await sb.rpc("reward_mark_batch", { p_month:RV.m, p_items:rows.map(r => ({ fri:r.fri, kh_id:r.kh_id, who:rvPick(r), seen:r.saved?.at ?? null, why:rvNeedWhy(r) ? RV.why.get(rvKey(r)).trim() : "" })) });
  if (error) { btn.disabled = false; return writeFail(error); }
  RV.left = new Map(data.left.map(x => [x.fri + "|" + x.kh_id, x.why])); for (const r of rows) if (!RV.left.has(rvKey(r))) { RV.sel.delete(rvKey(r)); RV.who.delete(rvKey(r)); }
  toast(data.left.length ? `تأكّد ${arCount(data.saved, "خطبة")}، وبقي ${data.left.length} لسبب مكتوب بجانبها` : `تأكّد ${arCount(data.saved, "خطبة")} ✓`);
  await Promise.all([srLoad(), rvLoad()]); if (S.view === "rewards") render(); }
hookOn("vRewards", h => {
  h = h.replace('<div class="seg" style="flex:none">', `<div class="seg" style="flex:none"><button type="button" data-srtab="review" aria-pressed="${SR.tab === "review"}">مراجعة الشهر</button>`);
  if (SR.tab === "sheet") { const N = [...SR.rows.values()].filter(r => r.fri.startsWith(rvMonth()) && r.who !== "none" && /^بلا تسجيل:/.test(r.note || ""));
    return N.length ? h.replace('<div class="panel sr-sheet"', `<details class="panel"><summary class="panel-h"><b>خطب احتُسبت بلا تسجيل</b><span class="chip">${N.length}</span></summary><div class="list">${N.map(r => `<div class="li"><span class="t">${esc(r.name)}</span><span class="s">${esc(fmt(r.fri) + "، " + r.note.replace(/^بلا تسجيل:\s*/, ""))}</span></div>`).join("")}</div></details>$&`) : h; }
  if (SR.tab !== "review") return h;
  const bar = (h.match(/<div class="toolbar sr-bar">[\s\S]*?<span class="sr-rate">/) || [""])[0].replace(/<span class="sr-rate">$/, "") + "</div>"; return bar + vReview(); }, "add452:vRewards");
document.addEventListener("click", ev => { const t = ev.target.closest?.("[data-rvf],[data-rvload],[data-rvgo],[data-srwhy]"); if (!t) return; const d = t.dataset;
  if (d.rvf) { RV.f = d.rvf; return render(); } if (d.rvload !== undefined) { RV.m = ""; return render(); } if (d.rvgo !== undefined) return void rvGo(t);
  const why = $("#sr-why").value.trim(); if (why.length < 3) return toast("اكتب السبب"); const [k, w, o] = JSON.parse(d.srwhy); closeDrawer(); void srSet(k, w, o, "بلا تسجيل: " + why); });
document.addEventListener("change", ev => { const t = ev.target, d = t.dataset || {};
  if (d.rvsel) { t.checked ? RV.sel.add(d.rvsel) : RV.sel.delete(d.rvsel); return render(); }
  if (d.rvall !== undefined) { for (const r of rvRows()) t.checked ? RV.sel.add(rvKey(r)) : RV.sel.delete(rvKey(r)); return render(); }
  if (d.rvwho) { RV.who.set(d.rvwho, t.value); t.value ? RV.sel.add(d.rvwho) : RV.sel.delete(d.rvwho); return render(); }
  if (t.id === "rv-fri") { RV.fri = t.value; render(); } });
document.addEventListener("input", ev => { const t = ev.target; if (t.dataset?.rvwhy) return void RV.why.set(t.dataset.rvwhy, t.value);
  if (t.id === "rvq") { RV.q = t.value; S.focus = "rvq"; clearTimeout(RV.t); RV.t = setTimeout(render, 200); } });
/* من الجدول القديم: الخادم يطلب سببًا لخطبة بلا تسجيل، فيُسأل عنه الموظف ويُعاد الحفظ به */
function srAskWhy(key, who, other){
  openDrawer("سبب الاحتساب", `<div class="check warn"><b>لا تسجيل صوتي يثبت هذه الخطبة</b><span>يظهر السبب لرئيس القسم قبل اعتماد الكشف.</span></div><label>السبب<input class="f" id="sr-why" maxlength="200"></label>`,
    `<button class="btn btn-primary" data-srwhy="${esc(JSON.stringify([key, who, other || null]))}">حفظ</button><button class="btn btn-ghost" data-close>إلغاء</button>`); }
