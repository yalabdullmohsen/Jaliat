/* ================= v9.8: Friday sermon rewards (record each sermon, monthly reward sheets) ================= */
TITLES.rewards = "مكافآت الخطباء";
const SR_REWARD_KWD = 20;
const SR = { rows:new Map(), rate:0, y:null, m:null, tab:"grid", q:"", gov:"", loaded:false, complete:false, amtHidden:true, scope:"", generation:0, busy:null, pop:null };
const WHO = { pri:["أساسي", "ok", "✓"], bak:["احتياط", "gold", "✓"], other:["بديل", "t1", "✓"], none:["لم تُلقَ", "bad", "✗"] };
const kd = n => (Math.round((+n || 0) * 1000) / 1000).toLocaleString("en", { minimumFractionDigits:3, maximumFractionDigits:3 });
const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
function srMonth(){ if (SR.y === null) { const t = dOf(TODAY); SR.y = t.getFullYear(); SR.m = t.getMonth(); } return [SR.y, SR.m]; }
function fridays(y, m){ const out = []; const d = new Date(y, m, 1); while (d.getMonth() === m) { if (d.getDay() === 5) out.push(isoOf(d)); d.setDate(d.getDate() + 1); } return out; }
const srDataScope = () => S.me?.id ? String(S.me.id) + "|" + jlSec() : "";
function srResetData(){
  ++SR.generation; SR.scope = ""; SR.rows.clear(); SR.loaded = false; SR.complete = false; SR.amtHidden = true; SR.rate = 0; SR.busy = null;
  if (srCh) { sb.removeChannel(srCh); srCh = null; }
  clearTimeout(srLiveTimer); srLiveTimer = null;
  srInvalidateSubstitutes(); ++SR_REC.gen; SR_REC.key = ""; SR_REC.data = []; SR_REC.loading = false; SR_REC.err = false;
  srPopClose();
}
async function srLoad(){
  const scope = srDataScope();
  if (!scope) return false;
  if (SR.scope !== scope) { srResetData(); SR.scope = scope; }
  if (SR.busy) return SR.busy;
  const gen = SR.generation, current = () => gen === SR.generation && scope === srDataScope() && scope === SR.scope;
  SR.complete = false; SR.amtHidden = true; SR.rate = 0;
  const pending = Promise.resolve().then(async () => {
    const [a, b] = await Promise.all([sbAll("sermons"), sb.from("settings").select("*").eq("key", "sermon_rate").maybeSingle()]);
    if (!current()) return false;
    if (a.error || a.complete !== true || !Array.isArray(a.data)) throw new Error("Incomplete sermon records");
    const rows = a.data.map(r => ({ ...r }));
    if (rows.some(r => !r.fri || !r.kh_id || r.dept !== jlSec()) || new Set(rows.map(r => r.fri + "|" + r.kh_id)).size !== rows.length) throw new Error("Invalid sermon scope or duplicate slot");
    const amt = typeof srReadAmounts === "function" ? await srReadAmounts(rows) : { hidden:true };
    if (!current()) return false;
    SR.rows = new Map(rows.map(r => [r.fri + "|" + r.kh_id, r]));
    SR.rate = !b.error && b.data ? +b.data.value?.kd || 0 : 0;
    SR.amtHidden = amt.hidden;
    if (SR.amtHidden) for (const r of SR.rows.values()) delete r.amount;
    SR.loaded = true; SR.complete = true;
    return true;
  }).catch(e => {
    if (current()) { SR.rows.clear(); SR.loaded = true; SR.complete = false; logErr("rewards:load", e); }
    return false;
  }).finally(() => { if (SR.busy === pending) SR.busy = null; });
  SR.busy = pending; return pending;
}
let srCh = null, srLiveTimer = null;
function srLive(){
  if (srCh) sb.removeChannel(srCh);
  const scope = srDataScope(); if (!scope) return;
  srCh = sb.channel("sermons").on("postgres_changes", { event:"*", schema:"public", table:"sermons" }, () => {
    if (scope !== srDataScope() || SR.scope !== scope) return;
    // لا نعتمد حمولة البث الحي كإثبات صلاحية المبالغ أو اكتمال القائمة.
    ++SR.generation; SR.busy = null; SR.complete = false; SR.amtHidden = true;
    clearTimeout(srLiveTimer);
    srLiveTimer = setTimeout(async () => { if (scope !== srDataScope()) return; await srLoad(); if (scope === srDataScope() && S.view === "rewards" && $("#drawer").hidden && !SR.pop) render(); }, 180);
  }).subscribe();
}
const khList = () => [...S.khatibs.entries()].sort((a, b) => (a[1].n || 0) - (b[1].n || 0));
function srFilter(L){ const q = nkey(SR.q); return L.filter(([, k]) => (!SR.gov || k.gov === SR.gov) && (!q || qhas([k.mosque, k.pri, k.bak, k.area, k.comm, k.label].join(" "), q))); }
function srPerson(k, who, row){ /* v397: من ألقى الخطبة هو المسجل في سطرها؛ استبدال خطيب المسجد لا ينقل خطب السابق إلى الجديد */
  const cur = String((who === "pri" ? k.pid : who === "bak" ? k.bid : "") || "").trim(); if (who !== "other" && row?.pid && cur && String(row.pid).trim() !== cur) return { name:row.name || "", pid:row.pid, ph:"" };
  if (who === "pri") return { name:k.pri || "", pid:k.pid || "", ph:k.pph || "" }; if (who === "bak") return { name:k.bak || "", pid:k.bid || "", ph:k.bph || "" }; if (who === "other") return { name:row?.name || "", pid:row?.pid || "", ph:"" }; return { name:"", pid:"", ph:"" }; }
