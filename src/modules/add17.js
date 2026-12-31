/* ================= v16: Watheqa data inside «إنجاز» + lesson permits with verifiable barcode ================= */
Object.assign(TITLES, { watheqa:"وثيقة", permits:"التصاريح" });
const WQ_VIEW = id => `https://watheqa.awqaf.gov.kw/Documents/View?id=${encodeURIComponent(id)}`;
S.wq = []; S.wqSync = null; S.permits = []; S.pAssets = {}; S.grants = [];
/* PERF31 (طلب يوسف 2026-11-29): كل الأعمدة عدا actions (نحو 30% من الحمولة)، فهي لا تُقرأ إلا في نافذة الكتاب (wqLinksBox)
   فتُجلب عند فتحه (wqForm أدناه). عمود جديد في watheqa_docs يُضاف هنا. والإعداد يُقرأ بالتوازي بدل انتظار الكتب. */
const WQ_COLS = "id,no,subj,body,dir,doc_date,kind,parent,parent_by,refs,links,status,approval,act_ok,signer,to_whom,sender,synced_at,last_action,action_state,created,att_meta,att_text,appr_scope"; /* v201: المرفقات ونصها */
async function loadWqBase(){ if (!wqOn()) { S.wq = []; S.wqSync = null; return; } const now = latest("wq"), [r, s] = await Promise.all([sbAll("watheqa_docs", { select:WQ_COLS, order:[["id", false]] }), sb.from("settings").select("value").eq("key", "watheqa_sync").maybeSingle()]);
  if (!now()) return; if (!r.error) { const had = new Map((S.wq || []).filter(w => w.actions !== undefined).map(w => [w.id, w])); S.wq = r.data || S.wq || []; for (const w of S.wq) { const o = had.get(w.id); if (o && w.actions === undefined && o.synced_at === w.synced_at) w.actions = o.actions; } } /* الحركات لا تأتي مع القائمة، فتُنقل من الصف السابق ما لم تُجدَّد مزامنته */ S.wqSync = s.data?.value || null; }
async function wqLoadActions(w){ if (!w || w.actions !== undefined) return false; const { data, error } = await sb.from("watheqa_docs").select("actions").eq("id", w.id).maybeSingle(); if (error) return false; w.actions = data?.actions ?? null; return true; }
async function loadPermitsBase(){ const now = latest("permits"), { data, error } = await sbAll("permits", { order:[["issued_at", false]] }); if (!error && now()) S.permits = data || S.permits || []; let a = womenOnly() ? { data:null } : await sb.rpc("permit_assets_get"); if (p0Missing(a.error)) { const x = await sb.from("settings").select("value").eq("key", "permit_assets").maybeSingle(); a = { data:x.data?.value }; } S.pAssets = (!a.error && a.data) || {}; const g = await sbAll("permit_grants", { order:[["created_at", false]], max:500 }); if (!g.error) S.grants = g.data || S.grants || []; }
let wqCh = null;
/* v790: التحديث المباشر لا يحمل النص الطويل الذي لم يتغير (نص الكتاب، نص المرفقات، الحركات): يبقى ما قُرئ منه بدل أن يسقط جدول الكتاب من الشاشة */
function wqLiveRow(n){ const o = S.wq.find(x => x.id === n.id); if (o) for (const c of [...WQ_COLS.split(","), "actions"]) if (n[c] === undefined) { const v = c === "body" ? o.body0 ?? o.body : o[c]; if (v !== undefined) n[c] = v; }
  return wqAttJoin(n); }
/* v817: كتاب ليس في الشاشة وصل ناقص النص: تُقرأ دفعته كاملة مرة واحدة بدل أن يُعرض بلا مرفقه */
const wqLvNew = new Map(), wqLivePut = n => { S.wq = [wqLiveRow(n), ...S.wq.filter(x => x.id !== n.id)]; wqLiveSoon("watheqa"); };
async function wqLiveFill(){ const part = [...wqLvNew].slice(0, 100); part.forEach(([id]) => wqLvNew.delete(id)); let L = null;
  try { const { data, error } = await sb.from("watheqa_docs").select(WQ_COLS).in("id", part.map(x => x[0])); if (error) throw error; L = data || []; } catch (e) { logErr("wqLiveFill", e); }
  (L || part.map(x => x[1])).forEach(wqLivePut);   // تعذّرت القراءة: يظهر ما وصل بدل أن يسقط الكتاب
  if (wqLvNew.size) await wqLiveFill(); }
function wqLiveGot(n){ if (!n?.id) return; if ((n.att_text !== undefined && n.body !== undefined) || S.wq.some(x => x.id === n.id)) return wqLivePut(n);
  if (!wqLvNew.size) setTimeout(wqLiveFill, 600); wqLvNew.set(n.id, n); }
/* المزامنة تصل حدثًا لكل كتاب: الصفحة تُرسم مرة للدفعة لا مرة لكل كتاب، ومثلها إصدار التصاريح دفعة */
let wqLvT = 0; const wqLvV = new Set(); function wqLiveSoon(...views){ views.forEach(v => wqLvV.add(v)); wqLvT ||= setTimeout(() => { wqLvT = 0; const hit = wqLvV.has(S.view); wqLvV.clear(); if (hit && $("#drawer").hidden) render(); }, 400); }
function liveWq(){ if (wqCh) sb.removeChannel(wqCh); wqCh = sb.channel("wq").on("postgres_changes", { event:"*", schema:"public", table:"watheqa_docs" }, p => wqOn() && wqLiveGot(p.new))
  .on("postgres_changes", { event:"*", schema:"public", table:"permits" }, p => { S.permits = liveRows(S.permits, p); wqLiveSoon("permits"); })
  .on("postgres_changes", { event:"*", schema:"public", table:"permit_grants" }, p => { if (p.new?.id) S.grants = [p.new, ...S.grants.filter(x => x.id !== p.new.id)]; wqLiveSoon("permits", "tasks", "home"); }).subscribe(); }
