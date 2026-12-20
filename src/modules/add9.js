/* ================= v9.8: Friday sermon rewards (record each sermon, monthly reward sheets) ================= */
TITLES.rewards = "مكافآت الخطباء";
const SR = { rows:new Map(), rate:0, y:null, m:null, tab:"grid", q:"", gov:"", loaded:false, pop:null };
const WHO = { pri:["أساسي", "ok", "✓"], bak:["احتياط", "gold", "✓"], other:["بديل", "t1", "✓"], none:["لم تُلقَ", "bad", "✗"] };
const kd = n => (Math.round((+n || 0) * 1000) / 1000).toLocaleString("en", { minimumFractionDigits:3, maximumFractionDigits:3 });
const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
function srMonth(){ if (SR.y === null) { const t = dOf(TODAY); SR.y = t.getFullYear(); SR.m = t.getMonth(); } return [SR.y, SR.m]; }
function fridays(y, m){ const out = []; const d = new Date(y, m, 1); while (d.getMonth() === m) { if (d.getDay() === 5) out.push(isoOf(d)); d.setDate(d.getDate() + 1); } return out; }
async function srLoad(){
  const [a, b] = await Promise.all([sbAll("sermons"), sb.from("settings").select("*").eq("key", "sermon_rate").maybeSingle()]);
  if (!a.error) { SR.rows.clear(); (a.data || []).forEach(r => SR.rows.set(r.fri + "|" + r.kh_id, r)); }
  if (!b.error && b.data) SR.rate = +b.data.value?.kd || 0;
  SR.loaded = true;
}
let srCh = null;
function srLive(){
  if (srCh) sb.removeChannel(srCh);
  srCh = sb.channel("sermons").on("postgres_changes", { event:"*", schema:"public", table:"sermons" }, p => {
    if (p.eventType === "DELETE") { for (const [k, r] of SR.rows) if (r.id === p.old?.id) SR.rows.delete(k); }
    else SR.rows.set(p.new.fri + "|" + p.new.kh_id, p.new);
    if (S.view === "rewards" && $("#drawer").hidden && !SR.pop) render();
  }).subscribe();
}
const khList = () => [...S.khatibs.entries()].sort((a, b) => (a[1].n || 0) - (b[1].n || 0));
function srFilter(L){ const q = nkey(SR.q); return L.filter(([, k]) => (!SR.gov || k.gov === SR.gov) && (!q || qhas([k.mosque, k.pri, k.bak, k.area, k.comm, k.label].join(" "), q))); }
function srPerson(k, who, row){ /* v397: من ألقى الخطبة هو المسجل في سطرها؛ استبدال خطيب المسجد لا ينقل خطب السابق إلى الجديد */
  const cur = String((who === "pri" ? k.pid : who === "bak" ? k.bid : "") || "").trim(); if (who !== "other" && row?.pid && cur && String(row.pid).trim() !== cur) return { name:row.name || "", pid:row.pid, ph:"" };
  if (who === "pri") return { name:k.pri || "", pid:k.pid || "", ph:k.pph || "" }; if (who === "bak") return { name:k.bak || "", pid:k.bid || "", ph:k.bph || "" }; if (who === "other") return { name:row?.name || "", pid:row?.pid || "", ph:"" }; return { name:"", pid:"", ph:"" }; }