function srSheet(month){
  const [y, m] = month || srMonth(); const F = new Set(fridays(y, m));
  const P = new Map();
  for (const r of SR.rows.values()) {
    if (!F.has(r.fri) || r.who === "none" || srPendingReward(r)) continue;
    const k = S.khatibs.get(r.kh_id) || {};
    const pid = String(r.pid || "").trim(), name = String(r.name || "").trim();
    // لا ندمج أسماء متشابهة بلا رقم مدني، ولا ننقل إلقاءً سابقًا إلى الخطيب الحالي.
    const key = /^[0-9]{12}$/.test(pid) ? "cid:" + pid : "slot:" + r.kh_id + "|" + r.fri;
    const it = P.get(key) || { name:name || "—", pid, ph:"", mos:new Set(), roles:new Set(), n:0, sum:0, fr:[], sub:[] };
    if (r.who === "other") it.sub.push(`${fmt(r.fri)}${k.mosque ? " " + k.mosque : ""}`);
    const amount = r.amount == null || r.amount === "" ? NaN : Number(r.amount);
    it.roles.add(r.who); it.n++;
    it.sum = SR.amtHidden || it.sum === null || !Number.isFinite(amount) || amount < 0 ? null : it.sum + amount;
    it.mos.add(k.mosque || ""); it.fr.push(r.fri);
    P.set(key, it);
  }
  return [...P.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ar"));
}

const srTotal = sheet => sheet.some(r => r.sum === null) ? null : sheet.reduce((n, r) => n + r.sum, 0);
const srMoney = v => SR.amtHidden ? "محجوب" : v === null ? "يحتاج مراجعة" : kd(v);
function srReady(){ return SR.scope === srDataScope() && !!SR.scope && SR.loaded && SR.complete === true; }
function srValidSheet(sheet){ return srReady() && !SR.amtHidden && SR.rate === SR_REWARD_KWD &&
  srRewardMismatch(SR.rows.values(), fridays(...srMonth())) === 0 && !srDuplicateSlots(srMonth()) &&
  sheet.every(p => /^[0-9]{12}$/.test(p.pid) && Number.isFinite(p.sum) && p.sum === p.n * SR_REWARD_KWD); }
/* استعراض فقط: لا تصحّح مبالغ مسجلة تلقائيًا ولا تكشفها لمن حُجبت عنه. */
function srDuplicateSlots(month){
  const dates = new Set(fridays(...month)), seen = new Set();
  for (const row of SR.rows.values()) {
    if (!dates.has(row.fri) || row.who === "none" || srPendingReward(row)) continue;
    const key = row.fri + "|" + row.pid;
    if (seen.has(key)) return true;
    seen.add(key);
  }
  return false;
}
function srRewardMismatch(rows, fridaysOfMonth){
  const dates = new Set(fridaysOfMonth);
  return [...rows].filter(r => dates.has(r.fri) && !srPendingReward(r) && (r.amount == null || r.amount === "" || Number(r.amount) !== (r.who === "none" ? 0 : SR_REWARD_KWD))).length;
}
function srMissing(sheet, month){
  const [y, m] = month || srMonth(); const F = new Set(fridays(y, m)); const have = new Set(), slots = new Set();
  sheet.forEach(p => { if (srCivil(p.pid)) have.add(srCivil(p.pid)); });
  for (const r of SR.rows.values()) if (F.has(r.fri) && r.who !== "none" && !srPendingReward(r)) slots.add(r.kh_id);
  return khList().filter(([id, k]) => !slots.has(id) && !(srCivil(k.pid) && have.has(srCivil(k.pid)))).map(([, k]) => k);
}
/* اقتراح من الجدول ليس إلقاءً؛ لا يكتب هذا العرض سجلات ولا يدخل في الحساب. */
const srPendingReward = row => ["swap", "temp", "auto", "khatib"].includes(row?.src);
const srLegacyProposal = row => srPendingReward(row) && row.src !== "khatib";
const srRecordingKey = (fri, mosque) => fri + "|" + nkey(String(mosque || "").replace(/^مسجد\s+/, ""));
const SR_REC = { key:"", data:[], loading:false, err:false, gen:0 };
async function srLoadRecordings(FR, force = false){
  const a = FR[0], z = FR.at(-1), dept = jlSec(), scope = String(S.me?.id || "") + "|" + dept + "|" + a;
  if (SR_REC.key === scope && !force) return;
  const gen = ++SR_REC.gen; SR_REC.key = scope; SR_REC.data = []; SR_REC.loading = true; SR_REC.err = false;
  try {
    const r = await sbAll("sermon_recs", { select:"id,fri,mosque,khatib,comm,proof,dept,path,secs", filter:q => q.eq("kind", "sermon").eq("dept", dept).gte("fri", a).lte("fri", z), order:[["id",true]] });
    if (SR_REC.gen !== gen || scope !== srScopes(jlSec()) + a) return;
    SR_REC.err = !!r.error || r.complete !== true || !Array.isArray(r.data);
    SR_REC.data = (SR_REC.err ? [] : r.data).filter(x => x.mosque && x.khatib && !x.proof?.withdrawn && x.proof?.ref_dec?.ok !== false);
  } catch (_) { if (SR_REC.gen === gen) SR_REC.err = true; }
  finally { if (SR_REC.gen === gen) { SR_REC.loading = false; srRefreshPopEvidence(); if (S.view === "rewards" && $("#drawer").hidden && !SR.pop) render(); } }
}
/* البديل المعتمد اختيار يدوي فقط. التواريخ من صفوف الجمع المعتمدة، لا من سجل المكافآت أو التسجيلات. */
const SR_SUB = { key:"", rows:new Map(), loading:false, err:false, gen:0 };
function srInvalidateSubstitutes(){ ++SR_SUB.gen; SR_SUB.key = ""; SR_SUB.rows.clear(); }
const srSubSelect = "id,req_id,dept,kh_id,fri,sub_name,sub_cid";
const srApproveSelect = "id,status,source:data->>src,kind:data->>kind";
const srCivil = s => /^[0-9]{12}$/.test(String(s || "").trim()) ? String(s).trim() : "";
const srPortalApproved = r => r?.status === "معتمد" && (r.source ?? r.data?.src) === "portal" && (r.kind ?? r.data?.kind) === "استبدال خطيب";
const srScopes = dept => String(S.me?.id || "") + "|" + dept + "|";
function srApprovedSub(key){
  return SR_SUB.key.startsWith(srScopes(jlSec())) ? SR_SUB.rows.get(key) || null : null;
}
function srSubRows(current, all, approved, dept){
  const groups = new Map(), result = new Map(), reqs = new Map(approved.filter(srPortalApproved).map(r => [r.id, r]));
  const gid = x => JSON.stringify([x.req_id, x.kh_id, srCivil(x.sub_cid)]);
  for (const x of all) {
    if (x.dept !== dept || !reqs.has(x.req_id) || !srCivil(x.sub_cid) || !x.sub_name?.trim()) continue;
    const id = gid(x);
    if (!groups.has(id)) groups.set(id, new Set());
    groups.get(id).add(x.fri);
  }
  for (const x of current) {
    const F = [...(groups.get(gid(x)) || [])].sort(), i = F.indexOf(x.fri);
    if (x.dept === dept && i >= 0 && x.sub_name?.trim()) result.set(x.fri + "|" + x.kh_id, { ...x, count:F.length, index:i + 1, from:F[0], until:F.at(-1) });
  }
  return result;
}
async function srLoadSubstitutes(FR){
  const a = FR[0], z = FR.at(-1), dept = jlSec(), scope = srScopes(dept) + a;
  if (SR_SUB.key === scope) return;
  const gen = ++SR_SUB.gen; SR_SUB.key = scope; SR_SUB.rows = new Map(); SR_SUB.loading = true; SR_SUB.err = false;
  const get = (table, select, filter) => sbAll(table, { select, filter });
  const rows = r => { if (r.error || r.complete !== true || !Array.isArray(r.data)) throw r.error || new Error("Incomplete substitutions"); return r.data || []; };
  try {
    const current = rows(await get("khatib_swaps", srSubSelect, q => q.eq("dept", dept).gte("fri", a).lte("fri", z).not("req_id", "is", null)));
    const ids = [...new Set(current.map(x => x.req_id).filter(Boolean))], all = [], approved = [];
    for (let i=0; i<ids.length; i+=40) {
      const batch = ids.slice(i, i + 40);
      const [x, y] = await Promise.all([
        get("khatib_swaps", srSubSelect, q => q.eq("dept", dept).in("req_id", batch)),
        get("requests", srApproveSelect, q => q.eq("dept", dept).eq("status", "معتمد").in("id", batch))
      ]);
      all.push(...rows(x)); approved.push(...rows(y));
    }
    if (SR_SUB.gen === gen) SR_SUB.rows = srSubRows(current, all, approved, dept);
  } catch (e) { if (SR_SUB.gen === gen) { SR_SUB.err = true; logErr("rewards:substitution", e); } }
  finally { if (SR_SUB.gen === gen) { SR_SUB.loading = false; srRefreshPopEvidence(); } }
}
function srAudioStatus(fri, id, who, sub) {
  const k = S.khatibs.get(id) || {};
  const roles = { pri:[k.pri, srCivil(k.pid)], bak:[k.bak, srCivil(k.bid)], approved:[sub?.sub_name, srCivil(sub?.sub_cid)] };
  const [name, cid] = roles[who] || [];
  return srEvidenceStatus(fri, id, name, cid);
}
function srRecordedAudioStatus(row){
  return srEvidenceStatus(row.fri, row.kh_id, row.name, srCivil(row.pid));
}
function srEvidenceStatus(fri, id, name, cid){
  const dept = jlSec(), k = S.khatibs.get(id) || {}, person = fsName(name || "");
  if (!person || /^[-—]+$/.test(person)) return ["na", "لا يوجد اسم محدد"];
  if (fri > TODAY) return ["na", "الجمعة لم تحن بعد"];
  const scope = srScopes(dept);
  if (!SR_REC.key.startsWith(scope) || SR_REC.key.slice(scope.length, scope.length + 7) !== fri.slice(0, 7) || SR_REC.loading) return ["unknown", "جارٍ التحقق من التسجيل"];
  if (SR_REC.err) return ["unknown", "تعذّر التحقق من التسجيل"];
  const key = srRecordingKey(fri, k.mosque);
  if (!srRecordingKey("", k.mosque).slice(1)) return ["unknown", "اسم المسجد غير محدد"];
  const peers = [...S.khatibs].filter(([, o]) => srRecordingKey(fri, o.mosque) === key);
  let uncertain = false, review = false, audioGone = false;
  for (const r of SR_REC.data) {
    const proof = r.proof || {};
    if (r.dept !== dept || srRecordingKey(r.fri, r.mosque) !== key || fsName(r.khatib) !== person || !r.path ||
      proof.withdrawn || proof.ref_dec?.ok === false) continue;
    // قبل إثبات الرفع بالعقد الحالي، سجّل مسجل البوابة القديم مسار ملف فعلي ومدة موجبة.
    const received = proof.uploaded && Number(proof.bytes) > 0;
    const legacy = !proof.uploaded && /^portal\/[^/]+\/.+/.test(r.path) && Number(r.secs) > 0;
    if (!received && !legacy) { uncertain = true; continue; }
    const recComm = nkey(r.comm || ""), ourComm = nkey(k.comm || "");
    if (recComm && ourComm && recComm !== ourComm) continue;
    if (peers.length > 1 && (!recComm || !ourComm || peers.filter(([, o]) => nkey(o.comm || "") === recComm).length !== 1)) { uncertain = true; continue; }
    const recCid = srCivil(proof.civil);
    if (cid && recCid && cid !== recCid) { uncertain = true; continue; }
    if (proof.audio_gone) { audioGone = true; continue; }
    if ((proof.ref || proof.check) && proof.ref_dec?.ok !== true) { review = true; continue; }
    // بيانات تسجيل قديمة بلا رقم مدني لا تثبت هوية الخطيب؛ تظل للمراجعة اليدوية.
    if (!cid || !recCid) { review = true; continue; }
    return ["yes", "تسجيل مطابق في السجل"];
  }
  return review ? ["review", "وصل التسجيل؛ يحتاج مراجعة"] : uncertain ? ["unknown", "يوجد تسجيل ولم تتأكد مطابقته"] : audioGone ? ["no", "التسجيل غير متاح؛ لا يعتمد عليه للمكافأة"] : ["no", "لا يوجد تسجيل صوتي مطابق"];
}
function srReviewRows(y, m){
  const F = new Set(fridays(y, m).filter(f => f >= SERM_SINCE && f <= TODAY));
  return [...SR.rows.values()].filter(r => F.has(r.fri) && r.who !== "none" && !srPendingReward(r))
    .map(row => { const [state,label] = srRecordedAudioStatus(row); return { row,state,label }; }).filter(r => r.state !== "yes");
}
async function srReviewRecordings(y,m){
  const F = fridays(y,m);
  if (!F.some(f => f >= SERM_SINCE && f <= TODAY)) return [];
  await srLoadRecordings(F,true);
  return srReviewRows(y,m);
}
function srAudioBadge(fri, id, who, sub){
  const [state, label] = srAudioStatus(fri, id, who, sub);
  return `<span class="sr-audio sr-audio-${esc(state)}" data-sr-audio="${esc(who)}" title="${esc(label)}"><span aria-hidden="true">${icon(state === "yes" ? "i-mic" : state === "no" ? "i-ban" : "i-help")}</span> ${esc(label)}</span>`;
}
function srSubOption(fri, id){
  const s = srApprovedSub(fri + "|" + id);
  if (!s) return `<div class="s">${SR_SUB.loading ? "جارٍ تحميل البديل المعتمد…" : SR_SUB.err ? "تعذّر تحميل البديل المعتمد؛ أعد تحميل الصفحة." : "لا يوجد بديل معتمد لهذه الجمعة."}</div>`;
  const end = s.until < TODAY ? " · انتهت المدة" : "";
  return `<button type="button" data-srw="approved" class="t1"${fri > TODAY ? " disabled" : ""}>ألقاها البديل المعتمد: ${esc(s.sub_name)} ${srAudioBadge(fri, id, "approved", s)}</button>
    <span class="s">اعتماده لهذه الجمعة (${Number(s.index)} من ${Number(s.count)}) · من ${fmt(s.from)} إلى ${fmt(s.until)}${esc(end)}</span>`;
}
function srRefreshPopEvidence(){
  if (!SR.pop) return;
  const [fri, id] = SR.pop.dataset.key.split("|");
  for (const who of ["pri", "bak"]) {
    const badge = SR.pop.querySelector(`[data-sr-audio="${who}"]`);
    if (badge) badge.outerHTML = srAudioBadge(fri, id, who, srApprovedSub(fri + "|" + id));
  }
  const option = SR.pop.querySelector("[data-sr-approved-choice]");
  if (option && !option.contains(document.activeElement)) option.innerHTML = srSubOption(fri, id);
}
async function srConfirmApproved(key, node){
  const s = srApprovedSub(key);
  if (!S.canWrite || !s || s.fri > TODAY) return toast("لا يوجد بديل معتمد قابل للتسجيل لهذه الجمعة");
  node.disabled = true;
  const dept = jlSec(), uid = S.me?.id, sameScope = () => S.me?.id === uid && jlSec() === dept && S.canWrite;
  try {
    const [swap, req] = await Promise.all([
      sb.from("khatib_swaps").select(srSubSelect).eq("id", s.id).eq("dept", dept).eq("fri", s.fri).eq("kh_id", s.kh_id).eq("req_id", s.req_id).maybeSingle(),
      sb.from("requests").select(srApproveSelect).eq("id", s.req_id).eq("dept", dept).maybeSingle()
    ]);
    if (!sameScope() || SR.pop?.dataset.key !== key) return;
    if (swap.error || req.error) return writeFail(swap.error || req.error);
    if (!srPortalApproved(req.data) || !swap.data || srCivil(swap.data.sub_cid) !== srCivil(s.sub_cid) || swap.data.sub_name !== s.sub_name) {
      SR_SUB.rows.delete(key); node.blur(); srRefreshPopEvidence(); return toast("تغيّر اعتماد البديل. راجع الطلب قبل تسجيل الخطبة.");
    }
    srPopClose(); await srSet(key, "other", { name:s.sub_name, pid:srCivil(s.sub_cid) });
  } catch (e) { if (sameScope()) writeFail(e); }
  finally { node.disabled = false; }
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
  if (!SR.loaded || SR.scope !== srDataScope()) { srLoad().then(() => { if (srReady()) srLive(); if (S.view === "rewards" && S.me) render(); }); return `<div class="loading">جارٍ تحميل سجل الخطب…</div>`; }
  if (!SR.complete) return `<div class="toolbar sr-bar"><div class="seg" style="flex:none"><button type="button" data-srtab="grid" aria-pressed="${SR.tab === "grid"}">سجل الخطب</button><button type="button" data-srtab="sheet" aria-pressed="${SR.tab === "sheet"}">كشف المكافآت</button></div></div><div class="check warn"><b>لم يكتمل تحميل سجل الخطب</b><span>لا تُعرض إجماليات أو تُجرى تعديلات قبل اكتمال البيانات.</span><button type="button" class="btn" data-srloadretry>إعادة التحميل</button></div>`;
  const [y, m] = srMonth(); const FR = fridays(y, m); const L = srFilter(khList());
  const done = L.reduce((n, [id]) => n + FR.filter(f => SR.rows.has(f + "|" + id) && !srPendingReward(SR.rows.get(f + "|" + id))).length, 0), total = L.length * FR.length;
  if (FR.length && (SR.tab === "grid" || SR.tab === "sheet")) { void srLoadRecordings(FR); void srLoadSubstitutes(FR); }
  const proposals = srProposalPanel(FR, SR.tab === "sheet" ? khList() : L);
  const sheet = srSheet(); const sum = srTotal(sheet), cnt = sheet.reduce((s, p) => s + p.n, 0);
  const head = `<div class="toolbar sr-bar">
    <div class="seg" style="flex:none"><button type="button" data-srtab="grid" aria-pressed="${SR.tab === "grid"}">تسجيل الخطب</button><button type="button" data-srtab="sheet" aria-pressed="${SR.tab === "sheet"}">كشف المكافآت</button></div>
    <button class="btn btn-ghost" data-srm="1">‹ السابق</button><h3 class="sr-month">${MONTHS[m]} ${y}</h3><button class="btn btn-ghost" data-srm="-1">التالي ›</button><button class="btn btn-ghost" data-srm="0">الشهر الحالي</button>
    <span class="sr-rate">قيمة الخطبة: <b class="num">${SR.amtHidden ? "محجوبة" : SR.rate ? kd(SR.rate) + " د.ك" : "غير محددة"}</b>${S.admin ? ` <button class="btn btn-ghost" data-srrate>تعديل</button>` : ""}</span></div>`;
  const kpis = `<div class="kpis">${[["خطب الشهر", FR.length + " جمعة"], ["المسجّل", `${done} / ${total}`], ["خطب مستحقة", cnt], ["إجمالي المكافآت", SR.amtHidden ? "محجوب" : sum === null ? "يحتاج مراجعة" : kd(sum) + " د.ك"]].map(([a, b], i) => `<div class="kpi"${i === 3 ? ' style="--k:var(--gold)"' : ""}><span>${a}</span><b class="num" style="font-size:26px">${b}</b></div>`).join("")}</div>`;
  const warn = !SR.amtHidden && SR.rate !== SR_REWARD_KWD ? `<div class="check warn"><b>قيمة الخطبة المعتمدة 20 د.ك</b><span>القيمة المحفوظة في الإعدادات لا تطابق القرار. يراجعها المدير قبل إدراج المكافآت؛ لم يُعدّل أي مبلغ سابق.</span></div>` : "";
  const mismatches = SR.amtHidden ? 0 : srRewardMismatch(SR.rows.values(), FR);
  const amountWarn = mismatches ? `<div class="check warn"><b>${esc(arCount(mismatches, "خطبة"))} تحتاج مراجعة القيمة</b><span>يوجد فرق أو مبلغ غير محمّل مقارنة بقيمة الخطبة المعتمدة (20 د.ك). راجع السجل قبل رفع الكشف؛ لا تُعدّل القيم السابقة تلقائيًا.</span></div>` : "";
  if (SR.tab === "sheet") { const miss = srMissing(sheet);
    return head + kpis + warn + amountWarn + proposals + srSheetHTML(sheet, y, m, sum, cnt) + (miss.length ? `<div class="panel sr-miss"><div class="sr-h"><b>خطباء بلا إلقاء مسجّل (${miss.length})</b><span class="s">لا يوجد إلقاء مدرج في هذا الشهر؛ التقرير المكتوب ليس شرطًا للمكافأة</span></div><div class="table-wrap"><table class="stbl"><thead><tr><th>م</th><th>الخطيب</th><th>المسجد</th><th>الهاتف</th></tr></thead><tbody>${miss.map((k, i) => `<tr><td class="n">${i + 1}</td><td class="nm">${esc(k.pri || "—")}</td><td class="s2">${esc(k.mosque || "")}</td><td class="num">${esc(k.pph || "")}</td></tr>`).join("")}</tbody></table></div></div>` : ""); }
  return head + kpis + warn + amountWarn + proposals + `<div class="toolbar"><div class="search"><svg><use href="#i-search"/></svg><input id="srq" class="f" placeholder="ابحث بالمسجد أو الخطيب…" value="${esc(SR.q)}"></div>
    <select class="f" id="srgov">${opts(GOVS, SR.gov, "كل المحافظات")}</select>
    ${S.canWrite ? `${srAutoRows().length ? `<button class="btn btn-ghost" data-srunauto>${icon("i-ban")} إلغاء التعبئة التلقائية (${srAutoRows().length})</button>` : ""}` : ""}
    <span class="legend">${Object.entries(WHO).map(([k, [l, c]]) => `<span><i class="dot" style="background:var(--${c === "t1" ? "t1" : c})"></i>${l}</span>`).join("")}</span></div>
  <div class="panel"><div class="table-wrap"><table class="sr-grid" data-cards="م|المسجد|الأساسي|الاحتياط|${FR.map(f => fmt(f).slice(0, 5)).join("|")}|المستحق"><thead><tr><th>م</th><th>المسجد</th><th>الخطيب الأساسي</th><th>الاحتياط</th>${FR.map(f => `<th class="c">الجمعة<br><span class="num">${fmt(f).slice(0, 5)}</span></th>`).join("")}<th class="c">المستحق</th></tr></thead><tbody>
  ${L.map(([id, k], i) => { let n = 0; const cells = FR.map(f => { const raw = SR.rows.get(f + "|" + id), r = srPendingReward(raw) ? null : raw; if (r && r.who !== "none") n++;
      const w = r ? WHO[r.who] : null; return `<td class="c"><button type="button" class="sr-cell ${w ? w[1] : ""}" data-src="${f}|${esc(id)}" title="${r ? esc(w[0] + (r.name ? "، " + r.name : "")) : srPendingReward(raw) ? "مقترح فقط؛ خانة المكافأة فارغة" : "غير مسجل"}"${S.canWrite ? "" : " disabled"}>${w ? w[2] + " " + w[0] : "—"}</button></td>`; }).join("");
    return `<tr><td class="n">${i + 1}</td><td class="nm">${esc(k.mosque)}<span class="s">${esc([k.area, k.gov].filter(Boolean).join(" · "))}</span></td><td>${esc(k.pri || "—")}</td><td>${esc(k.bak || "—")}</td>${cells}<td class="c num"><b>${n}</b></td></tr>`; }).join("")}
  </tbody></table></div></div>`;
}
var srSheetHTML;
async function srSet(key, who, other){
  const [fri, kh] = key.split("|"); const k = S.khatibs.get(kh) || {};
  if (!who || !S.canWrite || !srReady()) return toast("أعد تحميل السجل أو راجع إجراء الإلغاء المعتمد.");
  if (!WHO[who] || fri > TODAY || !S.khatibs.has(kh)) return toast("اختيار الخطبة غير صالح أو لم يحن موعدها.");
  const scope = srDataScope();
  if (who !== "none" && SR.rate !== SR_REWARD_KWD) return toast("راجع إعداد قيمة الخطبة؛ القيمة المعتمدة 20 د.ك.");
  const per = who === "other" ? { name:other?.name || "", pid:other?.pid || "" } : srPerson(k, who);
  const row = { fri, kh_id:kh, who, name:per.name, pid:per.pid, amount:who === "none" ? 0 : SR.rate, note:"", src:null }; /* تعديل يدوي: لم تعد تعبئة تلقائية */
  const { data, error } = await sb.from("sermons").upsert(row, { onConflict:"fri,kh_id" }).select().single();
  if (error) return writeFail(error);
  if (scope !== srDataScope()) return;
  ++SR.generation; SR.busy = null; await srLoad(); if (scope === srDataScope()) render();
}
function srPop(btn){
  srPopClose();
  const key = btn.dataset.src, [fri, id] = key.split("|"); const r = SR.rows.get(key); const k = S.khatibs.get(id) || {};
  const sub = srApprovedSub(key);
  const p = document.createElement("div"); p.className = "sr-pop"; SR.pop = p;
  p.innerHTML = `<b>${esc(k.mosque || "")}، ${fmt(key.split("|")[0])}</b>
    <p class="s">راجع التسجيل وتأكد ممن ألقى الخطبة، ثم سجّل المستحق يدويًا. مؤشر التسجيل لا يثبت قابلية تشغيل الملف.</p>
    <button type="button" data-srw="pri" class="ok">ألقاها الأساسي: ${esc(k.pri || "—")} ${srAudioBadge(fri, id, "pri", sub)}</button>
    <button type="button" data-srw="bak" class="gold">ألقاها الاحتياط: ${esc(k.bak || "—")} ${srAudioBadge(fri, id, "bak", sub)}</button>
    <div class="sr-approved" data-sr-approved><b class="s">خيار البديل من طلب المنسق</b><div data-sr-approved-choice>${srSubOption(fri, id)}</div></div>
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
  openDrawer("قيمة مكافأة الخطبة", fld("sr-rate", "قيمة الخطبة الواحدة (دينار كويتي)", `<input class="f" id="sr-rate" type="number" step="0.001" min="20" max="20" dir="ltr" value="${esc(SR_REWARD_KWD)}" readonly>`, "تُطبّق على الإدخالات اليدوية الجديدة فقط. السجلات السابقة لا تتغير؛ أي فرق يُراجع وفق إجراءات التسوية."),
    `<button class="btn btn-primary" data-srratesave>حفظ</button><button class="btn btn-ghost" data-close>إلغاء</button>`);
}
async function srRateSave(){
  const v = +$("#sr-rate").value; if (v !== SR_REWARD_KWD) return toast("قيمة الخطبة المعتمدة 20 د.ك فقط");
  const { error } = await setSave("sermon_rate", { kd:v }); if (error) return writeFail(error);
  SR.rate = v;
  closeDrawer(); toast("حُفظت قيمة الخطبة"); render();
}
var srXls;
document.addEventListener("click", ev => {
  if (SR.pop && !ev.target.closest(".sr-pop") && !ev.target.closest("[data-src]")) srPopClose();
  const t = ev.target.closest("button"); if (!t) return;
  if (t.dataset.srloadretry !== undefined) { t.disabled = true; return srLoad().then(() => { if (srReady()) srLive(); render(); }); }
  if (t.dataset.srtab) { SR.tab = t.dataset.srtab; return render(); }
  if (t.dataset.srm !== undefined) { const [y, m] = srMonth(); if (t.dataset.srm === "0") { SR.y = null; srMonth(); } else { const d = new Date(y, m - +t.dataset.srm, 1); SR.y = d.getFullYear(); SR.m = d.getMonth(); } return render(); }
  if (t.dataset.src) { if (S.canWrite) srPop(t); return; }
  if (t.dataset.srw !== undefined && SR.pop) { const key = SR.pop.dataset.key; const w = t.dataset.srw; if (w === "approved") return void srConfirmApproved(key, t); const other = w === "other" ? { name:$("#sr-oname").value.trim(), pid:$("#sr-opid").value.trim() } : null; if (w === "other" && !other.name) return toast("اكتب اسم الخطيب البديل"); srPopClose(); return srSet(key, w, other); }
  if (t.dataset.srunauto !== undefined) return srUnAuto();
  if (t.dataset.srrate !== undefined) return srRate();
  if (t.dataset.srratesave !== undefined) return srRateSave();
  if (t.dataset.srxls !== undefined) return srXls();
  if (t.dataset.srprint !== undefined) { if (srReady()) printSheet(); return; }
});
document.addEventListener("input", ev => { if (ev.target.id === "srq") { SR.q = ev.target.value; S.focus = "srq"; clearTimeout(SR.t); SR.t = setTimeout(render, 200); } });
document.addEventListener("change", ev => { if (ev.target.id === "srgov") { SR.gov = ev.target.value; render(); } });
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && SR.pop) srPopClose(); });
hookOn("palAll", A0 => { const A = A0; A.splice(2, 0, { g:"إجراءات", t:"كشف مكافآت الخطباء", s:"تسجيل خطب الجمعة والكشف الشهري", ic:"i-mic", run:() => go("rewards"), txt:"مكافات مكافآت خطباء خطبة جمعة كشف رواتب" }); return A; }, "add9:_palAll9");
hookOn("boot9", () => { srLoad().then(srLive).catch(e => (logErr("add9", e))); }, "add9:_boot9s");
/* طباعة الورقة وحدها بلا القوائم */
const printSheet = () => { document.body.classList.add("print-sheet"); setTimeout(() => { window.print(); setTimeout(() => document.body.classList.remove("print-sheet"), 500); }, 50); };