const wqDate = w => { const m = (w.doc_date || "").match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : (w.created || "").replace(/\//g, "-").slice(0, 10); };
/* تاريخ الموافقة = تاريخ صدورها من الجهة (كتاب الرد «لا مانع»)، لا تاريخ إرسال طلبنا */
const wqApDate = w => { if (w.approval) return wqDate(w); const r = S.wq.filter(x => x.approval && (x.refs || []).includes(w.no)).sort((a, b) => wqDate(a).localeCompare(wqDate(b)))[0]; return r ? wqDate(r) : wqDate(w); };
/* جالية الكتاب (v748). كانت تُستنتج من كلمة واحدة تشبه اسمها، فكل كتاب فيه «علمًا بأن» يُنسب إلى «مركز العلم». القاعدة الآن:
   المركز أو الجمعية باسمها الكامل، والجالية بلغتها أو بلدها في الموضوع ثم في النص، والمنسق باسمه، ثم محاضرو الكتاب المسجلون. وما بقي له أكثر من احتمال يُترك فارغًا ليختاره الموظف. */
const WQ_FAM = [["مليبار|مالايالم", "مليبار|مالايالم|ماليالم|مليالم|كيرل|كيلاوي"], ["اوردي", "اوردي|اردي|اوردو|اردو"], ["تامل|تاميل", "تاميل|تاملي"], ["تلغو", "تلغو|تيلغو|تلجو"], ["باكستان", "باكستان"], ["بنغلاديش", "بنغل|بنجل|بنغال"], ["سريلانك", "سريلانك|سيلاني"], ["افغان", "افغان"], ["صين", "صيني"],
  ["مورو", "مورو(?!ث)|بانجسامور|بانغسامور|فلبين"], ["تجالوج", "تجالوج|تاجالوج|فلبين"], ["اندونيس", "اندونيس"], ["فارسي", "فارسي|ايراني"], ["اثيوب", "اثيوب|امهري|حبشي"], ["نيبال", "نيبال"], ["(^|[^م])غربي", "انجليزي|انكليزي"]].map(([n, t]) => [new RegExp(n), new RegExp("(^|[^\\u0621-\\u064A])(وال|بال|لل|ال|ب|ل|و)?(" + t + ")")]);
const WQ_GHR = WQ_FAM[WQ_FAM.length - 1];
const WQ_LANG = /(?:^|\s)(?:و?(?:بال|لل|ال|ب|ل))?(?:لغه|ناطقه|ناطقين|جاليه|جاليات)[^\n.،؛:]{0,40}/g;   /* في النص: ما يلي «لغة» أو «الجالية» وحده، فلا يُقرأ اسم شخص أو شارع أو جنسية محاضر */
const wqBare = s => norm(s).replace(/[\u064B-\u0652]/g, "");
const WQ_ORG = /^(مركز|لجنه|جمعيه|مجموعه|هيئه|IMWA)/i, wqHead = c => norm(String(c).split(" - ")[0]);
function wqCommAll(w){ const subj = wqBare(w.subj), txt = wqBare((w.subj || "") + " " + (w.body || "")), low = txt.toLowerCase(), org = commNames.filter(c => { const h = wqHead(c).toLowerCase(); if (!WQ_ORG.test(h)) return false; for (let i = low.indexOf(h); i >= 0; i = low.indexOf(h, i + 1)) if (!/[\u0621-\u064Aa-z]/.test(low[i + h.length] || " ")) return true; return false; });
  const nat = t => commNames.filter(c => { const h = wqHead(c); if (WQ_ORG.test(h)) return false; const F = WQ_FAM.filter(x => x[0].test(h)); return F.length ? F.some(x => x[1].test(t) || (x === WQ_GHR && /(جاليه|جاليات|لغه|ناطقه)\s+(ال|لل)غربي/.test(t))) : h.split(/[^\u0621-\u064A]+/).map(k => k.replace(/^ال/, "")).some(k => k.length > 3 && !/^(ناطق|جالي|لغ|تعريف|اسلام|متعدد)/.test(k) && new RegExp("(^|[^\\u0621-\\u064A])(وال|بال|لل|ال)?" + k + "(?![\\u0621-\\u064A])").test(t)); });
  const said = (txt.match(WQ_LANG) || []).join(" | ");
  let M = nat(subj); if (M.length !== 1 && org.length) M = org; if (!M.length) M = nat(said);
  const N = commNames.filter(c => S.coords.some(co => co.comm === c && co.name && norm(co.name).length > 6 && txt.includes(norm(co.name))));
  /* اسم المنسق يرجّح بين جاليات الموضوع ولا يخالفها: اسم محاضر يشبه اسم منسق لا ينقل الكتاب إلى جالية أخرى */
  const real = M.filter(c => !S.comms.find(x => x.name === c)?.pending); return { M, N:real.length ? N.filter(c => real.includes(c)) : N }; }
/* من أكثر من منسق للغة نفسها: من كان محاضرو الكتاب مسجلين عنده وحده */
const WQC = { m:new WeakMap(), sig:[], L:[] };
function wqByLect(w, M){ const t = norm(w.body), hit = new Set(WQC.L.filter(x => M.includes(x[1]) && t.includes(x[0])).map(x => x[1])); return hit.size === 1 ? [...hit][0] : ""; }
function wqComm(w){ const sig = [S.comms, S.coords, S.E]; if (sig.some((x, i) => x !== WQC.sig[i])) { WQC.sig = sig; WQC.m = new WeakMap(); WQC.L = [...new Set((S.E || []).filter(e => e.status !== "ملغى" && e.comm).flatMap(e => String(e.lect || "").split(" / ").map(n => norm(n) + "|" + e.comm)))].map(x => x.split("|")).filter(x => x[0].length > 8); }
  const c = WQC.m.get(w); if (c && c.b === w.body && c.s === w.subj) return c.v; const v = wqComm0(w); WQC.m.set(w, { b:w.body, s:w.subj, v }); return v; }
function wqComm0(w){ const { M, N } = wqCommAll(w), pend = c => !!S.comms.find(x => x.name === c)?.pending; if (N.length === 1) return N[0];
  const real = M.filter(c => !pend(c)), P = M.filter(pend); if (real.length === 1) return real[0]; if (real.length) return wqByLect(w, real); return P.length === 1 ? P[0] : ""; }

/* ---------- Watheqa page ---------- */
/* ---------- Watheqa page (v39): clear, community letters first, request ↔ reply in one card ---------- */
const WQ_JAL = /جالي|درس|دروس|محاضر|دورة|دورات|خطب|خطبة|تجديد|حلق|مهتد|تراويح|القيام|إفطار|افطار|صائم|جولات تعريفية/;
/* B20 (10/12/2026): اتجاه الكتاب من مصدر وثيقة فقط: عمود dir الذي يحسبه wq_classify من الموقّع والمخاطَب (wqx_dir).
   لا يُستنتج الاتجاه من كلمات النص («كتابكم»، «يطيب»، «تهدي» ترد في كتبنا الصادرة أيضًا: 167 كتابًا صادرًا كانت تُعدّ واردة).
   بلا dir: «غير محدد» (لا وارد ولا صادر)، فلا يدخل أي مسار اعتماد. */
const WQ_DIRS = { in:"in", out:"out", internal:"internal" };
function wqDir(w){ return WQ_DIRS[w && w.dir] || ""; }
const wqDirLabel = d => ({ in:"وارد", out:"صادر", internal:"داخلي" })[d] || "غير محدد";
const wqWho = w => [w.sender, w.status].find(x => x && !/^\d{4}\//.test(x) && !/^(جديد|قيد|مكتمل)/.test(x)) || "";
const wqIsJal = w => WQ_JAL.test((w.subj || "") + " " + (w.body || "").slice(0, 400));
const wqKeyNo = n => String(n || "").split("-").sort().join("-");
const wqClean = s => String(s || "").replace(/السيد[ةه]?\s+الفاضل[ةه]?|السادة\s+الأفاضل|المحترم[ةه]?|المحترمين|\/|#\d+/g, " ").replace(/\s+/g, " ").trim();
const wqFrom = w => (String(w.body || "").match(/(?:تهدي|يهدي)\S*\s+((?:إدارة|ادارة|مكتب)\s+[^،,.]{3,45}?)\s+(?:أطيب|اطيب|خالص)/) || [])[1] || wqClean(wqWho(w));
const wqCommName = w => { const m = String(w.subj || "").match(/للجالي[ةه]\s+(\S+)(?:\s+(\S+ي[ةه]))?/); return m ? [m[1], m[2]].filter(Boolean).join(" ").replace(/[()]/g, "") : ""; };
/* ورفض سابق يُذكر قبل «لا مانع» ليس رفض الكتاب (2611-1253-02)، ورفض يأتي بعدها رفض يُراجع. «التي تمت الموافقة عليها» وصف لا حكم */
const WQ_YES = /لا\s*مانع|تمت?\s+الموافق[ةه]|بموافق[ةه]/;
/* الرفض الصريح («نحيطكم علمًا بعدم الموافقة على…») يغلب علامة الموافقة، إلا موافقة جزئية حكم بها الخادم (appr_scope): استثناء درس ليس رفض الكتاب */
const WQ_EXPL = /(?:بعدم|عدم)\s+(?:ال)?موافق[ةه]/;
const wqWhy = w => { const m = String(w.body || "").match(/عدم\s+(?:ال)?موافق[^.\n]*?(?:نظر[اً]*\s+(?:ل|إلى)\s*|وذلك\s+)([^.\n؛]{4,140})/); return m ? m[1].trim() : ""; };
const wqYesText = w => String(w.body || "").replace(/تمت?\s+الموافق[ةه]\s+علي(?:ها|هم|هما|ه)/g, "");
/* رفض بلا أي موافقة. الكتاب الذي فيه الاثنان يبقى موافقة تُفحص صفًا صفًا، والمستثنى منها لا يصدر له تصريح */
const wqNoOnly = w => !w.appr_scope && WQ_EXPL.test(w.body || "") && !WQ_YES.test(wqYesText(w));
const wqRes = w => w.appr_scope && w.approval ? "ok" : WQ_EXPL.test(w.body || "") && !(w.approval && WQ_YES.test(wqYesText(w).split(WQ_EXPL).pop())) ? "no" : w.approval ? "ok" : WQ_NO.test(w.body || "") ? "no" : "";
function wqIndex(){ const by = new Map(); S.wq.forEach(w => w.no && by.set(wqKeyNo(w.no), w)); const reply = new Map();
  for (const w of S.wq) if (wqDir(w) === "in") for (const r of [...(w.refs || []), ...((w.body || "").match(/\d{4}-\d{4}/g) || [])]) { const o = by.get(wqKeyNo(r)); if (o && o !== w && wqDir(o) === "out" && !reply.has(o.id)) reply.set(o.id, w); }
  for (const w of S.wq) if (w.parent && !reply.has(w.parent) && wqParent(w)) reply.set(w.parent, w);
  return reply; }
function wqStateBase(w, reply){ if (wqDir(w) === "out") { const r = reply.get(w.id); if (r) return wqRes(r) === "ok" ? [r.appr_scope ? "موافقة جزئية" : "تمت الموافقة", "ok", r] : wqRes(r) === "no" ? ["لم تتم الموافقة", "bad", r] : ["وصل الرد", "t1", r];
    const d = Math.round((dOf(TODAY) - dOf(wqDate(w))) / 864e5); return [d > 0 ? `بانتظار الرد · ${arCount(d, "يوم")}` : "بانتظار الرد", d > 14 ? "warn" : "", null]; }
  const r = wqRes(w); return r === "ok" ? [w.appr_scope ? "موافقة جزئية" : "موافقة", "ok", null] : r === "no" ? ["اعتذار", "bad", null] : [w.action_state === "لم يُتخذ إجراء" ? "بانتظار إجراء" : "", w.action_state === "لم يُتخذ إجراء" ? "warn" : "", null]; }
/* v314: حالة العرض (القائمة وكتب القاعات) منفصلة عن wqState الذي يقرأ منه مسار الموافقات لنتيجة الرد */
S.wqt = new Map();
async function wqtLoad(){ const { data, error } = await sbAll("wq_track", { key:"wq_id" }); if (error) return logErr("wqt", error); S.wqt = new Map((data || []).map(r => [r.wq_id, r])); }
const WQ_TRK = "2026-10-01";
function wqStage(w, reply){ const tr = S.wqt.get(w.id); if (tr) return tr.state; if (wqDate(w) < WQ_TRK) return "";
  if (wqDir(w) === "out") { const r = reply.get(w.id); if (!r) return "follow"; return !wqIsJal(w) || S.wqn?.has(r.id) || S.wqn?.has(w.id) || (typeof wqNeeds === "function" && !wqNeeds(r)) ? "done" : "follow"; }
  return typeof wqNeeds === "function" && wqNeeds(w) ? "follow" : S.wqn?.has(w.id) || wqDelivered(w) ? "done" : ""; }
const WQ_STG = { follow:["قيد المتابعة", "warn"], done:["منجز ✓", "ok"] };
/* search: a letter is found by its number, subject, sides, text، and by the community and coordinator it concerns */
const _wqK = new WeakMap();
function wqWho2(w){ const d = docBy[w.no] || (w.refs || []).map(r => docBy[r]).find(Boolean), out = [];
  const cm = wqCommName(w), lang = cm.replace(/^ال/, ""), comm = d?.comm || (typeof wqComm === "function" ? wqComm(w) : "");
  if (comm) out.push(comm); if (cm) out.push(cm);
  for (const c of S.coords) { if ((comm && c.comm === comm) || (lang.length > 3 && norm((c.lang || "") + " " + (c.comm || "")).includes(norm(lang)))) out.push(c.name, c.comm || ""); }
  return out; }
function wqKey(w){ let k = _wqK.get(w); if (!k) { k = qn([w.no, w.subj, w.sender, w.to_whom, w.body, ...wqWho2(w)].join(" ")); _wqK.set(w, k); } return k; }
function vWatheqa(){ return hookPipe("vWatheqa", vWatheqa0); }
function vWatheqa0(){
  const reply = wqIndex(), q = String(S.f.wqq || "").trim(), tab = S.f.wqt || "all", kinds = wqkNow()[2];   /* الرد يُبحث عنه في كل الكتب، والمعروض ما يخص التبويب */
  const base = S.wq.filter(w => wqIsJal(w) && (!kinds || kinds.includes(w.kind)));
  const ST = new Map(base.map(w => [w.id, wqStage(w, reply)]));
  const C = { sent:base.filter(w => wqDir(w) === "out" && wqDate(w) >= WQ_TRK), follow:base.filter(w => ST.get(w.id) === "follow"), done:base.filter(w => ST.get(w.id) === "done"), in:base.filter(w => wqDir(w) === "in"), wait:base.filter(w => wqDir(w) === "out" && !reply.has(w.id) && ST.get(w.id) === "follow") };
  let L = tab === "all" ? base : C[tab] || base; if (q) L = qFind(L, q, wqKey, w => [w.no, w.subj, w.sender, w.to_whom, ...wqWho2(w)].join(" "));
  L = [...L].sort((a, b) => wqDate(b).localeCompare(wqDate(a)));
  const I = wqSyncInfo();
  const tiles = [["sent", "الكتب المرسلة", "منذ بداية أكتوبر", C.sent.length, ""], ["follow", "قيد المتابعة", `${C.wait.length} بانتظار الرد · والباقي وصل ردها وتحتاج إبلاغ المنسق`, C.follow.length, "warn"], ["done", "المنجزة", "وصل الرد وأُبلغ المنسق أو وصل حسابه", C.done.length, "ok"], ["in", "الواردة", "كتب وصلتنا من الإدارات", C.in.length, "t1"]];
  const groups = []; for (const w of L.slice(0, 300)) { const m = wqDate(w).slice(0, 7); if (!groups.length || groups[groups.length - 1][0] !== m) groups.push([m, []]); groups[groups.length - 1][1].push(w); }
  const card = w => { if (!ST.has(w.id)) ST.set(w.id, wqStage(w, reply)); const d = wqDir(w), kd = WQK[w.kind], [st, sc, r] = wqStateView(w, reply), cm = wqCommName(w), who = d === "out" ? wqClean(w.to_whom).replace(/^مدير\s+/, "") : wqFrom(w);
    return `<button type="button" class="wq-i wq2 ${d}" data-wq="${esc(w.id)}"><span class="wq-d${kd ? " k-" + kd[1] : ""}"><b>${esc(kd ? kd[0] : wqDirLabel(d))}</b></span>
      <span class="wq-t"><b>${esc(w.subj || "—")}</b>${part(wqParentLine, w)}${who ? `<span class="s">${d === "out" ? "إلى" : "من"}: ${esc(who)}</span>` : ""}${r ? `<span class="wq-r">↳ الرد ${esc(r.no || "")} · ${fmt(wqDate(r))}</span>` : ""}</span>
      <span class="wq-m">${cm ? `<span class="chip">${esc(cm)}</span>` : ""}${ST.get(w.id) ? `<span class="chip ${WQ_STG[ST.get(w.id)][1]}">${WQ_STG[ST.get(w.id)][0]}</span>` : ""}${st ? `<span class="chip ${sc} wn-c">${st}</span>` : ""}${d === "in" && typeof wqNeeds === "function" ? (S.wqn?.has(w.id) ? `<span class="chip ok">أُبلغ المنسق ✓</span>` : wqNeeds(w) ? `<span class="chip gold wnq" role="button" tabindex="0" data-wnq="${esc(w.id)}" title="افتح واتساب برسالة جاهزة">${ei("wa")}أبلغ المنسق</span><span class="chip ok wnq" role="button" tabindex="0" data-wnmk="${esc(w.id)}" title="علّم أنك أبلغته">✓ تم</span>` : "") : ""}<span class="s num">${esc(w.no || "")} · ${fmt(wqDate(w))}</span></span></button>`; };
  return `<div class="wq-head panel"><div class="panel-b"><div>${wqSyncLine()}<span class="s">${esc(I.why || arCount(base.length, "كتاب"))}</span>${wqNowLine()}</div>
      <div class="br-acts">${wqNowBtn()}<button type="button" class="btn" data-ext="${WATHEQA}">فتح وثيقة</button></div></div></div>
    ${wqkPane()}<div class="wq-tiles">${tiles.map(([k, t, s, n, c]) => `<button type="button" class="wq-tile ${c}${tab === k ? " on" : ""}" data-wqt="${tab === k ? "all" : k}"><b class="num">${n}</b><span>${t}</span><small>${s}</small></button>`).join("")}</div>
    ${part(woPanel)}${part(wqTodoBox)}${part(hlxBox)}${part(wpBox)}<div class="toolbar"><div class="search"><svg><use href="#i-search"/></svg><input type="search" class="f" id="wqq" data-fk="wqq" placeholder="ابحث برقم الكتاب أو الجالية أو اسم المنسق أو المسجد…" value="${esc(S.f.wqq || "")}"></div>
      ${tab !== "all" ? `<button type="button" class="btn btn-ghost" data-wqt="all">عرض الكل (${base.length})</button>` : ""}</div>
    <div class="wq-list">${groups.map(([m, G]) => `<div class="wq-mh">${m ? monLabel(m) : "بدون تاريخ"} <span class="num">${G.length}</span></div>${G.map(card).join("")}`).join("") || `<div class="empty">لا توجد كتب في هذا التصنيف</div>`}</div>`;
}

/* ---------- lesson permits with a verifiable barcode (issued by admins only) ---------- */
const VERIFY = id => `${location.origin}${location.pathname.replace(/[^/]*$/, "")}verify.html#${id}`;
function loadQR(){ return window.qrcode ? Promise.resolve() : loadScript("vendor/qrcode-generator@1.4.4/qrcode.js"); }
const pStatus = p => p.revoked ? ["ملغى", "bad"] : p.until < TODAY ? ["منتهي", ""] : ["ساري", "ok"];
/* All permit rows use one explicit control; selection and sending stay separate actions. */
function permitDrawerIsOpen(id){ return S.form?.kind === "permitv" && S.form.id === id && !!$("#drawer:not([hidden])"); }
function permitOpenButton(p){
  return `<button type="button" class="btn btn-primary permit-view-btn" data-permit="${esc(p.id)}" aria-label="عرض التصريح ${esc(p.no)}">${icon("i-eye")} عرض التصريح</button>`;
}
function permitListRow(p, action = ""){
  const [status, tone] = pStatus(p), d = p.data || {};
  const details = [d.mosque, d.date ? fmt(d.date) : "", d.time].filter(Boolean).join(" · ");
  return `<article class="wq-i permit-list-row"><bdi dir="ltr" class="num wq-no">${esc(p.no)}</bdi><span class="wq-t"><b>${esc(d.sheikh || "—")}</b>${details ? `<span class="s">${esc(details)}</span>` : ""}</span><span class="wq-m"><span class="chip ${esc(tone)}">${esc(arStatus(status))}</span><span class="s">حتى ${fmt(p.until)}</span>${p.issued_at ? `<span class="s pl-by">${pname(p.issued_by) ? `أصدره ${esc(pname(p.issued_by))}` : "أُصدر"}<br>${esc(fmtTime(p.issued_at))}</span>` : ""}</span><div class="permit-list-actions">${permitOpenButton(p)}${action}</div></article>`;
}
function vPermits(){ return pauBox() + hookPipe("vPermits", () => axPermitsView(() => hookPipe("vPermits:list", vPermits0))); }
function vPermits0(){
  const q = String(S.f.pq || "").trim(); const L = qList(S.permits, q, p => [p.no, p.data?.sheikh, p.data?.mosque, p.data?.topic].join(" "));
  return `${canPermit() ? `<div class="check ok" id="pn-tour"><span><b>جولة التصاريح</b><br><span class="s">شرح على الشاشة: كيف تصدر وتعدّل وترسل، وكيف تصدر لكتاب فيه أكثر من مسجد.</span></span><button class="btn btn-primary" type="button" data-tour="permits-new">ابدأ الجولة</button></div>` : ""}<div class="toolbar"><div class="search"><svg><use href="#i-search"/></svg><input type="search" class="f" id="pq" data-fk="pq" placeholder="ابحث برقم التصريح أو المحاضر أو المسجد…" value="${esc(S.f.pq || "")}"></div>
    ${canPermit() ? `<button class="btn btn-primary" type="button" data-pnew>${icon("i-plus")} إصدار تصريح</button>${S.admin ? `<button class="btn" type="button" data-pgnew>تفويض موظف بتصريح</button>${isHead() ? `<button class="btn btn-ghost" type="button" data-passets>التوقيع والختم</button>` : `<button class="btn btn-ghost" type="button" data-passets disabled title="يغيّرهما رئيس القسم فقط">${ei("lock")}التوقيع والختم (رئيس القسم)</button>`}` : ""}` : ""}<span class="count">${S.permits.filter(p => pStatus(p)[0] === "ساري").length} ساري · ${S.permits.length} إجمالي</span></div>
    ${grantsPanel()}${!canPermit() && !myGrants().length ? `<div class="check"><b>إصدار التصاريح لرئيس القسم ومدير النظام</b><span>أو لمن يفوّضه رئيس القسم بتصريح محدد، ويظهر لك هنا عند التفويض.</span></div>` : ""}
    ${L.length && canPermit() ? psBar() : ""}
    <div class="wq-list">${L.map(p => canPermit()
      ? `<div class="ps-row">${permitSelection(p)}${permitListRow(p)}</div>`
      : permitListRow(p)).join("") || `<div class="empty">${q ? "لا توجد تصاريح تطابق البحث" : "لا توجد تصاريح بعد"}</div>`}</div>`;
}
const DUR = [["day", "يوم الدرس فقط", 1], ["3", "3 أيام", 3], ["7", "أسبوع", 7], ["30", "شهر", 30], ["90", "3 أشهر", 90], ["180", "6 أشهر", 180]];
/* المعتمِد كما في الخادم (permit_auto_issue): المحفوظ مع التوقيع، ثم آخر تصريح، ثم رئيس القسم في السجل. لا اسم مكتوب في الكود */
const permitHead = () => S.pAssets.head || (S.permits || []).find(p => p.data?.head)?.data.head || S.profiles.find(p => p.id === S.auth.head_id)?.name || "";
/* عنوان الدرس وموعده: للإصدار وللتفويض */
const permitWhenF = d => `<div class="g2">${fld("p-topic", "عنوان الدرس (اختياري)", `<input class="f" id="p-topic" value="${esc(d.topic)}">`)}${fld("p-lang", "اللغة (اختياري)", `<input class="f" id="p-lang" value="${esc(d.lang)}">`)}</div>
    <div class="g3">${fld("p-date", "تاريخ الدرس", `<input class="f" type="date" id="p-date" value="${esc(d.date)}">`)}${fld("p-from", "من", `<input class="f" type="time" id="p-from" value="${esc(d.t_from)}">`)}${fld("p-to", "إلى", `<input class="f" type="time" id="p-to" value="${esc(d.t_to)}">`)}</div>`;
function permitForm(preset, grant){ return hookPipe("permitForm", permitForm0, ...arguments); }
function permitForm0(preset, grant){
  if (!canPermit() && !grant) return toast("إصدار التصاريح لرئيس القسم أو لمن مُنح الصلاحية أو بتفويض منه");
  if (grant) preset = { ...grant.preset, ...preset };
  const d = { sheikh:"", mosque:"", topic:"", lang:"", date:addDays(TODAY, 1), t_from:"19:30", t_to:"20:30", dur:"day", head:permitHead(), ...preset };
  S.form = { kind:"permit", act:preset?.act_id || "", grant:grant?.id || "" }; const lock = grant ? " readonly" : "";
  openDrawer("إصدار " + permitKind(preset?.act_id ? { act_id:preset.act_id } : null).title, `${grant ? `<div class="check ok"><b>تفويض من ${esc(pname(grant.granted_by))}</b><span>صلاحيتك على هذا التصريح فقط: المحاضر والمسجد محددان من رئيس القسم${grant.note ? "، " + esc(grant.note) : ""}</span></div>` : ""}
    ${fld("p-sheikh", "اسم المحاضر", `<input class="f" id="p-sheikh" value="${esc(d.sheikh)}" list="p-lects"${lock}>${peDL("p-lects", "lect")}`)}
    ${fld("p-mosque", "المسجد والمنطقة والمحافظة", `<input class="f" id="p-mosque" value="${esc(d.mosque)}" list="p-mos"${lock}><datalist id="p-mos">${S.mosques.map(m => `<option value="${esc(pMos("مسجد " + m.name, m.area, m.gov))}">`).join("")}</datalist>`)}
    ${permitWhenF(d)}
    <div class="g2">${fld("p-dur", "مدة التصريح", `<select class="f" id="p-dur">${DUR.map(([k, l]) => `<option value="${k}"${k === d.dur ? " selected" : ""}>${l}</option>`).join("")}</select>`)}${fld("p-head", "المعتمِد", `<input class="f" id="p-head" value="${esc(d.head)}"${lock}>`)}</div>
    ${fld("p-note", "ملاحظات (اختياري)", `<input class="f" id="p-note" value="${esc(d.note || grant?.note || "")}" placeholder="مثال: ثاني جمعة من كل شهر، أو كل ثلاثاء بعد المغرب">`)}
    <span class="hint">يُولَّد رقم التصريح ورمز التحقق تلقائيًا. الباركود يفتح صفحة تحقق رسمية تبيّن للإمام صلاحية التصريح الآن.</span>`,
    `<button class="btn btn-primary" data-pissue>إصدار التصريح</button><button class="btn btn-ghost" data-close>إلغاء</button>`);
}
/* صلاحية إصدار التصريح: رئيس القسم ومدير النظام ومن مُنح الصلاحية (profiles.can_permit) دون تفويض لكل تصريح */
const canPermit = () => !!(S.admin || S.me?.can_permit);
/* عنوان الدرس: يُستبعد ما ليس عنوانًا (موضوع الكتاب أو نوع النشاط) ويُكتب «درس ديني» عند غياب العنوان */
/* الدرس الأسبوعي أو الشهري موعده في «الوقت» (كل جمعة…) ومدته في «مدة التصريح»، فلا يُكتب له تاريخ يوم بعينه (أمر يوسف 22/12/2026). القاعدة نفسها في permit-pdf وverify.html وportal-nav.js */
const permitDated = p => { const d = p.data || {}; return d.rep === "once" || String(d.date || "") === String(p.until || "") || !/^(كل|أول|ثاني|ثالث|رابع|آخر)\s|^يوميًا/.test(String(d.time || "").trim()); };
const permitTopic = t => { t = String(t || "").replace(/\s+/g, " ").trim(); return !t || /^(طلب|موافقة|كتاب)(\s|$|[\(:\-–])/.test(t) || /(تجديد|إقامة|اقامة|إيقاف|تعديل)\s+(دروس|أنشطة|انشطة|نشاط)/.test(t) || /^(درس|دروس|محاضرة|دورة|نشاط)$/.test(t) ? "درس ديني" : t; };
/* التصريح ورقة A4 بعرض ثابت (794px) كما تُطبع وتُرسل PDF؛ على الشاشة تُصغَّر لتناسب العرض دون تغيير التنسيق */
/* «ملاحظات» التي تكرر سطر «كتاب الموافقة» حرفيًا (موافقة رقم … سارية حتى …) لا تُطبع مرتين */
const pmNoteDup = d => !!d.book?.no && new RegExp(`^موافقة\\s+${String(d.book.no).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+سارية حتى\\s+[\\d/]+$`).test(String(d.note || "").trim());
/* التصريح صفحة A4 واحدة دائمًا: يُقاس ارتفاعه الطبيعي بعرض 794 قبل الطباعة، وإن زاد عن 1122 (اسم أو مسجد طويل) يُصغَّر كله بنسبة واحدة
   بدل أن يتجاوز الإطار ويقع التوقيع والختم والباركود خارج الصفحة. المتغير --pmz يستعمله قانون الطباعة في add66.css */
function pmFit(el){ if (!el) return; const c = el.cloneNode(true); c.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;height:auto;min-height:0;zoom:1"; document.body.appendChild(c);
  const h = Math.max(c.scrollHeight, c.getBoundingClientRect().height); c.remove(); el.style.removeProperty("zoom"); el.style.setProperty("--pmz", h > 1120 ? (1120 / h).toFixed(4) : "1"); }
function fitPermit(){ const el = $("#permit-paper"); if (!el || el.closest("#permit-print")) return; const b = el.closest(".drawer-b") || el.parentElement, cs = getComputedStyle(b), w = b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 24; el.style.zoom = w > 0 ? Math.min(1, w / 794).toFixed(3) : 1; }
window.addEventListener("resize", () => { try { fitPermit(); } catch (e) { logErr("add17:149", e); } });
async function permitViewBase(id){
  const p = S.permits.find(x => x.id === id); if (!p) return toast("هذا التصريح غير متاح في القائمة الحالية");
  const d = p.data || {}, [st, c] = pStatus(p), url = VERIFY(`${p.id}.${p.code}`);
  const H = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", { day:"numeric", month:"long", year:"numeric" });
  S.form = { kind:"permitv", id };
  openDrawer(`التصريح \u2066${p.no}\u2069`, `<div class="check ${c === "ok" ? "ok" : "warn"}"><b>${arStatus(st)}</b><span>حتى ${fmt(p.until)} · رمز التحقق ${p.code.slice(0, 4)}-${p.code.slice(4)}</span></div>
    <div class="permit-wrap"><div class="permit print-area" id="permit-paper">
      <div class="pm-h"><img class="pm-logo" src="brand/kw-logo.png" alt="شعار دولة الكويت" crossorigin="anonymous"><div class="pm-org"><span class="pm-st gold">دولة الكويت</span><b class="gold">وزارة الشؤون الإسلامية</b><span>إدارة العلاقات الخارجية</span><strong>${esc(secName())}</strong></div><img class="pm-logo2" src="brand/kw-new.png" alt="شعار الكويت الجديدة" crossorigin="anonymous"></div>
      <div class="pm-rule"></div>
      <div class="pm-meta"><div><span>رقم التصريح</span><b dir="ltr">${esc(p.no)}</b></div><div><span>تاريخ الإصدار</span><b>${fmt(kwIso(p.issued_at))}</b></div><div><span>الموافق</span><b>${esc(H.format(new Date(p.issued_at)))}</b></div>${p.issued_by ? `<div><span>أصدره</span><b data-pf="issuer">${esc(pname(p.issued_by))}</b></div>` : ""}</div>
      <div class="pm-ttl"><h2 class="pm-title gold">${permitKind(p).title}</h2><div class="pm-sub">يُبرِز لإمام المسجد عند إقامة ${permitKind(p).noun}</div></div>
      <p class="pm-lead">تُصرِّح إدارة العلاقات الخارجية (${esc(secName())}) ${String(d.sheikh || "").split(/\s+و\s+|\s*[\/،]\s*/).filter(Boolean).length > 1 ? "لأصحاب الفضيلة المشايخ" : "لفضيلة الشيخ"} / <strong data-pf="sheikh">${esc(d.sheikh)}</strong> ب${permitKind(p).verb} في <strong data-pf="mosque">${esc(d.mosque)}</strong>، وفق البيانات الموضحة أدناه.</p>
      <table class="pm-t"><tr><th>اسم الشيخ</th><td data-pf="sheikh">${esc(d.sheikh)}</td></tr><tr><th>المسجد</th><td data-pf="mosque">${esc(d.mosque)}</td></tr><tr><th>عنوان ${permitKind(p).noun}</th><td data-pf="topic">${esc(permitTopic(d.topic))}</td></tr>${d.lang ? `<tr><th>لغة ${permitKind(p).noun}</th><td data-pf="lang">${esc(d.lang)}</td></tr>` : ""}${permitDated(p) ? `<tr><th>التاريخ</th><td data-pd="date">${esc((sd => `${DAYS[dOf(sd).getDay()]} ${fmt(sd)}، ${H.format(dOf(sd))}`)(d.date || kwIso(p.issued_at)))}</td></tr>` : ""}<tr><th>الوقت</th><td data-pf="time">${esc(d.time || "")}</td></tr>${d.book ? `<tr><th>كتاب الموافقة</th><td data-pf="book">رقم <bdi dir="ltr">${esc(d.book.no)}</bdi>${d.book.date ? " بتاريخ " + fmt(d.book.date) : ""}${d.book.to ? "، سارٍ حتى " + fmt(d.book.to) : ""}</td></tr>` : ""}${d.note && !pmNoteDup(d) ? `<tr><th>ملاحظات</th><td data-pf="note">${esc(d.note)}</td></tr>` : ""}</table>
      <div class="pm-valid"><div><span>مدة التصريح</span><b>${esc(d.dur || "")}</b></div><div><span>ينتهي العمل به</span><b data-pd="until">${fmt(p.until)}، 11:59 م</b></div></div>
      <p class="pm-note">يُعدّ هذا التصريح رسميًا ونافذًا خلال مدته فقط ويُلغى تلقائيًا بانتهائها. على إمام المسجد مسح الباركود للتحقق الفوري من صحته وصلاحيته عبر نظام «إنجاز».</p>
      <div class="pm-bottom"><div class="pm-appr"><span>اعتماد رئيس ${esc(secName())}</span><b data-pf="head">${esc(d.head || "")}</b>
        <div class="pm-sig"><div><i>${S.pAssets.sig ? `<img src="${S.pAssets.sig}" alt="">` : "موضع التوقيع"}</i></div><div><i class="r">${S.pAssets.stamp ? `<img src="${S.pAssets.stamp}" alt="">` : "موضع الختم"}</i></div></div></div>
        <div class="pm-qr"><span data-permit-qr aria-live="polite">جارٍ تجهيز الباركود…</span><span>امسح للتحقق</span><b dir="ltr">${p.code.slice(0, 4)}-${p.code.slice(4)}</b></div></div>
      <div class="pm-bar"></div>
    </div></div>`,
    `<button class="btn btn-primary" data-pprint disabled>طباعة / PDF</button><button class="btn" data-pwa="${p.id}">${icon("i-wa")} إرسال</button>${S.admin && !p.revoked ? `<button class="btn btn-ghost bad-t" data-prevoke="${p.id}">إلغاء التصريح</button>` : ""}<button class="btn btn-ghost" data-close>إغلاق</button>`);
  fitPermit();
  const paper = $("#permit-paper");
  await loadQR().catch(e => logErr("add17:permit-qr", e));
  if (!paper?.isConnected || !permitDrawerIsOpen(id) || $("#permit-paper") !== paper) return;
  let qr = ""; try { const q = qrcode(0, "M"); q.addData(url); q.make(); const n = q.getModuleCount(), z = 4; let d = ""; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + z} ${r + z}h1v1h-1z`; qr = `<svg class="pm-qrsvg" viewBox="0 0 ${n + 2 * z} ${n + 2 * z}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="باركود التحقق"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`; } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ }
  const slot = paper.querySelector("[data-permit-qr]");
  if (slot) { if (qr) slot.outerHTML = qr; else slot.textContent = "تعذّر تجهيز الباركود"; }
  const printButton = paper.closest(".drawer")?.querySelector("[data-pprint]") || document.querySelector("[data-pprint]");
  if (printButton) printButton.disabled = false;
  fitPermit();
}
function assetsForm(){
  if (!S.admin) return; S.form = { kind:"passets" };
  openDrawer("التوقيع والختم على التصاريح", `${fld("pa-head", "اسم المعتمِد الافتراضي", `<input class="f" id="pa-head" value="${esc(permitHead())}">`)}
    <div class="g2">${fld("pa-sig", "صورة التوقيع", `<input class="f" type="file" id="pa-sig" accept="image/*">`)}${fld("pa-stamp", "صورة الختم", `<input class="f" type="file" id="pa-stamp" accept="image/*">`)}</div>
    <div class="pm-sig">${S.pAssets.sig ? `<div><i><img src="${S.pAssets.sig}" alt=""></i>التوقيع الحالي</div>` : ""}${S.pAssets.stamp ? `<div><i class="r"><img src="${S.pAssets.stamp}" alt=""></i>الختم الحالي</div>` : ""}</div>
    <span class="hint">يُفضّل صورة PNG بخلفية شفافة. تظهر على كل التصاريح الجديدة والقديمة عند الطباعة.</span>`,
    `<button class="btn btn-primary" data-pasave>حفظ</button><button class="btn btn-ghost" data-close>إغلاق</button>`);
}
const readImg = f => new Promise(res => { if (!f) return res(null); compressImg(f, 600, .92).then(({ canvas }) => flatImg(canvas.toDataURL("image/png")).then(res)).catch(() => res(null)); });
async function assetsSave(){ const shut = drawerNow();
  const sig = await readImg($("#pa-sig").files[0]), stamp = await readImg($("#pa-stamp").files[0]);
  const v = { ...S.pAssets, head:$("#pa-head").value.trim() }; if (sig) v.sig = sig; if (stamp) v.stamp = stamp;
  const { error } = await setSave("permit_assets", v); if (error) return writeFail(error);
  S.pAssets = v; shut(); toast("حُفظ التوقيع والختم");
}

/* ---------- wiring ---------- */
/* أزرار التصريح في نموذج النشاط: أول موعد قادم للنشاط */
function actPermitBtns(e){ if (!e || !canPermit()) return "";
  const nextD = (() => { for (let i = 0; i < 14; i++) { const iso = addDays(TODAY, i); if (e.days.includes(dOf(iso).getDay())) return iso; } return addDays(TODAY, 1); })();
  const sl = e.sl || [1140, 1200], hhmm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
  const pd = esc(JSON.stringify({ sheikh:(e.lect || "").split(" / ")[0], mosque:`${e.mosName}${e.area ? "، " + e.area : ""}`, topic:e.title || "", date:nextD, t_from:hhmm(sl[0]), t_to:hhmm(sl[1]), act_id:e.id }));
  return `<button class="btn btn-ghost" type="button" data-pfrom="${esc(e.id)}" data-pd="${pd}">تصريح</button>${S.admin ? `<button class="btn btn-ghost" type="button" data-pgfrom="1" data-pd="${pd}">تفويض تصريح</button>` : ""}`; }
linkOn("permit", id => { if (S.view !== "permits") go("permits"); return permitView(id); });
linkOn("wq", id => { if (S.view !== "watheqa") go("watheqa"); return wqForm(id); });
hookOn("answer", q => { const m = String(q).match(/\d{4}\s*-\s*\d{4}/); if (m) { const no = m[0].replace(/\s/g, ""); const L = S.wq.filter(w => w.no === no || (w.refs || []).includes(no)); const d = docBy[no];
    if (L.length || d) return { title:`الكتاب ${no}`, items:[...(d ? [{ t:`مسجّل في النظام: ${d.subj || ""}`, s:`${d.comm || ""} · من ${fmt(d.start)} إلى ${fmt(d.end)} · ${arCount(S.E.filter(e => e.doc === no).length, "نشاط")}`, open:`doc:${no}` }] : []), ...L.map(w => ({ t:`وثيقة: ${w.subj}`, s:`${fmt(wqDate(w))} · ${w.sender || ""}${w.approval ? " · لا مانع ✓" : ""}`, open:`wq:${w.id}` }))], extra:"" }; }
  if (/وثيقه|وثيقة|كتب|كتاب/.test(norm(q)) && /موافق|مانع|جديد/.test(norm(q))) { const L = S.wq.filter(w => w.approval && !docBy[w.no] && !(w.refs || []).some(r => docBy[r])); return { title:`موافقات في وثيقة غير مسجلة بالنظام (${L.length})`, items:L.map(w => ({ t:`${w.no}، ${w.subj}`, s:fmt(wqDate(w)), open:`wq:${w.id}` })), extra:"افتح أي كتاب واضغط «تسجيل الموافقة في النظام»." }; } }, "add17:answer");
SUGG.splice(4, 0, ["موافقات وثيقة الجديدة", "i-doc", "موافقات وثيقة جديدة"]);
hookOn("priorities", P0 => { const P = P0; const n = S.wq.filter(w => w.approval && !docBy[w.no] && !(w.refs || []).some(r => docBy[r])).length; if (n) P.push({ w:78, k:"gold", t:`${arCount(n, "موافقة")} في وثيقة غير مسجّلة في النظام`, s:"سجّلها بضغطة لتظهر الأنشطة ومواعيد انتهائها", act:{ go:"watheqa", l:"وثيقة" } }); return P.sort((a, b) => b.w - a.w); }, "add17:_prio17");
hookOn("palAll", A0 => { const A = A0; if (canPermit()) A.unshift({ g:"إجراءات", t:"إصدار تصريح نشاط (باركود)", s:"", ic:"i-badge", run:() => permitForm(), txt:"تصريح باركود درس محاضر" });
  for (const w of S.wq.slice(0, 400)) A.push({ g:"وثيقة", t:`${w.no} ${w.subj}`, s:[fmt(wqDate(w)), w.sender].filter(Boolean).join(" · "), ic:"i-doc", run:() => { go("watheqa"); wqForm(w.id); }, txt:wqWho2(w).join(" ") + " " + [w.no, w.subj, w.sender].join(" ") });
  for (const p of S.permits.slice(0, 200)) A.push({ g:"التصاريح", t:`${p.no} ${p.data?.sheikh || ""}`, s:p.data?.mosque || "", ic:"i-badge", run:() => { go("permits"); permitView(p.id); }, txt:[p.no, p.data?.sheikh, p.data?.mosque].join(" ") });
  return A; }, "add17:_palAll17");
hookOn("boot9", () => { Promise.all([loadWq(), loadPermits(), wqtLoad()]).then(() => { liveWq(); if ($("#drawer").hidden && ["watheqa", "permits", "home"].includes(S.view)) render(); }); }, "add17:_boot9w");
document.addEventListener("click", async ev => {
  const t = ev.target.closest("button"); if (!t) return; const D = t.dataset;
  if (D.wqt) { S.f.wqt = D.wqt; return render(); }
  if (D.wq) return wqForm(D.wq);
  if (D.wqdoc) { closeDrawer(); return listForm("doc", D.wqdoc); }
  if (D.wqtask) { const w = S.wq.find(x => x.id === D.wqtask); if (w) taskForm(null, { title:`متابعة كتاب وثيقة ${w.no}`, details:`${w.subj}\n${w.sender || ""}`, due:addDays(TODAY, 2), link:`#wq:${w.id}` }); return; }
  if (D.pnew !== undefined) return permitForm();
  if (D.pfrom) { try { return permitForm(JSON.parse(D.pd)); } catch (_) { return permitForm(); } }
  if (D.pissue !== undefined) return permitIssue();
  if (D.permit) return permitView(D.permit);
  if (D.passets !== undefined) return assetsForm();
  if (D.pasave !== undefined) return assetsSave();
  if (D.pprint !== undefined) { $("#permit-print")?.remove(); const src = $("#permit-paper"); if (!src) return; const pp = document.createElement("div"); pp.id = "permit-print"; pp.className = "print-area"; document.body.appendChild(pp); pp.innerHTML = src.outerHTML.replace('id="permit-paper"', ""); pp.querySelectorAll(".permit").forEach(pmFit);
    /* اسم ملف PDF الافتراضي = رقم هذا التصريح، فلا يختلط بملف قديم محفوظ */
    const no = (src.textContent.match(/JL-\d{4,8}-\d{3,4}/) || [])[0], t0 = document.title; if (no) { document.title = no; setTimeout(() => { document.title = t0; }, 4000); } return printArea("#permit-print"); }
  if (D.pwa) { const p = S.permits.find(x => x.id === D.pwa); if (!p) return; const q = p.data || {}, txt = waMsg({ t:permitKind(p).title, s:"هذا تصريح نشاطكم.", d:[["رقم التصريح", p.no], ["المحاضر", q.sheikh], ["المسجد", q.mosque], ["الموعد", q.time], ["التاريخ", permitDated(p) ? fmt(q.date) : ""], ["المدة", permitDated(p) ? "" : q.dur], ["ساري حتى", p.until ? fmt(p.until) : ""]], l:["التحقق من التصريح", VERIFY(`${p.id}.${p.code}`)], end:WA_W }); if (navigator.share) { try { await navigator.share({ text:txt }); return; } catch (_) { return; } } const ok = await cpCopy(txt); return toast(ok ? "نُسخ نص التصريح ورابط التحقق" : "تعذّر النسخ"); }
  if (D.prevoke) { if (D.sure !== "1") { D.sure = "1"; t.textContent = "اضغط مرة أخرى للتأكيد"; return; } const { error } = await dbHit(sb.from("permits").update({ revoked:true }).eq("id", D.prevoke)); if (error) return writeFail(error); const p = S.permits.find(x => x.id === D.prevoke); if (p) p.revoked = true; toast("أُلغي التصريح، ويظهر «ملغى» عند المسح" + (p?.act_id ? "، ويصل المنسق إشعار" : "")); return permitView(D.prevoke); }
});
