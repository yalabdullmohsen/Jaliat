/* ================= v265: تجربة Copilot الاحترافية (مشروع «مساعد إنجاز» مسار التشغيل الرسمي، قرار المالك 10/12/2026) =================
   1) المعرفة: بصمة لكل ملف ورقم إصدار وتاريخ تغيير (لا يتغير الإصدار إلا إذا تغيّر المحتوى)، وكشف «ملفات تحتاج تحديثًا» عند تغيّر
      الإجراءات أو المهل أو مركز المعرفة، وإزالة المكرر من مركز المعرفة. البيان يُحفظ في settings.copilot_kb_manifest (لا بيانات حساسة).
   2) التجربة: ضغطة واحدة من السؤال المقترح أو الإجراء السياقي تجهّز السياق وتنسخه وتفتح المشروع (ما دام تفاعل المستخدم قائمًا)،
      وأسئلة مقترحة لكل شاشة، وإجراءات تخصصية (المهل، النواقص والتعارضات، تقرير، توصية، شرح الإجراء).
   3) الحماية: لا تنفيذ تلقائي لأوامر Copilot إطلاقًا؛ «تنفيذ الكل» بتأكيد صريح؛ الحذف وتسجيل الخطب (أثرها مالي) وتعديل الخطباء
      (بيانات شخصية) لا تُنفَّذ من نص Copilot بل من شاشاتها. كل تنفيذ بجلسة الموظف نفسه فتسري صلاحيات الخادم (RLS) لا الواجهة وحدها. */

