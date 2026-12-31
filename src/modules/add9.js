/* ================= v9.8: Friday sermon rewards (record each sermon, monthly reward sheets) ================= */
TITLES.rewards = "مكافآت الخطباء";
const SR_KWD = 20;   /* قيمة الخطبة ثابتة (قرار يوسف 22/12/2026)؛ الخادم يفرضها في sermons_amount_server */
const SR = { rows:new Map(), y:null, m:null, tab:"grid", q:"", gov:"", loaded:false, pop:null };
const WHO = { pri:["أساسي", "ok", "✓"], bak:["احتياط", "gold", "✓"], other:["بديل", "t1", "✓"], none:["لم تُلقَ", "bad", "✗"] };
const kd = n => (Math.round((+n || 0) * 1000) / 1000).toLocaleString("en", { minimumFractionDigits:3, maximumFractionDigits:3 });
const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
function srMonth(){ if (SR.y === null) { const t = dOf(TODAY); SR.y = t.getFullYear(); SR.m = t.getMonth(); } return [SR.y, SR.m]; }
function fridays(y, m){ const out = []; const d = new Date(y, m, 1); while (d.getMonth() === m) { if (d.getDay() === 5) out.push(isoOf(d)); d.setDate(d.getDate() + 1); } return out; }
async function srLoad(){
  const was = PKG.p09b;
  const a = await sbAll("sermons");
  SR.ok = !a.error && a.complete !== false;
  if (!a.error) { SR.rows.clear(); (a.data || []).forEach(r => SR.rows.set(r.fri + "|" + r.kh_id, r)); }
  SR.loaded = true;
  if (!was && PKG.p09b && PKG.canAmt === null) await pkgProbe();   /* v260: اكتُشف 09b من القراءة نفسها ⇒ تُحسم صلاحية المبالغ قبل العرض */
  SR.amtHidden = PKG.canAmt === false;
  if (!PKG.p09b || SR.amtHidden) return;
  const x = await rpcAll("sermon_amounts", "id");
  if (x.error) { SR.amtHidden = true; return; }
  const m = new Map((x.data || []).map(r => [r.id, r.amount]));
  for (const r of SR.rows.values()) if (m.has(r.id)) r.amount = m.get(r.id);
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
/* near للعرض وحده: إلغاء التلقائي يعمل على المطابق الدقيق */
function srFilter(L, near){ const q = String(SR.q || "").trim(), A = L.filter(([, k]) => !SR.gov || k.gov === SR.gov), rowText9 = ([, k]) => [k.mosque, k.pri, k.bak, k.area, k.comm, k.label].join(" "); return near ? qList(A, q, rowText9) : A.filter(x => qhas(rowText9(x), q)); }
function srPerson(k, who, row){ /* v397: من ألقى الخطبة هو المسجل في سطرها؛ استبدال خطيب المسجد لا ينقل خطب السابق إلى الجديد، ولو كان أحدهما بلا رقم مدني */
  if (row && who !== "other") { const own = String(row.pid || "").trim(), cur = String((who === "pri" ? k.pid : k.bid) || "").trim(), nm = who === "pri" ? k.pri : k.bak;
    if (own ? own !== cur : row.name && nkey(row.name) !== nkey(nm || "")) return { name:row.name || "", pid:own, ph:"" }; }
  if (who === "pri") return { name:k.pri || "", pid:k.pid || "", ph:k.pph || "" }; if (who === "bak") return { name:k.bak || "", pid:k.bid || "", ph:k.bph || "" }; if (who === "other") return { name:row?.name || "", pid:row?.pid || "", ph:"" }; return { name:"", pid:"", ph:"" }; }
function srSheet(){
  const [y, m] = srMonth(); const F = new Set(fridays(y, m));
  const P = new Map();
  for (const r of SR.rows.values()) {
    if (!F.has(r.fri) || r.who === "none" || srPendingReward(r)) continue;
    const k = S.khatibs.get(r.kh_id) || {};
    const per = r.who === "other" ? { name:r.name, pid:String(r.pid || "").trim(), ph:"" } : srPerson(k, r.who, r);
    const key = (per.pid || nkey(per.name || r.name)) || r.kh_id + r.who;
    const it = P.get(key) || { name:per.name || r.name, pid:per.pid || r.pid, ph:per.ph, mos:new Set(), roles:new Set(), n:0, sum:0, fr:[], sub:[] };
    if (r.who === "other" || r.src === "swap") it.sub.push(`${fmt(r.fri)}${k.mosque ? " " + k.mosque : ""}`);   /* v384: خطب ألقاها بديلًا */
    it.roles.add(r.who); it.n++; it.sum += SR_KWD; it.mos.add(k.mosque || ""); it.fr.push(r.fri);
    P.set(key, it);
  }
  return [...P.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ar"));
}

/* ما يمنع اعتماد كشف الشهر، بالقواعد نفسها في reward_sheet_compute على الخادم */
function srIssues(y, m){
  const F = new Set(fridays(y, m)), seen = new Map(), I = []; let noPid = 0, odd = 0;
  for (const r of SR.rows.values()) { if (!F.has(r.fri) || r.who === "none" || srPendingReward(r)) continue;
    const pid = String(r.pid || "").trim(); if (!/^\d{12}$/.test(pid)) noPid++; else seen.set(r.fri + "|" + pid, [...(seen.get(r.fri + "|" + pid) || []), r]);
    if (!SR.amtHidden && r.amount != null && +r.amount !== SR_KWD) odd++; }
  const dup = [...seen.values()].filter(L => L.length > 1);
  if (dup.length) I.push({ t:"خطيب مسجّل في أكثر من مسجد في الجمعة نفسها", d:dup.slice(0, 5).map(L => `${L[0].name || "—"} (${fmt(L[0].fri)}: ${L.map(r => S.khatibs.get(r.kh_id)?.mosque || "—").join("، ")})`).join("؛ ") + (dup.length > 5 ? "…" : "") + ". صحّح من ألقى الخطبة في المسجد الآخر." });
  if (noPid) I.push({ t:`${arCount(noPid, "خطبة")} بلا رقم مدني صحيح للخطيب`, d:"أكمل الرقم المدني قبل اعتماد الكشف." });
  if (odd) I.push({ t:`${arCount(odd, "خطبة")} مبلغها المسجّل لا يساوي ${SR_KWD} د.ك`, d:"راجع السجل قبل الاعتماد." });
  return I;
}
function srMissing(sheet){
  const [y, m] = srMonth(); const F = new Set(fridays(y, m)); const have = new Set(), slots = new Set();
  sheet.forEach(p => { if (p.pid) have.add(p.pid); have.add(nkey(p.name)); });
  for (const r of SR.rows.values()) if (F.has(r.fri) && r.who !== "none" && !srPendingReward(r)) slots.add(r.kh_id);
  return khList().filter(([id, k]) => !slots.has(id) && !(k.pid && have.has(k.pid)) && !have.has(nkey(k.pri))).map(([, k]) => k);
}
/* اقتراح من الجدول ليس إلقاءً؛ لا يكتب هذا العرض سجلات ولا يدخل في الحساب. */
const srPendingReward = row => ["swap", "temp", "auto", "khatib", "held"].includes(row?.src);   /* held: معلّقة بلا تسجيل، لا تُحتسب (قرار المالك 25/12/2026) */
const srLegacyProposal = row => srPendingReward(row) && !["khatib", "held"].includes(row.src);
const srRecordingKey = (fri, mosque) => fri + "|" + nkey(String(mosque || "").replace(/^مسجد\s+/, ""));
const SR_REC = { key:"", data:[], loading:false, err:false, gen:0, at:0, busy:false };
async function srLoadRecordings(FR){
  const a = FR[0], z = FR.at(-1), dept = jlSec(), scope = String(S.me?.id || "") + "|" + dept + "|" + a;
  /* تسجيل وصل بعد فتح الصفحة يظهر عند أول رسم بعد دقيقة، والمعروض يبقى أثناء التحديث */
  const same = SR_REC.key === scope; if (same && (SR_REC.busy || Date.now() - SR_REC.at < 6e4)) return;
  const gen = ++SR_REC.gen; SR_REC.key = scope; SR_REC.busy = true; if (!same) { SR_REC.data = []; SR_REC.loading = true; SR_REC.err = false; }
  try {
    const r = await sbAll("sermon_recs", { select:"id,fri,mosque,khatib,comm,proof,dept,path,secs,kh_id", filter:q => q.eq("kind", "sermon").eq("dept", dept).gte("fri", a).lte("fri", z), order:[["id",true]] });
    if (SR_REC.gen !== gen) return;
    SR_REC.err = !!r.error || r.complete === false;
    if (!SR_REC.err || !same) SR_REC.data = (r.data || []).filter(x => x.mosque && x.khatib && !x.proof?.withdrawn && x.proof?.ref_dec?.ok !== false);
  } catch (_) { if (SR_REC.gen === gen) SR_REC.err = true; }
  finally { if (SR_REC.gen === gen) { SR_REC.loading = SR_REC.busy = false; SR_REC.at = Date.now(); srRefreshPopEvidence(); if (S.view === "rewards" && $("#drawer").hidden && !SR.pop) render(); } }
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
  const rows = r => { if (r.error || r.complete === false) throw r.error || new Error("Incomplete substitutions"); return r.data || []; };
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
  const dept = jlSec(), k = S.khatibs.get(id) || {};
  const roles = { pri:[k.pri, srCivil(k.pid)], bak:[k.bak, srCivil(k.bid)], approved:[sub?.sub_name, srCivil(sub?.sub_cid)] };
  const [name, cid] = roles[who], person = fsName(name || "");
  if (!person || /^[-—]+$/.test(person)) return ["na", "لا يوجد اسم محدد"];
  if (!SR_REC.key.startsWith(srScopes(dept)) || SR_REC.loading) return ["unknown", "جارٍ التحقق من التسجيل"];
  if (SR_REC.err) return ["unknown", "تعذّر التحقق من التسجيل"];
  if (fri > TODAY) return ["na", "الجمعة لم تحن بعد"];
  const key = srRecordingKey(fri, k.mosque);
  if (!srRecordingKey("", k.mosque).slice(1)) return ["unknown", "اسم المسجد غير محدد"];
  const peers = [...S.khatibs].filter(([, o]) => srRecordingKey(fri, o.mosque) === key);
  const others = Object.values(roles).filter(([n]) => fsName(n || "") === person);
  let uncertain = false, review = false, audioGone = false;
  for (const r of SR_REC.data) {
    const proof = r.proof || {};
    if (r.dept !== dept || (r.kh_id ? r.fri !== fri || r.kh_id !== id : srRecordingKey(r.fri, r.mosque) !== key) || fsName(r.khatib) !== person || !r.path ||
      proof.withdrawn || proof.ref_dec?.ok === false) continue;
    // قبل إثبات الرفع بالعقد الحالي، سجّل مسجل البوابة القديم مسار ملف فعلي ومدة موجبة.
    const received = proof.uploaded && Number(proof.bytes) > 0;
    const legacy = !proof.uploaded && /^portal\/[^/]+\/.+/.test(r.path) && Number(r.secs) > 0;
    if (!received && !legacy) { uncertain = true; continue; }
    const recComm = nkey(r.comm || ""), ourComm = nkey(k.comm || "");
    /* kh_id يضعه الخادم من سجل الخطباء: مرجع قاطع لا يحتاج مطابقة الأسماء */
    if (!r.kh_id && recComm && ourComm && recComm !== ourComm) continue;
    if (!r.kh_id && peers.length > 1 && (!recComm || !ourComm || peers.filter(([, o]) => nkey(o.comm || "") === recComm).length !== 1)) { uncertain = true; continue; }
    const recCid = srCivil(proof.civil);
    if ((cid && recCid && cid !== recCid) || (others.length > 1 && (!cid || cid !== recCid))) { uncertain = true; continue; }
    if ((proof.ref || proof.check) && proof.ref_dec?.ok !== true) { review = true; continue; }
    if (proof.audio_gone) { audioGone = true; continue; }
    return ["yes", "سُجّل الصوت"];
  }
  return audioGone ? ["yes", "سُجّل الصوت؛ الملف غير متاح"] : review ? ["review", "وصل التسجيل؛ يحتاج مراجعة"] : uncertain ? ["unknown", "يوجد تسجيل ولم تتأكد مطابقته"] : ["no", "لا يوجد تسجيل صوتي مطابق"];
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
  const ask = SR.pop.querySelector("[data-sr-ask]"); if (ask && !SR.pop.dataset.play) ask.innerHTML = srAsk(fri, id);
  const option = SR.pop.querySelector("[data-sr-approved-choice]");
  if (option && !option.contains(document.activeElement)) option.innerHTML = srSubOption(fri, id);
}
/* (أمر يوسف 31/12/2026) لا تُملأ خانة الجمعة تلقائيًا ولو وصل تسجيلها: النافذة تقول هل سُجّلت، والموظف يعتمد أو يلغي. الإلغاء لا يكتب شيئًا */
function srAskRecs(fri, id){ const k = S.khatibs.get(id) || {}, key = srRecordingKey(fri, k.mosque), one = [...S.khatibs.values()].filter(o => srRecordingKey(fri, o.mosque) === key).length === 1;
  return SR_REC.data.filter(r => r.fri === fri && (r.kh_id ? r.kh_id === id : one && srRecordingKey(r.fri, r.mosque) === key)).sort((a, b) => (b.secs || 0) - (a.secs || 0)); }
function srAskWho(fri, id, r){ const k = S.khatibs.get(id) || {}, s = srApprovedSub(fri + "|" + id), c = srCivil(r.proof?.civil), n = fsName(r.khatib || ""), srSame = (nm, cd) => c && srCivil(cd) ? c === srCivil(cd) : !!n && n === fsName(nm || "");
  return s && srSame(s.sub_name, s.sub_cid) ? "approved" : srSame(k.pri, k.pid) ? "pri" : srSame(k.bak, k.bid) ? "bak" : c ? "other" : ""; }
const SR_ASK = { pri:"الأساسي", bak:"الاحتياط", approved:"البديل المعتمد", other:"من غير خطباء المسجد" };
function srAsk(fri, id){ const box = (c, t, s, x = "") => `<div class="srp-ask ${esc(c)}"><b>${esc(t)}</b><span>${esc(s)}</span>` + x + `</div>`, cur = SR.rows.get(fri + "|" + id), done = cur && !srPendingReward(cur);
  if (fri > TODAY) return box("", "الجمعة لم تحن بعد", "يظهر هنا التسجيل عند وصوله."); if (!SR_REC.key.startsWith(srScopes(jlSec())) || SR_REC.loading) return box("", "جارٍ التحقق من التسجيل…", ""); if (SR_REC.err) return box("no", "تعذّر التحقق من التسجيل", "أعد فتح النافذة بعد قليل.");
  const L = srAskRecs(fri, id), k = S.khatibs.get(id) || {}, names = [k.pri, k.bak].map(n => fsName(n || "")).filter(n => n && !/^[-—]+$|لايوجد|لا يوجد/.test(n));
  /* تسجيل لم يُربط بمسجد في الكشف وقد يكون لهذه الخانة: لا يُقال «لم تُسجَّل» ولا يُعتمد بضغطة */
  const loose = L.length ? null : SR_REC.data.find(r => r.fri === fri && !r.kh_id && (srRecordingKey(fri, r.mosque) === srRecordingKey(fri, k.mosque) || names.includes(fsName(r.khatib || ""))));
  if (loose) return box("no", "يوجد تسجيل لم تتأكد مطابقته", [loose.khatib, loose.mosque].filter(Boolean).join(" · ") + ". تأكد منه، ثم اختر من خطب من الخيارات أدناه.");
  if (!L.length) return box("no", "لم تُسجَّل هذه الخطبة", done ? "المعتمد في السجل بلا تسجيل صوتي." : "لا تسجيل صوتي لهذه الجمعة. اختر من خطب إن تأكدت.");
  return L.map(r => { const w = srAskWho(fri, id, r), p = r.proof || {}, a = srCivil(cur?.pid), b = srCivil(p.civil), same = done && cur.who !== "none" && (a && b ? a === b : fsName(cur.name || "") === fsName(r.khatib || ""));
    /* كشارة الدليل نفسها: ما ينتظر قرارًا أو لم يثبت رفعه لا يُعتمد من هنا */
    const look = (p.ref || p.check) && p.ref_dec?.ok !== true || !(p.uploaded ? Number(p.bytes) > 0 : /^portal\/[^/]+\/.+/.test(r.path || "") && Number(r.secs) > 0);
    return box(look && !same ? "no" : "yes", same ? "سُجّلت واعتُمدت" : look ? "وصل التسجيل، ويحتاج مراجعة" : "سُجّلت هذه الخطبة", [r.khatib, SR_ASK[w], r.secs && mmss2(r.secs)].filter(Boolean).join(" · "), `<div class="sr-a" id="sra-${esc(r.id)}">` + (p.audio_gone ? "" : `<button type="button" class="btn btn-ghost" data-srplay="${esc(r.id)}">${icon("i-play")} استماع</button>`) + `</div>`
      + (same || !S.canWrite ? "" : w && !look ? `<div class="srp-do"><button type="button" class="btn btn-ok" data-srask="${esc(r.id)}">اعتماد</button><button type="button" class="btn btn-ghost" data-srpx>إلغاء</button></div>` : `<span>${look ? "استمع إليه أولًا" : "لم يُعرف صاحب التسجيل في كشف الخطباء"}، ثم اختر من خطب من الخيارات أدناه.</span>`)); }).join(""); }
function srAskOk(node){ const key = SR.pop?.dataset.key, [fri, id] = String(key).split("|"), r = SR_REC.data.find(x => x.id === node.dataset.srask); if (!r || !S.canWrite) return; const w = srAskWho(fri, id, r);
  if (w === "approved") return void srConfirmApproved(key, node); srPopClose(); void srSet(key, w, w === "other" ? { name:r.khatib, pid:srCivil(r.proof?.civil) } : null); }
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
  if (r.src === "held") return "معلّقة بلا تسجيل يثبتها، ولا تُحتسب" + (r.name ? " (" + r.name + ")" : "");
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
    const key = x.kh_id ? x.fri + "|#" + x.kh_id : srRecordingKey(x.fri, x.mosque);
    if (!recordings.has(key)) recordings.set(key, new Set());
    recordings.get(key).add(x.khatib);
  }
  for (const [id, k] of L) for (const fri of FR) {
    const key = fri + "|" + id, r = SR.rows.get(key), p = srProposal(fri, id);
    const mk = srRecordingKey(fri, k.mosque), rk = fri + "|#" + id;
    const byName = byMosque.get(srRecordingKey("", k.mosque)) === 1 ? recordings.get(mk) : null;
    if (recordings.has(rk)) consumed.add(rk); if (byName) consumed.add(mk);
    const names = recordings.has(rk) || byName ? new Set([...(recordings.get(rk) || []), ...(byName || [])]) : null;
    if (!p && !names && !srPendingReward(r) && r?.who !== "other" && r?.who !== "bak") continue;
    const draft = [names && "التسجيل: " + [...names].join("، "), p && (p.name || "لم يُحدد بديل") + " · " + p.source, srPendingReward(r) && r.name && "سجل سابق: " + r.name].filter(Boolean);
    list.push({ fri, mosque:k.mosque, text:draft.join(" | "), status:srDeliveryStatus(r), key });
  }
  if (L.length === byMosque.size || SR.tab === "sheet") for (const x of SR_REC.data) {
    const mk = x.kh_id ? x.fri + "|#" + x.kh_id : srRecordingKey(x.fri, x.mosque);
    if (consumed.has(mk) || !FR.includes(x.fri)) continue; consumed.add(mk);
    list.push({ fri:x.fri, mosque:x.mosque, text:"التسجيل: " + [...recordings.get(mk)].join("، "), status:"اسم المسجد غير مطابق بشكل فريد؛ يحتاج مراجعة", key:"" });
  }
  return `<details class="panel sr-proposals"><summary class="panel-h"><b>مقترحات الخطباء ومكان الإلقاء</b><span class="chip">${esc(String(list.length))}</span></summary><div class="sr-h"><span class="s">المقترحات لا تملأ خانة المكافأة. تُحتسب الخطبة فقط بعد أن يسجّل الموظف من ألقاها.</span>${SR_REC.loading ? '<span class="s">جارٍ تحميل بيانات التسجيلات…</span>' : SR_REC.err ? '<span class="s">لم يكتمل تحميل التسجيلات. أعد تحميل الصفحة للمراجعة.</span>' : ""}</div>${list.length ? `<div class="table-wrap"><table class="stbl"><thead><tr><th>الجمعة</th><th>المسجد</th><th>الخطيب المقترح</th><th>حالة الإلقاء</th></tr></thead><tbody>${list.map(x => `<tr><td>${esc(fmt(x.fri))}</td><td>${esc(x.mosque || "—")}</td><td>${esc(x.text || "—")}</td><td>${esc(x.status)}${S.canWrite && x.key && x.fri <= TODAY ? ` <button type="button" class="btn btn-ghost" data-src="${esc(x.key)}">مراجعة الإلقاء</button>` : ""}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">لا مقترحات في هذا العرض</div>`}</details>`;
}
function vRewardsAll(){ return hookPipe("vRewards", vRewards0); }
const SR_TABS = [["review", "مراجعة الشهر"], ["grid", "تسجيل الخطب"], ["sheet", "كشف المكافآت"], ["hist", "كشوف البنوك المعتمدة"], ["iban", "سجل الآيبان"]];
const srSeg = () => `<div class="seg" style="flex:none">${SR_TABS.map(([k, t]) => `<button type="button" data-srtab="${k}" aria-pressed="${SR.tab === k}">${t}</button>`).join("")}</div>`;
function vRewards0(){
  if (SR.tab === "hist" || SR.tab === "iban") { if (!SR.loaded) srLoad().then(() => { srLive(); if (S.view === "rewards") render(); }); return `<div class="toolbar sr-bar">${srSeg()}</div>` + (SR.tab === "hist" ? vRewardHist() : vIbanReg()); }
  if (!SR.loaded) { srLoad().then(() => { srLive(); if (S.view === "rewards") render(); }); return `<div class="loading">جارٍ تحميل سجل الخطب…</div>`; }
  if (!SR.ok) return `<div class="check warn"><b>لم يكتمل تحميل سجل الخطب</b><span>لا يُعرض كشف ولا إجمالي من بيانات ناقصة.</span><button type="button" class="btn" data-srretry>إعادة التحميل</button></div>`;
  const [y, m] = srMonth(); const FR = fridays(y, m); const L = srFilter(khList(), true);
  const done = L.reduce((n, [id]) => n + FR.filter(f => SR.rows.has(f + "|" + id) && !srPendingReward(SR.rows.get(f + "|" + id))).length, 0), total = L.length * FR.length;
  if (FR.length && (SR.tab === "grid" || SR.tab === "sheet")) { void srLoadRecordings(FR); void srLoadSubstitutes(FR); }
  const proposals = srProposalPanel(FR, SR.tab === "sheet" ? khList() : L);
  const sheet = srSheet(); const sum = sheet.reduce((s, p) => s + p.sum, 0), cnt = sheet.reduce((s, p) => s + p.n, 0);
  const head = `<div class="toolbar sr-bar">
    ${srSeg()}
    <span class="sr-mon"><button class="btn btn-ghost" data-srm="1">‹ السابق</button><h3 class="sr-month">${MONTHS[m]} ${y}</h3><button class="btn btn-ghost" data-srm="-1">التالي ›</button></span><button class="btn btn-ghost" data-srm="0">الشهر الحالي</button>
    ${SR.tab === "review" ? "" : `<span class="sr-rate">قيمة الخطبة: <b class="num">${SR.amtHidden ? "محجوبة" : kd(SR_KWD) + " د.ك"}</b></span>`}</div>`;
  const kpis = `<div class="kpis">${[["خطب الشهر", arCount(FR.length, "جمعة")], ["المسجّل", `${done} / ${total}`], ["خطب مستحقة", cnt], ["إجمالي المكافآت", SR.amtHidden ? "محجوب" : kd(sum) + " د.ك"]].map(([a, b], i) => `<div class="kpi"${i === 3 ? ' style="--k:var(--gold)"' : ""}><span>${a}</span><b class="num" style="font-size:26px">${b}</b></div>`).join("")}</div>`;
  const before = FR.at(-1) < SERM_SINCE;   /* قبل بدء العمل بالنظام: للاطلاع، ولا يُطلب من الموظف شيء */
  const warn = (before ? `<div class="check"><b>التسجيل والمكافآت بالنظام من ${fmt(SERM_SINCE)}</b><span>هذا الشهر للاطلاع فقط، ولا يُطلب تسجيل خطبه.</span></div>` : "")
    + srIssues(y, m).map(x => `<div class="check warn"><b>${esc(x.t)}</b><span>${esc(x.d)}</span></div>`).join("");
  if (SR.tab === "review") return head + vReview();
  if (SR.tab === "sheet") { const miss = before ? [] : srMissing(sheet);
    return head + kpis + warn + proposals + srSheetHTML(sheet, y, m, sum, cnt) + (miss.length ? `<div class="panel sr-miss"><div class="sr-h"><b>لم يسلّموا تقرير الشهر (${miss.length})</b><span class="s">خطباء مسجّلون ليس لهم أي خطبة في هذا الشهر</span></div><div class="table-wrap"><table class="stbl"><thead><tr><th>م</th><th>الخطيب</th><th>المسجد</th><th>الهاتف</th></tr></thead><tbody>${miss.map((k, i) => `<tr><td class="n">${i + 1}</td><td class="nm">${esc(k.pri || "—")}</td><td class="s2">${esc(k.mosque || "")}</td><td class="num">${esc(k.pph || "")}</td></tr>`).join("")}</tbody></table></div></div>` : ""); }
  return head + part(khProofBar) + kpis + warn + proposals + `<div class="toolbar"><div class="search"><svg><use href="#i-search"/></svg><input type="search" id="srq" class="f" placeholder="ابحث بالمسجد أو الخطيب…" value="${esc(SR.q)}"></div>
    <select class="f" id="srgov">${opts(GOVS, SR.gov, "كل المحافظات")}</select>
    ${S.canWrite ? `${srAutoRows().length ? `<button class="btn btn-ghost" data-srunauto>${icon("i-ban")} إلغاء التعبئة التلقائية (${srAutoRows().length})</button>` : ""}` : ""}
    <span class="legend">${Object.entries(WHO).map(([, [l, c]]) => `<span><i class="dot" style="background:var(--${c === "t1" ? "t1" : c})"></i>${l}</span>`).join("")}</span></div>
  <div class="panel"><div class="table-wrap"><table class="sr-grid" data-cards="م|المسجد|الأساسي|الاحتياط|${FR.map(f => fmt(f).slice(0, 5)).join("|")}|المستحق"><thead><tr><th>م</th><th>المسجد</th><th>الخطيب الأساسي</th><th>الاحتياط</th>${FR.map(f => `<th class="c">الجمعة<br><span class="num">${fmt(f).slice(0, 5)}</span></th>`).join("")}<th class="c">المستحق</th></tr></thead><tbody>
  ${L.map(([id, k], i) => { let n = 0; const cells = FR.map(f => { const raw = SR.rows.get(f + "|" + id), r = srPendingReward(raw) ? null : raw; if (r && r.who !== "none") n++;
      const w = r ? WHO[r.who] : null; return `<td class="c"><button type="button" class="sr-cell ${w ? w[1] : ""}" data-src="${f}|${esc(id)}" title="${r ? esc(w[0] + (r.name ? "، " + r.name : "")) : raw?.src === "held" ? "معلّقة بلا تسجيل، ولا تُحتسب" : srPendingReward(raw) ? "مقترح فقط؛ خانة المكافأة فارغة" : "غير مسجل"}"${S.canWrite ? "" : " disabled"}>${esc(w ? w[2] + " " + w[0] : raw?.src === "held" ? "معلّقة" : "—")}</button></td>`; }).join("");
    return `<tr><td class="n">${i + 1}</td><td class="nm">${esc(k.mosque)}<span class="s">${esc(locTx(k))}</span></td><td>${esc(k.pri || "—")}</td><td>${esc(k.bak || "—")}</td>${cells}<td class="c num"><b>${n}</b>${!SR.amtHidden && n ? `<span class="s">${kd(n * SR_KWD)}</span>` : ""}</td></tr>`; }).join("")}
  </tbody></table></div></div>`;
}
async function srSet(key, who, other, note = ""){
  const [fri, kh] = key.split("|"); const k = S.khatibs.get(kh) || {};
  if (!who) { const r = SR.rows.get(key); if (!r) return; return scClearOne(key,r); }
  const per = who === "other" ? { name:other?.name || "", pid:other?.pid || "" } : srPerson(k, who);
  const row = { fri, kh_id:kh, who, name:per.name, pid:per.pid, amount:who === "none" ? 0 : SR_KWD, note, src:null }; /* تعديل يدوي: لم تعد تعبئة تلقائية */
  /* عدّلها زميل بعد أن عُرضت هنا: يُعرض ما سجّله ولا يُكتب فوقه */
  const { data:cur, error:e0 } = await sb.from("sermons").select("*").eq("fri", fri).eq("kh_id", kh).maybeSingle(); if (e0) return writeFail(e0);
  if (cur && cur.updated_at !== SR.rows.get(key)?.updated_at) { SR.rows.set(key, cur); render(); return toast(`تغيّر تسجيل هذه الخطبة${cur.name ? " إلى «" + cur.name + "»" : ""} قبل حفظك. راجعه ثم أعد الاختيار`); }
  const { data, error } = await sb.from("sermons").upsert(row, { onConflict:"fri,kh_id" }).select().single();
  if (error?.hint === "enjaz_need_reason") return srAskWhy(key, who, other);
  if (error) return writeFail(error);
  SR.rows.set(key, data || row); render(); if (data?.src === "held") toast("حُفظت معلّقة: لا مكافأة بلا تسجيل صوتي ما لم يقرر رئيس القسم");
}
function srPopBase(btn){
  srPopClose();
  const key = btn.dataset.src, [fri, id] = key.split("|"); const r = SR.rows.get(key); const k = S.khatibs.get(id) || {};
  const sub = srApprovedSub(key);
  const p = document.createElement("div"); p.className = "sr-pop"; SR.pop = p;
  p.innerHTML = `<b>${esc(k.mosque || "")}، ${fmt(key.split("|")[0])}</b>
    <div data-sr-ask>` + srAsk(fri, id) + `</div>
    <button type="button" data-srw="pri" class="ok">ألقاها الأساسي: ${esc(k.pri || "—")} ${srAudioBadge(fri, id, "pri", sub)}</button>
    <button type="button" data-srw="bak" class="gold">ألقاها الاحتياط: ${esc(k.bak || "—")} ${srAudioBadge(fri, id, "bak", sub)}</button>
    <div class="sr-approved" data-sr-approved><b class="s">خيار البديل من طلب المنسق</b><div data-sr-approved-choice>${srSubOption(fri, id)}</div></div>
    <div class="sr-other"><input class="f" id="sr-oname" placeholder="خطيب بديل: الاسم" value="${esc(r?.who === "other" ? r.name : "")}"><input class="f" id="sr-opid" placeholder="الرقم المدني" inputmode="numeric" value="${esc(r?.who === "other" ? r.pid : "")}"><button type="button" data-srw="other" class="t1">حفظ البديل</button></div>
    <button type="button" data-srw="none" class="bad">✗ لم تُلقَ خطبة</button>
    ${r ? `<button type="button" data-srw="" class="clr">مسح الخطبة من السجل</button>` : ""}`;
  document.body.appendChild(p);
  const b = btn.getBoundingClientRect(); const w = 300;
  p.style.top = Math.min(window.innerHeight - p.offsetHeight - 10, b.bottom + 6) + "px";
  p.style.left = Math.max(10, Math.min(window.innerWidth - w - 10, b.left + b.width / 2 - w / 2)) + "px";
  p.dataset.key = key; void srLoadRecordings(fridays(...srMonth()));
}
function srPopClose(){ SR.pop?.remove(); SR.pop = null; const ov = document.getElementById("srp-ov"); if (ov) ov.hidden = true; }
/* JL-SR-UNAUTO (طلب يوسف 06/12/2026): «إلغاء التعبئة التلقائية» بجانبها في السجل والمكافآت.
   يلغي التعبئة التلقائية بالكامل في الشهر المعروض (وبحسب البحث والمحافظة): يحذف كل خطبها، ولا يمسّ ما سُجّل أو عُدّل يدويًا.
   المعبّأ تلقائيًا: src = "auto"، وما عُبّئ قبل هذه العلامة يُعرف بأنه دفعة: 3 خطب فأكثر للأساسي بلا ملاحظة بنفس لحظة الحفظ. */
function srAutoRows(){ const [y, m] = srMonth(), FR = new Set(fridays(y, m)), ids = new Set(srFilter(khList()).map(([id]) => id));
  const L = [...SR.rows.values()].filter(r => FR.has(r.fri) && ids.has(r.kh_id));
  const batch = new Map(); for (const r of L) if (!r.src && r.who === "pri" && !r.note && r.updated_at) batch.set(r.updated_at, (batch.get(r.updated_at) || 0) + 1);
  return L.filter(r => r.src === "auto" || (r.updated_at && !r.src && r.who === "pri" && !r.note && batch.get(r.updated_at) >= 3)); }
var srXls;
document.addEventListener("click", ev => {
  if (SR.pop && !ev.target.closest(".sr-pop") && !ev.target.closest("[data-src]")) srPopClose();
  const t = ev.target.closest("button"); if (!t) return;
  if (t.dataset.srtab) { SR.tab = t.dataset.srtab; return render(); }
  if (t.dataset.srm !== undefined) { const [y, m] = srMonth(); if (t.dataset.srm === "0") { SR.y = null; srMonth(); } else { const d = new Date(y, m - +t.dataset.srm, 1); SR.y = d.getFullYear(); SR.m = d.getMonth(); } return render(); }
  if (t.dataset.src) { if (S.canWrite) srPop(t); return; }
  if (t.dataset.srplay && SR.pop) SR.pop.dataset.play = "1";   /* المشغّل لا يُستبدل أثناء تحميله أو تشغيله */
  if (t.dataset.srask && SR.pop) return srAskOk(t);
  if (t.dataset.srw !== undefined && SR.pop) { const key = SR.pop.dataset.key; const w = t.dataset.srw; if (w === "approved") return void srConfirmApproved(key, t); const other = w === "other" ? { name:$("#sr-oname").value.trim(), pid:$("#sr-opid").value.trim() } : null; if (w === "other" && !other.name) return toast("اكتب اسم الخطيب البديل"); srPopClose(); return srSet(key, w, other); }
  if (t.dataset.srunauto !== undefined) return srUnAuto();
  if (t.dataset.srretry !== undefined) { t.disabled = true; return void srLoad().then(render); }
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