function srSheet(){
  const [y, m] = srMonth(); const F = new Set(fridays(y, m));
  const P = new Map();
  for (const r of SR.rows.values()) {
    if (!F.has(r.fri) || r.who === "none" || srPendingReward(r)) continue;
    const k = S.khatibs.get(r.kh_id) || {};
    const per = r.who === "other" ? { name:r.name, pid:r.pid, ph:"" } : srPerson(k, r.who, r);
    const key = (per.pid || nkey(per.name || r.name)) || r.kh_id + r.who;
    const it = P.get(key) || { name:per.name || r.name, pid:per.pid || r.pid, ph:per.ph, mos:new Set(), roles:new Set(), n:0, sum:0, fr:[], sub:[] };
    if (r.who === "other" || r.src === "swap") it.sub.push(`${fmt(r.fri)}${k.mosque ? " " + k.mosque : ""}`);   /* v384: خطب ألقاها بديلًا */
    it.roles.add(r.who); it.n++; it.sum += +r.amount > 0 ? +r.amount : SR.rate; it.mos.add(k.mosque || ""); it.fr.push(r.fri);
    P.set(key, it);
  }
  return [...P.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ar"));
}

function srMissing(sheet){
  const [y, m] = srMonth(); const F = new Set(fridays(y, m)); const have = new Set(), slots = new Set();
  sheet.forEach(p => { if (p.pid) have.add(p.pid); have.add(nkey(p.name)); });
  for (const r of SR.rows.values()) if (F.has(r.fri) && r.who !== "none" && !srPendingReward(r)) slots.add(r.kh_id);
  return khList().filter(([id, k]) => !slots.has(id) && !(k.pid && have.has(k.pid)) && !have.has(nkey(k.pri))).map(([, k]) => k);
}
/* اقتراح من الجدول ليس إلقاءً؛ لا يكتب هذا العرض سجلات ولا يدخل في الحساب. */
const srPendingReward = row => ["swap", "temp", "auto", "khatib"].includes(row?.src);
const srLegacyProposal = row => srPendingReward(row) && row.src !== "khatib";
const srRecordingKey = (fri, mosque) => fri + "|" + nkey(String(mosque || "").replace(/^مسجد\s+/, ""));
const SR_REC = { key:"", data:[], loading:false, err:false };
async function srLoadRecordings(FR){
  const a = FR[0], z = FR.at(-1), scope = String(S.me?.id || "") + "|" + a;
  if (SR_REC.key === scope) return;
  SR_REC.key = scope; SR_REC.data = []; SR_REC.loading = true; SR_REC.err = false;
  try {
    const r = await sbAll("sermon_recs", { select:"id,fri,mosque,khatib,proof,dept", filter:q => q.eq("kind", "sermon").eq("dept", "com_m").gte("fri", a).lte("fri", z), order:[["id",true]] });
    if (SR_REC.key !== scope) return;
    SR_REC.err = !!r.error || r.complete === false;
    SR_REC.data = (r.data || []).filter(x => x.mosque && x.khatib && !x.proof?.withdrawn && x.proof?.ref_dec?.ok !== false);
  } catch (_) { if (SR_REC.key === scope) SR_REC.err = true; }
  finally { if (SR_REC.key === scope) { SR_REC.loading = false; if (S.view === "rewards" && $("#drawer").hidden && !SR.pop) render(); } }
}
function srProposal(fri, id){
  const w = KS.swaps.get(fri + "|" + id);
  if (w) return { name:w.sub_name || "", source:"جدول الاستبدال" };
  const t = ktActive(id, fri);
  return t ? { name:t.name || "", source:"جدول الخطيب المؤقت" } : null;
}
function srDeliveryStatus(r){
  if (!r) return "لم يؤكّد الموظف الإلقاء";
  if (r.src === "khatib") return "إفادة الخطيب؛ بانتظار تأكيد الموظف" + (r.name ? " (" + r.name + ")" : "");
  if (srLegacyProposal(r)) return "سجل آلي سابق؛ يحتاج تحققًا" + (r.name ? " (" + r.name + ")" : "");
  if (r.who === "none") return "سُجّل أنها لم تُلقَ";
  const name = r.name || "";
  return name ? "المسجّل أنه خطب: " + name : "الإلقاء مسجّل بلا اسم؛ يحتاج مراجعة";
}
function srProposalPanel(FR, L){
  if (!KS.loaded || !KT.loaded) return "";
  if (!KS.ok || !KT.ok) return `<p class="s" role="status">تعذّر تحميل بعض المقترحات. أعد تحميل الصفحة قبل المراجعة.</p>`;
  const list = [], byMosque = new Map(), consumed = new Set(), recordings = new Map();
  for (const [, k] of khList()) { const m = srRecordingKey("", k.mosque); byMosque.set(m, (byMosque.get(m) || 0) + 1); }
  for (const x of SR_REC.data) {
    const key = srRecordingKey(x.fri, x.mosque);
    if (!recordings.has(key)) recordings.set(key, new Set());
    recordings.get(key).add(x.khatib);
  }
  for (const [id, k] of L) for (const fri of FR) {
    const key = fri + "|" + id, r = SR.rows.get(key), p = srProposal(fri, id);
    const mk = srRecordingKey(fri, k.mosque);
    const names = byMosque.get(srRecordingKey("", k.mosque)) === 1 ? recordings.get(mk) : null;
    if (names) consumed.add(mk);
    if (!p && !names && !srPendingReward(r) && r?.who !== "other" && r?.who !== "bak") continue;
    const draft = [names && "التسجيل: " + [...names].join("، "), p && (p.name || "لم يُحدد بديل") + " · " + p.source, srPendingReward(r) && r.name && "سجل سابق: " + r.name].filter(Boolean);
    list.push({ fri, mosque:k.mosque, text:draft.join(" | "), status:srDeliveryStatus(r), key });
  }
  if (L.length === byMosque.size || SR.tab === "sheet") for (const x of SR_REC.data) {
    const mk = srRecordingKey(x.fri, x.mosque);
    if (consumed.has(mk) || !FR.includes(x.fri)) continue; consumed.add(mk);
    list.push({ fri:x.fri, mosque:x.mosque, text:"التسجيل: " + [...recordings.get(mk)].join("، "), status:"اسم المسجد غير مطابق بشكل فريد؛ يحتاج مراجعة", key:"" });
  }
  return `<details class="panel sr-proposals"><summary class="panel-h"><b>مقترحات الخطباء ومكان الإلقاء</b><span class="chip">${esc(String(list.length))}</span></summary><div class="sr-h"><span class="s">المقترحات لا تملأ خانة المكافأة. تُحتسب الخطبة فقط بعد أن يسجّل الموظف من ألقاها.</span>${SR_REC.loading ? '<span class="s">جارٍ تحميل بيانات التسجيلات…</span>' : SR_REC.err ? '<span class="s">لم يكتمل تحميل التسجيلات. أعد تحميل الصفحة للمراجعة.</span>' : ""}</div>${list.length ? `<div class="table-wrap"><table class="stbl"><thead><tr><th>الجمعة</th><th>المسجد</th><th>الخطيب المقترح</th><th>حالة الإلقاء</th></tr></thead><tbody>${list.map(x => `<tr><td>${esc(fmt(x.fri))}</td><td>${esc(x.mosque || "—")}</td><td>${esc(x.text || "—")}</td><td>${esc(x.status)}${S.canWrite && x.key && x.fri <= TODAY ? ` <button type="button" class="btn btn-ghost" data-src="${esc(x.key)}">مراجعة الإلقاء</button>` : ""}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">لا مقترحات في هذا العرض</div>`}</details>`;
}
function vRewards(){
  if (!SR.loaded) { srLoad().then(() => { srLive(); if (S.view === "rewards") render(); }); return `<div class="loading">جارٍ تحميل سجل الخطب…</div>`; }
  const [y, m] = srMonth(); const FR = fridays(y, m); const L = srFilter(khList());
  const done = L.reduce((n, [id]) => n + FR.filter(f => SR.rows.has(f + "|" + id) && !srPendingReward(SR.rows.get(f + "|" + id))).length, 0), total = L.length * FR.length;
  if (FR.length && (SR.tab === "grid" || SR.tab === "sheet")) void srLoadRecordings(FR);
  const proposals = srProposalPanel(FR, SR.tab === "sheet" ? khList() : L);
  const sheet = srSheet(); const sum = sheet.reduce((s, p) => s + p.sum, 0), cnt = sheet.reduce((s, p) => s + p.n, 0);
  const head = `<div class="toolbar sr-bar">
    <div class="seg" style="flex:none"><button type="button" data-srtab="grid" aria-pressed="${SR.tab === "grid"}">تسجيل الخطب</button><button type="button" data-srtab="sheet" aria-pressed="${SR.tab === "sheet"}">كشف المكافآت</button></div>
    <button class="btn btn-ghost" data-srm="1">‹ السابق</button><h3 class="sr-month">${MONTHS[m]} ${y}</h3><button class="btn btn-ghost" data-srm="-1">التالي ›</button><button class="btn btn-ghost" data-srm="0">الشهر الحالي</button>
    <span class="sr-rate">قيمة الخطبة: <b class="num">${SR.amtHidden ? "محجوبة" : SR.rate ? kd(SR.rate) + " د.ك" : "غير محددة"}</b>${S.admin ? ` <button class="btn btn-ghost" data-srrate>تعديل</button>` : ""}</span></div>`;
  const kpis = `<div class="kpis">${[["خطب الشهر", FR.length + " جمعة"], ["المسجّل", `${done} / ${total}`], ["خطب مستحقة", cnt], ["إجمالي المكافآت", SR.amtHidden ? "محجوب" : SR.rate ? kd(sum) + " د.ك" : "—"]].map(([a, b], i) => `<div class="kpi"${i === 3 ? ' style="--k:var(--gold)"' : ""}><span>${a}</span><b class="num" style="font-size:26px">${b}</b></div>`).join("")}</div>`;
  const warn = !SR.rate && !SR.amtHidden ? `<div class="check warn"><b>حدّد قيمة مكافأة الخطبة</b><span>${S.admin ? "اضغط «تعديل» بجانب «قيمة الخطبة» لإدخال المبلغ بالدينار الكويتي." : "يحدّدها مدير النظام."} إلى ذلك الحين يظهر عدد الخطب فقط.</span></div>` : "";
  if (SR.tab === "sheet") { const miss = srMissing(sheet);
    return head + kpis + warn + proposals + srSheetHTML(sheet, y, m, sum, cnt) + (miss.length ? `<div class="panel sr-miss"><div class="sr-h"><b>لم يسلّموا تقرير الشهر (${miss.length})</b><span class="s">خطباء مسجّلون ليس لهم أي خطبة في هذا الشهر</span></div><div class="table-wrap"><table class="stbl"><thead><tr><th>م</th><th>الخطيب</th><th>المسجد</th><th>الهاتف</th></tr></thead><tbody>${miss.map((k, i) => `<tr><td class="n">${i + 1}</td><td class="nm">${esc(k.pri || "—")}</td><td class="s2">${esc(k.mosque || "")}</td><td class="num">${esc(k.pph || "")}</td></tr>`).join("")}</tbody></table></div></div>` : ""); }
  return head + kpis + warn + proposals + `<div class="toolbar"><div class="search"><svg><use href="#i-search"/></svg><input id="srq" class="f" placeholder="ابحث بالمسجد أو الخطيب…" value="${esc(SR.q)}"></div>
    <select class="f" id="srgov">${opts(GOVS, SR.gov, "كل المحافظات")}</select>
    ${S.canWrite ? `${srAutoRows().length ? `<button class="btn btn-ghost" data-srunauto>${icon("i-ban")} إلغاء التعبئة التلقائية (${srAutoRows().length})</button>` : ""}` : ""}
    <span class="legend">${Object.entries(WHO).map(([k, [l, c]]) => `<span><i class="dot" style="background:var(--${c === "t1" ? "t1" : c})"></i>${l}</span>`).join("")}</span></div>
  <div class="panel"><div class="table-wrap"><table class="sr-grid" data-cards="م|المسجد|الأساسي|الاحتياط|${FR.map(f => fmt(f).slice(0, 5)).join("|")}|المستحق"><thead><tr><th>م</th><th>المسجد</th><th>الخطيب الأساسي</th><th>الاحتياط</th>${FR.map(f => `<th class="c">الجمعة<br><span class="num">${fmt(f).slice(0, 5)}</span></th>`).join("")}<th class="c">المستحق</th></tr></thead><tbody>
  ${L.map(([id, k], i) => { let n = 0; const cells = FR.map(f => { const raw = SR.rows.get(f + "|" + id), r = srPendingReward(raw) ? null : raw; if (r && r.who !== "none") n++;
      const w = r ? WHO[r.who] : null; return `<td class="c"><button type="button" class="sr-cell ${w ? w[1] : ""}" data-src="${f}|${esc(id)}" title="${r ? esc(w[0] + (r.name ? "، " + r.name : "")) : srPendingReward(raw) ? "مقترح فقط؛ خانة المكافأة فارغة" : "غير مسجل"}"${S.canWrite ? "" : " disabled"}>${w ? w[2] + " " + w[0] : "—"}</button></td>`; }).join("");
    return `<tr><td class="n">${i + 1}</td><td class="nm">${esc(k.mosque)}<span class="s">${esc([k.area, k.gov].filter(Boolean).join(" · "))}</span></td><td>${esc(k.pri || "—")}</td><td>${esc(k.bak || "—")}</td>${cells}<td class="c num"><b>${n}</b>${SR.rate && n ? `<span class="s">${kd(n * SR.rate)}</span>` : ""}</td></tr>`; }).join("")}
  </tbody></table></div></div>`;
}
var srSheetHTML;
async function srSet(key, who, other){
  const [fri, kh] = key.split("|"); const k = S.khatibs.get(kh) || {};
  if (!who) { const r = SR.rows.get(key); if (!r) return; const { error } = await sb.from("sermons").delete().eq("id", r.id); if (error) return writeFail(error); SR.rows.delete(key); return render(); }
  const per = who === "other" ? { name:other?.name || "", pid:other?.pid || "" } : srPerson(k, who);
  const row = { fri, kh_id:kh, who, name:per.name, pid:per.pid, amount:who === "none" ? 0 : SR.rate, note:"", src:null }; /* تعديل يدوي: لم تعد تعبئة تلقائية */
  const { data, error } = await sb.from("sermons").upsert(row, { onConflict:"fri,kh_id" }).select().single();
  if (error) return writeFail(error);
  SR.rows.set(key, data || row); render();
}
function srPop(btn){
  srPopClose();
  const key = btn.dataset.src; const r = SR.rows.get(key); const k = S.khatibs.get(key.split("|")[1]) || {};
  const p = document.createElement("div"); p.className = "sr-pop"; SR.pop = p;
  p.innerHTML = `<b>${esc(k.mosque || "")}، ${fmt(key.split("|")[0])}</b>
    <button type="button" data-srw="pri" class="ok">✓ ألقاها الأساسي: ${esc(k.pri || "—")}</button>
    <button type="button" data-srw="bak" class="gold">✓ ألقاها الاحتياط: ${esc(k.bak || "—")}</button>
    <div class="sr-other"><input class="f" id="sr-oname" placeholder="خطيب بديل: الاسم" value="${esc(r?.who === "other" ? r.name : "")}"><input class="f" id="sr-opid" placeholder="الرقم المدني" inputmode="numeric" value="${esc(r?.who === "other" ? r.pid : "")}"><button type="button" data-srw="other" class="t1">حفظ البديل</button></div>
    <button type="button" data-srw="none" class="bad">✗ لم تُلقَ خطبة</button>
    ${r ? `<button type="button" data-srw="" class="clr">مسح التسجيل</button>` : ""}`;
  document.body.appendChild(p);
  const b = btn.getBoundingClientRect(); const w = 300;
  p.style.top = Math.min(window.innerHeight - p.offsetHeight - 10, b.bottom + 6) + "px";
  p.style.left = Math.max(10, Math.min(window.innerWidth - w - 10, b.left + b.width / 2 - w / 2)) + "px";
  p.dataset.key = key;
}
function srPopClose(){ SR.pop?.remove(); SR.pop = null; }
/* JL-SR-UNAUTO (طلب يوسف 06/12/2026): «إلغاء التعبئة التلقائية» بجانبها في السجل والمكافآت.
   يلغي التعبئة التلقائية بالكامل في الشهر المعروض (وبحسب البحث والمحافظة): يحذف كل خطبها، ولا يمسّ ما سُجّل أو عُدّل يدويًا.
   المعبّأ تلقائيًا: src = "auto"، وما عُبّئ قبل هذه العلامة يُعرف بأنه دفعة: 3 خطب فأكثر للأساسي بلا ملاحظة بنفس لحظة الحفظ. */
function srAutoRows(){ const [y, m] = srMonth(), FR = new Set(fridays(y, m)), ids = new Set(srFilter(khList()).map(([id]) => id));
  const L = [...SR.rows.values()].filter(r => FR.has(r.fri) && ids.has(r.kh_id));
  const batch = new Map(); for (const r of L) if (!r.src && r.who === "pri" && !r.note && r.updated_at) batch.set(r.updated_at, (batch.get(r.updated_at) || 0) + 1);
  return L.filter(r => r.src === "auto" || (r.updated_at && !r.src && r.who === "pri" && !r.note && batch.get(r.updated_at) >= 3)); }
var srUnAuto;
function srRate(){
  S.form = { kind:"srrate" };
  openDrawer("قيمة مكافأة الخطبة", `${fld("sr-rate", "قيمة الخطبة الواحدة (دينار كويتي)", `<input class="f" id="sr-rate" type="number" step="0.001" min="0" dir="ltr" value="${SR.rate || ""}">`, "تُطبّق على الخطب الجديدة وعلى الخطب المسجلة بدون قيمة.")}
    <label class="pv-t"><input type="checkbox" id="sr-apply"> طبّقها أيضًا على كل خطب الشهر المعروض</label>`,
    `<button class="btn btn-primary" data-srratesave>حفظ</button><button class="btn btn-ghost" data-close>إلغاء</button>`);
}
async function srRateSave(){
  const v = +$("#sr-rate").value; if (!(v >= 0)) return toast("أدخل قيمة صحيحة");
  const { error } = await setSave("sermon_rate", { kd:v }); if (error) return writeFail(error);
  SR.rate = v;
  if ($("#sr-apply").checked) { const [y, m] = srMonth(); const F = fridays(y, m); const upd = [...SR.rows.values()].filter(r => F.includes(r.fri) && r.who !== "none").map(r => ({ ...r, amount:v }));
    for (let i = 0; i < upd.length; i += 200) { const { error:e2 } = await sb.from("sermons").upsert(upd.slice(i, i + 200).map(({ id, updated_at, updated_by, ...x }) => x), { onConflict:"fri,kh_id" }); if (e2) return writeFail(e2); }
    upd.forEach(r => SR.rows.set(r.fri + "|" + r.kh_id, r)); }
  closeDrawer(); toast("حُفظت قيمة الخطبة"); render();
}
var srXls;
document.addEventListener("click", ev => {
  if (SR.pop && !ev.target.closest(".sr-pop") && !ev.target.closest("[data-src]")) srPopClose();
  const t = ev.target.closest("button"); if (!t) return;
  if (t.dataset.srtab) { SR.tab = t.dataset.srtab; return render(); }
  if (t.dataset.srm !== undefined) { const [y, m] = srMonth(); if (t.dataset.srm === "0") { SR.y = null; srMonth(); } else { const d = new Date(y, m - +t.dataset.srm, 1); SR.y = d.getFullYear(); SR.m = d.getMonth(); } return render(); }
  if (t.dataset.src) { if (S.canWrite) srPop(t); return; }
  if (t.dataset.srw !== undefined && SR.pop) { const key = SR.pop.dataset.key; const w = t.dataset.srw; const other = w === "other" ? { name:$("#sr-oname").value.trim(), pid:$("#sr-opid").value.trim() } : null; if (w === "other" && !other.name) return toast("اكتب اسم الخطيب البديل"); srPopClose(); return srSet(key, w, other); }
  if (t.dataset.srunauto !== undefined) return srUnAuto();
  if (t.dataset.srrate !== undefined) return srRate();
  if (t.dataset.srratesave !== undefined) return srRateSave();
  if (t.dataset.srxls !== undefined) return srXls();
  if (t.dataset.srprint !== undefined) { printSheet(); return; }
});
document.addEventListener("input", ev => { if (ev.target.id === "srq") { SR.q = ev.target.value; S.focus = "srq"; clearTimeout(SR.t); SR.t = setTimeout(render, 200); } });
document.addEventListener("change", ev => { if (ev.target.id === "srgov") { SR.gov = ev.target.value; render(); } });
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && SR.pop) srPopClose(); });
hookOn("palAll", A0 => { const A = A0; A.splice(2, 0, { g:"إجراءات", t:"كشف مكافآت الخطباء", s:"تسجيل خطب الجمعة والكشف الشهري", ic:"i-mic", run:() => go("rewards"), txt:"مكافات مكافآت خطباء خطبة جمعة كشف رواتب" }); return A; }, "add9:_palAll9");
hookOn("boot9", () => { srLoad().then(srLive).catch(e => (logErr("add9", e))); }, "add9:_boot9s");
/* طباعة الورقة وحدها بلا القوائم */
const printSheet = () => { document.body.classList.add("print-sheet"); setTimeout(() => { window.print(); setTimeout(() => document.body.classList.remove("print-sheet"), 500); }, 50); };