/*AGK-VER-PURE*/
const AGK_MAN_KEY = "copilot_kb_manifest";
/* FNV-1a 32 بت: بصمة لكشف التغيير فقط (ليست أمانًا)، بعد حذف سطر تاريخ التوليد كي لا يتغير الإصدار بلا تغيير محتوى */
function agkHash(t){ t = String(t || "").replace(/تاريخ التوليد: [^\n]*/g, ""); let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); }
/* يزيل الأقسام المكررة من مركز المعرفة (العنوان والمتن بعد التطبيع) */
function agkDedupe(text){ const parts = String(text || "").split(/\n(?=## )/), seen = new Set(), out = []; let n = 0;
  for (const p of parts) { if (!/^## /.test(p)) { out.push(p); continue; }
    const k = p.replace(/\s+/g, " ").replace(/[ًٌٍَُِّْـ]/g, "").replace(/\(رقم [^)]*\)|بتاريخ \S+/g, "").trim();
    if (seen.has(k)) { n++; continue; } seen.add(k); out.push(p); }
  return { text:out.join("\n"), removed:n }; }
/* يقارن الحزمة بالبيان السابق: الملفات المتغيرة والجديدة والمحذوفة، ورقم الإصدار التالي */
function agkDiff(files, prev, at){ prev = prev && prev.files ? prev : { ver:0, files:{} };
  const cur = {}, changed = [], added = [], removed = [];
  for (const f of files) { if (f.name === "00-اقرأني.txt") continue; const h = agkHash(f.text), o = prev.files[f.name];
    if (!o) added.push(f.name); else if (o.h !== h) changed.push(f.name);
    cur[f.name] = { h, at:(!o || o.h !== h) ? at : o.at }; }
  for (const k of Object.keys(prev.files)) if (!cur[k]) removed.push(k);
  const dirty = !!(changed.length || added.length || removed.length);
  return { dirty, changed, added, removed, man:{ ver:(prev.ver || 0) + (dirty ? 1 : 0), at:dirty ? at : (prev.at || at), files:cur } }; }
function agkManText(m){ return `\n## الإصدار ${m.ver} (آخر تغيير في المحتوى: ${m.at})\n` + Object.entries(m.files).map(([k, v]) => `- ${k}: آخر تغيير ${v.at}، البصمة ${v.h}`).join("\n") + "\n"; }
/*AGK-VER-PURE-END*/

const AGK = { man:null, loaded:0, pending:null, diff:null, diffAt:0, busy:false };
async function agkManLoad(force){ if (!force && AGK.man && Date.now() - AGK.loaded < 6e4) return AGK.man;
  try { const { data } = await sb.from("settings").select("value").eq("key", AGK_MAN_KEY).maybeSingle(); AGK.man = data?.value || LS.get("agk-man", null); } catch (_) { AGK.man = LS.get("agk-man", null); }
  AGK.loaded = Date.now(); return AGK.man; }
const _agkBuild265 = agkBuild;
agkBuild = function(src, o){ const pk = _agkBuild265(src, o);
  const kb = pk.files.find(f => f.name === "05-مركز-المعرفة.txt");
  if (kb) { const d = agkDedupe(kb.text); kb.text = d.text; pk.stats.kbDup = d.removed; }
  const df = agkDiff(pk.files, AGK.man, (src && src.at) || "");
  const ix = pk.files.find(f => f.name === "00-اقرأني.txt"); if (ix) ix.text += agkManText(df.man);
  pk.diff = df; pk.chars = pk.files.reduce((n, f) => n + f.text.length, 0); AGK.pending = df; return pk; };
const _agkRun265 = agkRun;
agkRun = async function(){ await agkManLoad(true); const before = LS.get(agkKey(), null)?.at; AGK.pending = null;
  await _agkRun265(); const after = LS.get(agkKey(), null)?.at;
  if (after && after !== before && !AGT.err && AGK.pending) { const m = AGK.pending.man; LS.set("agk-man", m);
    const r = await setSave(AGK_MAN_KEY, m); if (r?.error) logErr("agk:manifest", r.error);
    AGK.man = m; AGK.loaded = Date.now(); AGK.diff = { ...AGK.pending, dirty:false, changed:[], added:[], removed:[] }; AGK.diffAt = Date.now();
    toast(AGK.pending.dirty ? `الحزمة الآن الإصدار ${m.ver}؛ تغيّر: ${[...AGK.pending.changed, ...AGK.pending.added].join("، ") || "حذف ملفات"}` : `لا تغيير في محتوى الحزمة (الإصدار ${m.ver})`);
    cpmPaint(); } };
/* كشف الملفات التي تحتاج تحديثًا: يُبنى من المصادر الحالية ويقارن بآخر بيان مرفوع، بلا رفع */
async function agkCheck(){ if (AGK.busy) return; AGK.busy = true;
  try { await agkManLoad(true); const pk = agkBuild(await agkSources(), agtO()); AGK.diff = pk.diff; AGK.diffAt = Date.now(); }
  catch (e) { logErr("agk:check", e); } AGK.busy = false; cpmPaint(); }
function agkVerHTML(){ const m = AGK.man, d = AGK.diff;
  const st = !m ? "لم يُسجَّل إصدار بعد؛ حدّث الحزمة ليبدأ الترقيم." : `الإصدار ${m.ver}، آخر تغيير في المحتوى ${typeof fmt === "function" ? fmt(m.at) : m.at}.`;
  const ch = !d ? (AGK.busy ? "جارٍ الفحص…" : "") : !d.dirty ? "كل الملفات مطابقة للإجراءات والمهل الحالية." :
    `تحتاج تحديثًا: ${[...d.changed, ...d.added].join("، ") || "—"}${d.removed.length ? "؛ لم تعد موجودة: " + d.removed.join("، ") : ""}. اضغط «تحديث حزمة معرفة الوكيل»، ثم أرفق أي ملف جديد بالمشروع في Copilot.`;
  return `<div class="agk-ver"><b>إصدار المعرفة</b><span>${esc(st)}</span>${ch ? `<span class="${d && d.dirty ? "agk-dirty" : "agk-ok"}">${esc(ch)}</span>` : ""}<button type="button" class="btn btn-ghost" data-agkchk>${AGK.busy ? "جارٍ الفحص…" : "افحص التغييرات"}</button></div>`; }
const _agtPathsHTML265 = agtPathsHTML;
agtPathsHTML = function(){ const h = _agtPathsHTML265(); if (!AGK.man && !AGK.loaded) agkManLoad().then(() => cpmPaint()).catch(e => logErr("agk:manload", e));
  if (S.admin && !AGK.busy && Date.now() - AGK.diffAt > 3e5) { AGK.diffAt = Date.now(); setTimeout(agkCheck, 0); }
  return S.admin ? h + agkVerHTML() : h; };
document.addEventListener("click", ev => { if (ev.target.closest?.("[data-agkchk]")) { ev.preventDefault(); agkCheck(); } }, true);

/* 2) أسئلة مقترحة لكل شاشة، وإجراءات تخصصية */
Object.assign(CPM_SUG, {
  watheqa:["ما الكتب التي تنتظر ردًا وتجاوزت مهلتها الاسترشادية؟", "جهّز مسودة كتاب متابعة لموافقة متأخرة"],
  tasks:["ما المهام المتأخرة ومن المسؤول عنها؟", "رتّب مهامي حسب الأولوية والمهلة"],
  renew:["ما الأنشطة التي تحتاج تجديدًا قبل انتهاء فترتها؟", "ما خطوات تجديد النشاط وتصريحه ومهلها؟"],
  sla:["اشرح مهل معاملة النشاط ونقاط بدئها", "ما الفرق بين المهلة الاسترشادية والنص النظامي؟"],
  kb:["ما التعاميم والقرارات المعتمدة المتعلقة بهذه الشاشة؟", "لخّص أحدث ما في مركز المعرفة"],
  report:["جهّز مسودة تقرير شهري من هذه الشاشة", "ما المؤشرات التي تحتاج توصية إدارية؟"],
  weekly:["جهّز مسودة تقرير الأسبوع للرفع لرئيس القسم", "ما أبرز المتأخر هذا الأسبوع؟"],
  halls:["ما خطوات حجز القاعة ومهلة القرار؟", "هل في الحجوزات تعارض؟"],
  sermrec:["ما الخطب الناقصة التسجيل وما الخطوة التالية؟", "ما خطوات طلب تصحيح سجل خطبة؟"],
  rewards:["ما خطوات اعتماد كشف المكافآت ومهلته؟ (بلا مبالغ)", "ما النواقص قبل الاعتماد؟"],
  docs:["ما الكتب المرتبطة بهذه الجالية وحالتها؟", "جهّز مسودة رد على هذا الكتاب"],
  coords:["ما بيانات المنسقين الناقصة؟", "ما خطوات اعتماد طلب منسق جديد؟"],
  comms:["ما الجاليات التي تنقصها بيانات أو أنشطة؟", "لخّص وضع هذه الجالية"],
  oblig:["ما الالتزامات المستحقة هذا الأسبوع؟", "رتّب الالتزامات حسب الخطورة"],
  myinbox:["ما الذي يحتاج قرارًا مني اليوم؟", "جهّز ردودًا مختصرة على المعلّق"],
  cal:["ما التعارضات في التقويم هذا الأسبوع؟", "ما الأنشطة التي تبدأ قريبًا بلا تصريح؟"],
  guide:["اشرح هذا الإجراء خطوة بخطوة", "ما الأدوار المسؤولة في هذا الإجراء؟"] });
CPM_ACTS.push(["sla", "حلّل المهل والتأخير", "حلّل المهل في هذا السجل: المهلة ونقطة بدايتها، هل تأخر، ومتى يُصعَّد وإلى من. اذكر أنها استرشادية."],
  ["gap", "النواقص والتعارضات", "ما النواقص والتعارضات في هذا السجل، وما الذي يحتاج تأكيدًا قبل الحكم بالتعارض؟"],
  ["rep", "مسودة تقرير", "جهّز مسودة تقرير موجز عن هذا السجل: ملخص، وقائع مما لُصق فقط، ملاحظات، ثم توصيات منفصلة."],
  ["rec", "توصية إدارية", "اعرض الخيارات الإدارية لهذا السجل مع سبب كل خيار ومخاطره، والقرار للموظف المختص."],
  ["how", "اشرح الإجراء", "اشرح الإجراء الذي يخص هذا السجل: الخطوات والمسؤول والمهلة، مع الاستشهاد بالملفات."]);

/* ضغطة واحدة: إن بقي تفاعل المستخدم قائمًا بعد التجهيز، يُنسخ ويُفتح فورًا؛ وإلا يبقى زر «انسخ وافتح» */
const _agtPrepare265 = agtPrepare;
agtPrepare = async function(q, act){ const n0 = CPM.chat.length; await _agtPrepare265(q, act);
  const i = CPM.chat.length - 1, m = CPM.chat[i];
  if (CPM.chat.length > n0 && m && m.role === "agent" && !m.opened && LS.get("agp-one", true) !== false && navigator.userActivation?.isActive) agtGo(i); };

/* 3) الحماية: لا تنفيذ تلقائي، وأوامر حساسة لا تُنفَّذ من نص Copilot */
try { Object.defineProperty(CPX, "auto", { get:() => false, set:() => {}, configurable:true }); LS.set("cpauto", false); } catch (e) { logErr("add265:cpx", e); }
const CPX_BLOCK = { delete_act:"الحذف", set_sermon:"تسجيل الخطب (أثرها على المكافآت)", update_khatib:"تعديل بيانات الخطباء" };
const _runAction265 = runAction;
runAction = async function(a){ if (a && CPX_BLOCK[a.op]) throw new Error(`${CPX_BLOCK[a.op]} لا يُنفَّذ من رد Copilot؛ نفّذه من شاشته بصلاحياتك`);
  return _runAction265(a); };
const _cpxRender265 = cpxRender;
cpxRender = function(){ _cpxRender265(); const box = $("#cpx"); if (!box || !CPX.list.length) return;
  box.querySelector("#cpx-auto")?.closest("label")?.remove();
  const b = box.querySelector(".cpx > b"); if (b && !box.querySelector(".cpx-safe")) b.insertAdjacentHTML("afterend", `<p class="cpx-safe">راجع كل أمر قبل تنفيذه. لا يُنفَّذ شيء تلقائيًا، ويُنفَّذ بصلاحياتك على الخادم. الحذف وتسجيل الخطب وتعديل الخطباء من شاشاتها فقط.</p>`);
  CPX.list.forEach((x, k) => { if (!x.st && CPX_BLOCK[x.a?.op]) { const r = box.querySelector(`[data-cpxrun="${k}"]`); if (r) { r.disabled = true; r.textContent = "من شاشته فقط"; } } }); };
const _cpxAll265 = cpxAll;
cpxAll = async function(skip){ const n = CPX.list.filter(x => !x.st && !CPX_BLOCK[x.a?.op]).length; if (!n) return toast("لا أوامر قابلة للتنفيذ هنا");
  if (!(await uiConfirm(`تنفيذ ${n} أمر من رد Copilot بصلاحياتك؟ راجعتها كلها؟`))) return;
  CPX.list.forEach(x => { if (!x.st && CPX_BLOCK[x.a?.op]) { x.st = "err"; x.msg = `${CPX_BLOCK[x.a.op]} من شاشته فقط`; } });
  return _cpxAll265(true); };
