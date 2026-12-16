/* ================= v234 (JL-AI-LOCAL): «المساعد» العائم — محرك قواعد محلي حتمي داخل المتصفح =================
   المساعد الذكي القائم (add120 وما بعده) يرسل لقطات مختصرة إلى دالة ai على الخادم ثم إلى Gemini. هذه الوحدة لا تلمسه
   ولا توسّع ما يُرسل إليه: كل ما هنا يُحسب من بيانات الصفحة المحمّلة أصلًا بصلاحيات الموظف (S.*)، بلا أي نداء شبكي.
   زر واحد عائم في كل الشاشات يفهم الشاشة الحالية والكيان المفتوح في الدرج، ويقدّم: الملخص، النواقص، الخطوة التالية،
   تفسير مؤشرات الشاشة، مقارنة هذا الشهر بالسابق، مسودة نصية للنسخ فقط، وأوامر عربية بسيطة للتنقل والفلترة.
   كل إجابة تذكر مصدرها، ولا يتخذ المساعد قرارًا ولا يعتمد ولا يرسل ولا يحفظ شيئًا. */

/*AX-PURE*/
const AX_MON = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
const axAdd = (iso, n) => { const d = dOf(iso); d.setDate(d.getDate() + n); return isoOf(d); };
/* تطبيع للمطابقة: بلا «ال» التعريف وبلا ياء النسبة وتاء التأنيث، فتطابق «الفلبينية» «الفلبين» و«فلبينيين» */
const axStem = w => { let s = norm(w).replace(/^و(?=ال)/, "").replace(/^(بال|لل|ال)/, ""); s = s.replace(/(يين|يون|يه|ين|ي|ه)$/, ""); return s; };
const axWords = s => norm(s).split(/[\s،,.؟?!:؛]+/).filter(Boolean);
/* الفترات الزمنية: الأسبوع يبدأ الأحد كما في الكويت */
function axRange(text, today){
  const t = norm(text), d0 = dOf(today), sun = axAdd(today, -d0.getDay()), y = d0.getFullYear(), m = d0.getMonth();
  const mon = (yy, mm) => { const a = new Date(yy, mm, 1), b = new Date(yy, mm + 1, 0); return [isoOf(a), isoOf(b)]; };
  const R = [
    [/(الاسبوع|اسبوع) (القادم|الجاي|المقبل)/, () => [axAdd(sun, 7), axAdd(sun, 13), "الأسبوع القادم"]],
    [/(هذا الاسبوع|الاسبوع الحالي)/, () => [sun, axAdd(sun, 6), "هذا الأسبوع"]],
    [/(الاسبوع (الماضي|السابق))/, () => [axAdd(sun, -7), axAdd(sun, -1), "الأسبوع الماضي"]],
    [/(الشهر|شهر) (القادم|الجاي|المقبل)/, () => [...mon(y, m + 1), "الشهر القادم"]],
    [/(هذا الشهر|الشهر الحالي)/, () => [...mon(y, m), "هذا الشهر"]],
    [/(الشهر (الماضي|السابق))/, () => [...mon(y, m - 1), "الشهر الماضي"]],
    [/(بكره|بكرا|غدا|غد\b)/, () => [axAdd(today, 1), axAdd(today, 1), "غدًا"]],
    [/(اليوم)/, () => [today, today, "اليوم"]],
  ];
  for (const [re, f] of R) { const mm = t.match(re); if (mm) { const [from, to, label] = f(); return { from, to, label, hit:mm[0] }; } }
  return null;
}
/* ترجمة أمر عربي إلى تنقل وفلترة. ctx: { comms, govs, types, titles:{view:title}, today } */
function axParse(text, ctx){
  const out = { view:"", f:{}, did:[], miss:[] }; let t = norm(text);
  if (!t) return out;
  const rg = axRange(t, ctx.today); if (rg) t = t.replace(rg.hit, " ");
  const W = axWords(t), stems = W.map(axStem), has = re => re.test(t);
  // الصفحة
  const SYN = [[/تصريح|تصاريح/, "permits"], [/مهام|مهمه|المهمات/, "tasks"], [/خطباء|خطيب|خطبه/, "khatibs"], [/مساجد|مسجد/, "mosques"],
    [/وثائق|وثيقه|موافقات/, "docs"], [/كتب وثيقه|الكتب/, "watheqa"], [/طلبات|طلب/, "inbox"], [/منسقين|منسقون|منسق/, "coords"], [/تقويم/, "cal"],
    [/احصائيات|احصاءات/, "stats"], [/رادار/, "radar"], [/ناقصه|النواقص/, ""], [/انشطه|نشاط|دروس|درس|محاضرات|دورات/, "acts"]];
  for (const [re, v] of SYN) if (v && has(re) && ctx.titles[v]) { out.view = v; break; }
  if (!out.view) for (const [v, ti] of Object.entries(ctx.titles)) { const n = norm(ti); if (n.length > 3 && t.includes(n)) { out.view = v; break; } }
  // الجالية: مطابقة الجذع مع أسماء الجاليات المسجلة فقط
  const cm = (ctx.comms || []).find(c => { const cs = axWords(c).map(axStem).filter(s => s.length > 2 && s !== "جال"); return cs.length && cs.every(s => stems.some(w => w === s || (w.length > 3 && (w.startsWith(s) || s.startsWith(w))))); });
  const gv = (ctx.govs || []).find(g => stems.includes(axStem(g)));
  const TS = { "درس":["درس","دروس"], "دور":["دور","دورات"], "محاضر":["محاضر","محاضرات"] };
  const ty = (ctx.types || []).find(x => { const s = axStem(x.split(" ")[0]), L = TS[s] || [s]; return stems.some(w => L.includes(w)); });
  const dayI = DAYS.findIndex(d => stems.includes(axStem(d)));
  const isActs = !out.view || out.view === "acts" || out.view === "cal";
  if (isActs && (cm || gv || ty || dayI >= 0 || rg || has(/منتهي|جاري|قادمه|تعارض|ناقص|تنتهي قريبا|قريبا/))) out.view = out.view === "cal" ? "cal" : "acts";
  if (out.view === "acts") {
    if (cm) { out.f.comm = cm; out.did.push("الجالية: " + cm); }
    if (gv) { out.f.gov = gv; out.did.push("المحافظة: " + gv); }
    if (ty) { out.f.type = ty; out.did.push("النوع: " + ty); }
    if (dayI >= 0) { out.f.day = String(dayI); out.did.push("اليوم: " + DAYS[dayI]); }
    const st = has(/تعارض/) ? ["cf", "فيها تعارض"] : has(/ناقص/) ? ["miss", "بياناتها ناقصة"] : has(/تنتهي قريبا|قريبا/) ? ["ينتهي قريباً", "تنتهي قريبًا"]
      : has(/منتهي/) ? ["منتهٍ", "المنتهية"] : has(/جاري|الحاليه|القائمه/) ? ["run", "الجارية"] : has(/قادمه/) ? ["قادم", "القادمة"] : null;
    if (st) { out.f.st = st[0]; out.did.push("الحالة: " + st[1]); }
    if (rg) { out.f.axf = rg.from; out.f.axt = rg.to; out.did.push(`الفترة: ${rg.label} (${fmt(rg.from)} إلى ${fmt(rg.to)})`); }
  } else if (out.view === "permits") {
    const ps = has(/منتهي/) ? "منتهي" : has(/ساري|فعال/) ? "ساري" : has(/ملغ/) ? "ملغى" : "";
    if (ps) { out.f.axps = ps; out.f.ptab = "all"; out.did.push("حالة التصريح: " + ps); }
    if (cm || rg) out.miss.push("فلترة التصاريح بالجالية أو الفترة غير متاحة في صفحتها، فطُبّقت الحالة فقط");
  } else if (out.view === "tasks" && rg && /^\d{4}-\d{2}-01$/.test(rg.from) && rg.to.slice(0, 7) === rg.from.slice(0, 7)) {
    out.f.tkm = rg.from.slice(0, 7); out.did.push("الشهر: " + rg.label);
  }
  if (out.view) out.did.unshift("الصفحة: " + ctx.titles[out.view]);
  if (!out.view) out.miss.push("لم أتعرّف على صفحة أو فلتر في الأمر");
  return out;
}
/* هل للنشاط موعد فعلي داخل الفترة؟ (سريان + يوم من أيامه) */
function axInRange(e, from, to){
  if (!e.live || !e.start || !e.end || e.start > to || e.end < from) return false;
  const a = e.start > from ? e.start : from, b = e.end < to ? e.end : to;
  for (let d = a, i = 0; d <= b && i < 400; d = axAdd(d, 1), i++) if (e.days.includes(dOf(d).getDay())) return true;
  return false;
}
/* مقارنة فترتين: بداية هذا الشهر حتى نهايته، والشهر السابق كاملًا */
function axMonths(today){ const d = dOf(today), y = d.getFullYear(), m = d.getMonth(), iso = (yy, mm, dd) => isoOf(new Date(yy, mm, dd));
  return { cur:[iso(y, m, 1), iso(y, m + 1, 0)], prev:[iso(y, m - 1, 1), iso(y, m, 0)], curL:AX_MON[m], prevL:AX_MON[(m + 11) % 12] }; }
const axIn = (v, [a, b]) => { const s = String(v || "").slice(0, 10); return !!s && s >= a && s <= b; };
function axDelta(c, p){ if (c === p) return "دون تغيير"; const d = c - p, s = d > 0 ? "بزيادة " + d : "بنقص " + (-d);
  return p ? `${s}، بنسبة ${Math.round(Math.abs(d) / p * 100)}%` : `${s}، ولا نسبة لأن السابق صفر`; }
/*AX-PURE-END*/

/* ---------- تعريف الكيانات: الحقول، الجوهري منها، والقواعد ---------- */
const axV = v => v == null || v === "" || (Array.isArray(v) && !v.length) ? "" : Array.isArray(v) ? v.join("، ") : typeof v === "object" ? "" : String(v);
const axD = v => v ? fmt(String(v).slice(0, 10)) : "";
const axWho = id => id && typeof whoName === "function" ? whoName(id) || "" : "";
const axLeft = d => d ? diffDays(TODAY, String(d).slice(0, 10)) : null;
const AXK = {
  act: { label:"نشاط", tbl:"acts", get:id => S.byId?.get?.(id),
    head:e => `نشاط رقم ${e.n ?? "—"}`,
    fields:[["type","النوع"],["comm","الجالية"],["mosName","المسجد"],["area","المنطقة"],["gov","المحافظة"],["lect","المحاضر"],["lang","اللغة"],["days","الأيام",e => e.daily ? "يوميًا" : (e.days || []).map(d => DAYS[d]).join("، ")],
      ["time","الوقت"],["start","البداية",e => axD(e.start)],["end","النهاية",e => axD(e.end)],["st","الحالة المحسوبة"],["doc","رقم الوثيقة"],["status","الحالة المسجلة"]],
    core:["type","comm","mosName","lect","days","time","start","end","doc"],
    next:e => { const R = [];
      const miss = (e.issues || []).filter(i => i.t.startsWith("ناقص")); if (miss.length) R.push([`أكمل ${miss.map(i => i.t.replace("ناقص: ", "")).join("، ")} قبل أي إجراء آخر`, "قواعد التحقق في النظام"]);
      for (const c of e.cf || []) R.push([`راجع التعارض مع النشاط رقم ${c.o?.n ?? "—"} (${c.k === "lect" ? "المحاضر نفسه" : "المسجد نفسه"} في اليوم والوقت نفسه)`, "الأيام والوقت والفترة والمحاضر والمسجد"]);
      const left = axLeft(e.end); if (e.live && left != null && left >= 0 && left <= slaWarn("act.renew") && !lcOn(e)) R.push([`ينتهي بعد ${arCount(left, "يوم", { acc:1 })}: إن كان سيستمر فجهّز طلب التجديد أو التمديد`, "النهاية"]);
      if (e.st === "منتهٍ" && !["مكتمل","ملغى"].includes(e.status)) R.push(["انتهت فترته ولم تُسجّل حالته مكتملًا: تحقّق من تنفيذه ثم حدّث الحالة", "النهاية والحالة المسجلة"]);
      if (e.doc && !e.doc_) R.push([`الوثيقة ${e.doc} غير مسجلة في صفحة الوثائق: سجّلها ليُحسب السريان منها`, "رقم الوثيقة وصفحة الوثائق"]);
      const P = (S.permits || []).filter(p => String(p.act_id) === String(e.id) && !p.revoked && (!p.until || p.until >= TODAY));
      if (e.live && ["جارٍ","ينتهي قريباً","قادم"].includes(e.st) && Array.isArray(S.permits) && !P.length) R.push(["لا يوجد تصريح ساري مرتبط بهذا النشاط: راجع حاجته إلى تصريح", "التصاريح: النشاط المرتبط وساري حتى والإلغاء"]);
      return R; } },
  kh: { label:"خطيب", tbl:"khatibs", get:id => S.khatibs?.get?.(id), head:k => `خطيب الجمعة ${k.name || k.pri || ""}`.trim(),
    fields:[["pri","الخطيب الأساسي"],["bak","الاحتياط"],["comm","الجالية"],["mosque","المسجد"],["area","المنطقة"],["gov","المحافظة"],["lang","اللغة"],["status","الحالة"],["approval","الموافقة"]],
    core:["pri","comm","mosque","bak"],
    next:k => [!k.bak && ["لا يوجد خطيب احتياط: أضف احتياطًا لتجنّب جمعة بلا خطيب", "الاحتياط"], !k.mosque && ["حدّد المسجد", "المسجد"]].filter(Boolean) },
  note: { label:"ملاحظة", tbl:"notes", get:id => S.notes?.get?.(id), head:n => `ملاحظة: ${n.title || ""}`,
    fields:[["title","العنوان"],["prio","الأولوية"],["status","الحالة"],["date","التاريخ",n => axD(n.date)]], core:["title","status"],
    next:n => n.status && !/مغلق|منجز/.test(n.status) && n.date && -axLeft(n.date) > slaGet("note.close").days ? [[`مفتوحة منذ ${arCount(-axLeft(n.date), "يوم", { acc:1 })}: راجع إغلاقها أو تحويلها إلى مهمة`, "الحالة والتاريخ"]] : [] },
  task: { label:"مهمة", tbl:"tasks", get:id => (S.tasks || []).find(t => String(t.id) === String(id)), head:t => `مهمة${t.no ? " رقم " + t.no : ""}: ${t.title || ""}`,
    fields:[["title","العنوان"],["status","الحالة"],["assignee","المكلّف",t => axWho(t.assignee)],["assigner","المُسنِد",t => axWho(t.assigner)],["due","الموعد",t => axD(t.due)],["prio","الأولوية"],["done_at","تاريخ الإنجاز",t => axD(t.done_at)]],
    core:["title","assignee","due"],
    next:t => { const R = [], open = typeof TK_OPEN !== "undefined" ? TK_OPEN.includes(t.status) : !["منجزة","ملغاة"].includes(t.status), left = axLeft(t.due);
      if (open && left != null && left < 0) R.push([`متأخرة ${arCount(-left, "يوم", { acc:1 })}: تابِع مع المكلّف أو عدّل الموعد`, "الموعد والحالة"]);
      if (open && left != null && left >= 0 && left <= slaWarn("task.due")) R.push([`موعدها بعد ${arCount(left, "يوم", { acc:1 })}: تأكّد من سير التنفيذ`, "الموعد"]);
      if (t.waiting === "mgr") R.push(["بانتظار رئيس القسم", "حالة الانتظار"]);
      if (open && !t.due) R.push(["لا موعد محدد: حدّد موعدًا لتظهر في المتابعة", "الموعد"]);
      return R; } },
  permitv: { label:"تصريح", tbl:"permits", get:id => (S.permits || []).find(p => String(p.id) === String(id)), head:p => `تصريح ${p.no || ""}`,
    fields:[["sheikh","الشيخ",p => p.data?.sheikh],["mosque","المسجد",p => p.data?.mosque],["topic","الموضوع",p => p.data?.topic],["date","تاريخ الدرس",p => axD(p.data?.date)],
      ["issued_at","تاريخ الإصدار",p => axD(p.issued_at)],["until","ساري حتى",p => axD(p.until)],["revoked","الحالة",p => p.revoked ? "ملغى" : p.until && p.until < TODAY ? "منتهي" : "ساري"],["act_id","النشاط المرتبط",p => p.act_id ? "رقم " + (S.byId?.get?.(p.act_id)?.n ?? "—") : ""]],
    core:["sheikh","mosque","until","act_id"],
    next:p => { if (p.revoked) return []; const l = axLeft(p.until);
      return [l != null && l < 0 && ["انتهى التصريح: إن استمر الدرس فيلزم تصريح جديد", "ساري حتى"], l != null && l >= 0 && l <= slaWarn("permit.renew") && [`ينتهي بعد ${arCount(l, "يوم", { acc:1 })}: راجع حاجة التجديد`, "ساري حتى"], !p.act_id && ["غير مرتبط بنشاط مسجّل: اربطه لتسهل متابعته", "النشاط المرتبط"]].filter(Boolean); } },
  req: { label:"طلب وارد", tbl:"requests", get:id => (S.reqs || []).find(r => String(r.id) === String(id)), head:r => `طلب وارد: ${r.data?.subj || r.title || ""}`,
    fields:[["subj","الموضوع",r => r.data?.subj || r.subject],["comm","الجالية",r => r.data?.comm],["coord","المنسق",r => r.data?.coord],["org","الجهة",r => r.data?.org],["date","التاريخ",r => axD(r.data?.date)],
      ["status","الحالة"],["created_at","تاريخ الورود",r => axD(r.created_at)],["files","المرفقات",r => Array.isArray(r.files) ? arCount(r.files.length, "ملف") : ""]],
    core:["subj","comm","coord","status"],
    next:r => { const fin = ["معتمد","مرفوض","مكتمل"].includes(r.status), age = r.created_at ? -axLeft(r.created_at) : null;
      return [!fin && age != null && age >= slaGet("req.reply").days && [`مضى ${arCount(age, "يوم")} دون بتّ، تجاوز المدة الاسترشادية: يحتاج دراسة ورفعًا لصاحب الصلاحية`, "الحالة وتاريخ الورود"], !fin && Array.isArray(r.data?.issues) && r.data.issues.length && ["فيه ملاحظات تحقق مسجلة: راجعها قبل الرفع", "ملاحظات التحقق"]].filter(Boolean); } },
  wq: { label:"كتاب وثيقة", tbl:"watheqa_docs", get:id => (S.wq || []).find(w => String(w.id) === String(id)), head:w => `كتاب وثيقة ${w.no || ""}`,
    fields:[["subj","الموضوع"],["dir","الاتجاه"],["doc_date","التاريخ",w => axD(w.doc_date)],["kind","النوع"],["status","الحالة"],["approval","الموافقة"],["sender","المرسل"],["to_whom","إلى"],["signer","الموقّع"]],
    core:["subj","doc_date","status"],
    next:w => [!w.approval && /وارد|in/i.test(w.dir || "") && ["لم تُسجّل الموافقة بعد: تابع الرد", "الموافقة"]].filter(Boolean) },
};
AXK.wqview = AXK.wq;
/* درج قائمة (مسجد/وثيقة/منسق): الحقول من تعريف النموذج نفسه */
function axListSpec(){ const c = S.form?.conf; if (!c) return null; const it = (S[c.ref] || [])[S.form.i]; if (!it) return null;
  return { spec:{ label:c.title, tbl:"refs." + c.ref, head:x => `${c.title}: ${x.name || x.no || ""}`, fields:c.fields.map(([k, l]) => [k, l]), core:c.fields.slice(0, 3).map(f => f[0]).filter(k => !/phone|email|civil/i.test(k)), next:() => [] }, rec:it, id:it.id || it.no || "" }; }

/* ---------- السياق: الشاشة الحالية والكيان المفتوح ---------- */
function axCtx(){
  const view = S.view, dr = $("#drawer"), open = dr && !dr.hidden, k = S.form?.kind;
  let ent = null;
  if (open && k === "list") { const L = axListSpec(); if (L) ent = { kind:"list", ...L }; }
  else if (open && AXK[k] && S.form.id != null) { const rec = AXK[k].get(S.form.id); if (rec) ent = { kind:k, spec:AXK[k], rec, id:S.form.id }; }
  if (open && !ent) ent = { kind:"dom", title:dr.querySelector(".drawer-h h3")?.textContent?.trim() || "", pairs:axDomPairs(dr) };
  return { view, title:(view === "comm" && S.comm) ? S.comm : (TITLES[view] || view), ent };
}
/* لأي درج آخر: أزواج الحقل والقيمة كما تظهر (dt/dd وحقول النموذج)، بلا كلمات المرور */
function axDomPairs(dr){ const P = [];
  dr.querySelectorAll("dl").forEach(dl => dl.querySelectorAll("dt").forEach(dt => { const dd = dt.nextElementSibling; if (dd?.tagName === "DD") P.push([dt.textContent.trim(), dd.textContent.trim().replace(/\s+/g, " ").slice(0, 200)]); }));
  dr.querySelectorAll("label").forEach(l => { const f = l.querySelector("input:not([type=password]):not([type=hidden]):not([type=file]),select,textarea") || (l.htmlFor && document.getElementById(l.htmlFor));
    if (!f || f.type === "password" || f.type === "checkbox") return; const lab = [...l.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(" ").trim() || l.textContent.trim().slice(0, 40);
    const v = f.tagName === "SELECT" ? (f.selectedOptions[0]?.textContent || "") : f.value; P.push([lab.replace(/\s+/g, " ").slice(0, 60), String(v || "").trim().slice(0, 200)]); });
  return P.filter(([a]) => a); }

/* ---------- القدرات ---------- */
const axRow = (spec, rec) => spec.fields.map(([key, lab, f]) => [key, lab, axV(f ? f(rec) : rec[key] ?? rec.data?.[key])]);
const axTimeline = (tbl, id) => (S.audit || []).filter(a => a.row_id != null && String(a.row_id) === String(id) && (!tbl || a.tbl === tbl || String(tbl).startsWith(a.tbl))).sort((a, b) => String(b.at).localeCompare(String(a.at)));
/* COH-1: تسمية أفعال التدقيق من المصدر الموحّد (add400) عبر axLabel()؛ كانت خريطة محلية بـ«إنشاء» ووُحِّدت إلى «إضافة» */
function axSummary(c){ const e = c.ent;
  if (!e) return { t:"الملخص", body:[`أنت في صفحة «${c.title}». افتح سجلًا (نشاطًا أو مهمة أو تصريحًا…) ليلخّصه المساعد من حقوله وسجل تعديلاته.`], src:["الشاشة الحالية"] };
  if (e.kind === "dom") { const F = e.pairs.filter(p => p[1]); return { t:"ملخص " + (e.title || "السجل المفتوح"), body:F.length ? F.slice(0, 14).map(([a, b]) => `${a}: ${b}`) : ["لا حقول مقروءة في هذا الدرج."], src:["حقول الدرج المعروضة (" + F.length + ")"] }; }
  const R = axRow(e.spec, e.rec), filled = R.filter(r => r[2]);
  const lines = [e.spec.head(e.rec)].concat(filled.map(([, l, v]) => `${l}: ${v}`));
  const T = axTimeline(e.spec.tbl, e.id);
  if (T.length) lines.push(`الخط الزمني (${arCount(T.length, { one:"قيد", two:"قيدان", few:"قيود", many:"قيدًا" })}):`, ...T.slice(0, 5).map(a => `${fmtTime ? fmtTime(a.at) : a.at}، ${axLabel(a.action)}${axWho(a.user_id) ? " بواسطة " + axWho(a.user_id) : ""}`));
  else lines.push("الخط الزمني: لا قيود له في آخر سجل تعديلات محمّل.");
  if (e.rec.created_at) lines.push("أُنشئ في " + axD(e.rec.created_at));
  return { t:"الملخص", body:lines, src:[`حقول ${e.spec.label}: ${filled.map(r => r[1]).join("، ")}`, `سجل التعديلات المحمّل (${(S.audit || []).length} قيد) للمعرّف نفسه`] }; }
function axGaps(c){ const e = c.ent;
  if (!e) { const n = (S.E || []).filter(x => x.issues?.some(i => i.t.startsWith("ناقص"))).length;
    return { t:"النواقص", body:[n ? `${arCount(n, "نشاط")} فيها بيانات جوهرية ناقصة. اكتب «الأنشطة الناقصة» في خانة الأوامر لعرضها.` : "لا أنشطة ناقصة البيانات الجوهرية."], src:["قواعد التحقق لكل نشاط: النوع، الجالية، المسجد، التاريخ، اليوم"] }; }
  if (e.kind === "dom") { const E = e.pairs.filter(p => !p[1]); return { t:"النواقص", body:E.length ? E.map(([a]) => "فارغ: " + a) : ["لا حقول فارغة ظاهرة في هذا الدرج."], src:["حقول الدرج المعروضة"] }; }
  const R = axRow(e.spec, e.rec), M = R.filter(r => e.spec.core.includes(r[0]) && !r[2]), extra = e.kind === "act" ? (e.rec.issues || []).filter(i => !i.t.startsWith("ناقص")).map(i => i.t) : [];
  return { t:"النواقص", body:M.length || extra.length ? [...M.map(r => "حقل جوهري فارغ: " + r[1]), ...extra.map(x => "ملاحظة تحقق: " + x)] : ["الحقول الجوهرية مكتملة."],
    src:[`الحقول الجوهرية لـ${e.spec.label}: ${R.filter(r => e.spec.core.includes(r[0])).map(r => r[1]).join("، ")}`].concat(extra.length ? ["قواعد التحقق في النظام"] : []) }; }
function axNext(c){ const e = c.ent;
  if (!e || e.kind === "dom") { const L = axScreenNext(c.view); return { t:"الخطوة التالية المقترحة", body:L.map(x => x[0]), src:L.map(x => x[1]).filter((x, i, a) => a.indexOf(x) === i) }; }
  const L = e.spec.next(e.rec) || [];
  return { t:"الخطوة التالية المقترحة", body:L.length ? L.map(x => x[0]) : ["لا إجراء تقترحه القواعد على هذا السجل الآن."], src:L.length ? L.map(x => x[1]).filter((x, i, a) => a.indexOf(x) === i) : ["قواعد " + e.spec.label] }; }
function axScreenNext(view){ const E = S.E || [], R = [];
  const cf = E.filter(e => e.cf.length).length, miss = E.filter(e => e.issues?.some(i => i.t.startsWith("ناقص"))).length, soon = E.filter(e => e.st === "ينتهي قريباً").length;
  const late = (S.tasks || []).filter(t => t.assignee === S.me?.id && (typeof TK_OPEN === "undefined" || TK_OPEN.includes(t.status)) && t.due && t.due < TODAY).length;
  if (cf) R.push([`${arCount(cf, "نشاط")} فيها تعارض: ابدأ بها (أمر: «الأنشطة فيها تعارض»)`, "التعارضات المحسوبة من الأيام والوقت والفترة"]);
  if (late) R.push([`${late} من مهامك متأخرة عن موعدها`, "المهام: الموعد والحالة"]);
  if (soon) R.push([`${arCount(soon, "نشاط")} تنتهي قريبًا: راجع التجديد (أمر: «الأنشطة تنتهي قريبا»)`, "نهاية الأنشطة"]);
  if (miss) R.push([`${arCount(miss, "نشاط")} بياناتها ناقصة (أمر: «الأنشطة الناقصة»)`, "قواعد التحقق في النظام"]);
  return R.length ? R : [["لا شيء عاجل تكشفه القواعد في بيانات القسم المحمّلة.", "الأنشطة والمهام المحمّلة"]]; }
/* مؤشرات الشاشة: تُقرأ من الشاشة نفسها، والتفسير من قاموس ثابت */
const AX_KPI = [[/تعارض/, "أنشطة سارية تتقاطع في اليوم والوقت والفترة مع نشاط آخر للمحاضر نفسه أو في المسجد نفسه."], [/تنتهي|ينتهي/, "أنشطة نهايتها خلال مهلة التنبيه من اليوم، تُحسب من حقل النهاية أو نهاية سريان الوثيقة."],
  [/اليوم/, "أنشطة سارية يوافق أحد أيامها المسجلة يوم اليوم."], [/الجاري|جاري/, "أنشطة اليوم بين بدايتها ونهايتها وغير ملغاة أو مؤجلة."], [/القادم|قادم/, "أنشطة تبدأ بعد اليوم."], [/منته/, "أنشطة انتهت فترتها."], [/ناقص/, "سجلات ينقصها حقل جوهري واحد على الأقل."],
  [/متأخر/, "عناصر تجاوزت موعدها ولم تُغلق."], [/تصريح|تصاريح/, "تصاريح الدروس بحسب حقلي «ساري حتى» و«ملغى»."], [/مهام|مهمة/, "مهام بحسب حالتها وموعدها والمكلّف."], [/طلب/, "طلبات واردة بحسب حالتها."],
  [/الأنشطة|أنشطة|نشاط/, "عدد الأنشطة المسجلة ضمن النطاق المعروض."], [/خطب|خطيب/, "سجلات خطباء الجمعة."], [/مسجد|مساجد/, "المساجد المسجلة."]];
function axKpis(c){ const box = $("#view"); const K = [];
  box?.querySelectorAll(".kpi").forEach(k => { const l = k.querySelector("span")?.textContent?.trim(), v = k.querySelector("b")?.textContent?.trim(); if (l) K.push([l, v || ""]); });
  const cnt = box?.querySelector(".toolbar .count")?.textContent?.trim();
  const body = K.map(([l, v]) => `${l}: ${v}. ${(AX_KPI.find(([re]) => re.test(l)) || [, "رقم تحسبه الصفحة من بيانات القسم المحمّلة."])[1]}`);
  if (cnt) body.push(`العدّاد «${cnt}»: عدد السجلات المطابقة للفلاتر الحالية من أصل كل السجلات.`);
  if (c.view === "acts" && S.f.axf) body.push(`فلتر الفترة مفعّل: ${fmt(S.f.axf)} إلى ${fmt(S.f.axt)}، ويُحسب النشاط إن كان له يوم من أيامه داخلها.`);
  return { t:"مؤشرات الشاشة", body:body.length ? body : ["لا مؤشرات رقمية ظاهرة في هذه الشاشة."], src:["المؤشرات المعروضة في الشاشة (" + K.length + ")" + (cnt ? " والعدّاد" : "")] }; }
function axCompare(c){ const M = axMonths(TODAY), E = c.view === "comm" && S.comm ? (S.E || []).filter(e => e.comm === S.comm) : (S.E || []), L = [], src = [];
  const row = (lab, cur, prev, s) => { L.push(`${lab}: ${M.curL} ${cur}، ${M.prevL} ${prev}، ${axDelta(cur, prev)}`); src.push(s); };
  const ov = r => E.filter(e => e.start && e.end && e.start <= r[1] && e.end >= r[0] && !["ملغى","مؤجل"].includes(e.status)).length;
  row("أنشطة سارية خلال الشهر" + (c.view === "comm" && S.comm ? " (" + S.comm + ")" : ""), ov(M.cur), ov(M.prev), "الأنشطة: البداية والنهاية والحالة");
  row("أنشطة بدأت في الشهر", E.filter(e => axIn(e.start, M.cur)).length, E.filter(e => axIn(e.start, M.prev)).length, "الأنشطة: البداية");
  if (Array.isArray(S.permits)) row("تصاريح صدرت", S.permits.filter(p => axIn(p.issued_at, M.cur)).length, S.permits.filter(p => axIn(p.issued_at, M.prev)).length, "التصاريح: تاريخ الإصدار");
  if (Array.isArray(S.reqs)) row("طلبات وردت", S.reqs.filter(r => axIn(r.created_at, M.cur)).length, S.reqs.filter(r => axIn(r.created_at, M.prev)).length, "الطلبات: تاريخ الورود");
  if (Array.isArray(S.tasks)) { row("مهام أُنشئت", S.tasks.filter(t => axIn(t.created_at, M.cur)).length, S.tasks.filter(t => axIn(t.created_at, M.prev)).length, "المهام: تاريخ الإنشاء");
    row("مهام أُنجزت", S.tasks.filter(t => axIn(t.done_at, M.cur)).length, S.tasks.filter(t => axIn(t.done_at, M.prev)).length, "المهام: تاريخ الإنجاز"); }
  if (Array.isArray(S.wq) && S.wq.length) row("كتب وثيقة", S.wq.filter(w => axIn(w.doc_date, M.cur)).length, S.wq.filter(w => axIn(w.doc_date, M.prev)).length, "كتب وثيقة: تاريخ الكتاب");
  L.push(`الشهر الحالي محسوب حتى اليوم ${fmt(TODAY)}، فالمقارنة غير مكتملة قبل نهايته.`);
  return { t:`مقارنة ${M.curL} بـ${M.prevL}`, body:L, src }; }
/* مسودة نصية للنسخ فقط: لا إرسال ولا حفظ */
function axDraft(c){ const e = c.ent, H = "مسودة — تحتاج مراجعة", L = [H, ""]; let src = [];
  if (e && e.kind !== "dom") { const n = axNext(c), g = axGaps(c), R = axRow(e.spec, e.rec).filter(r => r[2]);
    L.push("السلام عليكم ورحمة الله وبركاته،", "", `بخصوص ${e.spec.head(e.rec)}:`);
    R.slice(0, 6).forEach(([, l, v]) => L.push(`- ${l}: ${v}`));
    const need = g.body.filter(x => x.startsWith("حقل")), todo = n.body.filter(x => !x.startsWith("لا إجراء"));
    if (need.length) L.push("", "نرجو استكمال ما يلي:", ...need.map(x => "- " + x.replace("حقل جوهري فارغ: ", "")));
    if (todo.length) L.push("", "المطلوب للمتابعة:", ...todo.map(x => "- " + x));
    L.push("", "وتفضلوا بقبول فائق الاحترام والتقدير.");
    src = [...new Set([`حقول ${e.spec.label}: ${R.map(r => r[1]).join("، ")}`, ...g.src, ...n.src])]; }
  else { const k = axKpis(c), nx = axNext(c);
    L.push(`تقرير موجز: ${c.title}`, `التاريخ: ${fmt(TODAY)}`, "", ...k.body.filter(x => !x.startsWith("لا مؤشرات")).map(x => "- " + x.split(". ")[0]), "", "نقاط تحتاج متابعة:", ...nx.body.map(x => "- " + x));
    src = [...k.src, ...nx.src]; }
  return { t:"مسودة نصية", draft:L.join("\n"), body:[], src }; }

/* ---------- الأوامر: تنفيذ التنقل والفلترة ---------- */
function axRun(text){
  const navOk = v => !!document.querySelector(`#nav [data-nav="${v}"],#tabbar [data-nav="${v}"]`) || ["acts","cal","stats","home"].includes(v);
  const p = axParse(text, { comms:typeof commNames !== "undefined" ? commNames : [], govs:GOVS, types:TYPES, titles:TITLES, today:TODAY });
  if (!p.view) return { t:"الأمر", body:["لم أفهم الأمر. أمثلة: «أنشطة الأسبوع القادم للجالية الفلبينية»، «التصاريح المنتهية»، «الأنشطة فيها تعارض»، «مهام هذا الشهر»."], src:["قاموس الأوامر المحلي"] };
  if (!navOk(p.view)) return { t:"الأمر", body:[`صفحة «${TITLES[p.view]}» غير متاحة لحسابك.`], src:["القائمة الجانبية بحسب صلاحياتك"] };
  if (p.view === "acts") Object.assign(S.f, { q:"", type:"", comm:"", gov:"", day:"", st:"", axf:"", axt:"" });
  if (p.view === "permits") S.f.axps = "";
  Object.assign(S.f, p.f); go(p.view);
  const n = p.view === "acts" ? filterActs(S.E || [], S.f).length : p.view === "permits" && p.f.axps ? axPermits().length : null;
  return { t:"نُفّذ الأمر", body:[...p.did, ...(n != null ? [`النتيجة: ${arCount(n, "سجل")}`] : []), ...p.miss], src:["قاموس الأوامر المحلي", ...(p.f.comm ? ["أسماء الجاليات المسجلة"] : [])] }; }

/* فلتر الفترة على الأنشطة، وحالة التصاريح: يُضافان فوق الفلاتر القائمة ولا يغيّرانها */
const _filterActs234 = filterActs;
filterActs = function(L, f){ const R = _filterActs234(L, f); return f && f.axf && f.axt ? R.filter(e => axInRange(e, f.axf, f.axt)) : R; };
const axChip = (lab, key) => `<div class="ax-fchip"><span>${esc(lab)}</span><button type="button" class="btn btn-ghost" data-axclr="${key}" aria-label="إزالة الفلتر">إزالة</button></div>`;
const _vActs234 = vActs;
vActs = function(){ const h = _vActs234(); return S.f.axf ? axChip(`فلتر المساعد: من ${fmt(S.f.axf)} إلى ${fmt(S.f.axt)}`, "act") + h : h; };
const axPermits = () => (S.permits || []).filter(p => !S.f.axps || pStatus(p)[0] === S.f.axps);
if (typeof vPermits === "function") { const _vPermits234 = vPermits;
  vPermits = function(){ if (!S.f.axps || S.f.ptab === "need") return _vPermits234(); const all = S.permits; S.permits = axPermits(); let h; try { h = _vPermits234(); } finally { S.permits = all; }
    return axChip(`فلتر المساعد: التصاريح ${S.f.axps === "ساري" ? "السارية" : S.f.axps === "منتهي" ? "المنتهية" : "الملغاة"}`, "perm") + h; }; }

/* ---------- الواجهة: زر عائم ولوحة واحدة ---------- */
const AX = { open:false, out:null, cmd:"", tool:"" };
const AX_TOOLS = [["sum","الملخص",axSummary],["gap","النواقص",axGaps],["next","الخطوة التالية",axNext],["kpi","مؤشرات الشاشة",axKpis],["cmp","هذا الشهر والسابق",axCompare],["draft","مسودة",axDraft]];
function axCtxLine(c){ return c.ent ? (c.ent.kind === "dom" ? (c.ent.title || "سجل مفتوح") : c.ent.spec.head(c.ent.rec)) : "لا سجل مفتوح"; }
function axOutHTML(o){ if (!o) return `<p class="ax-hint">اختر أداة أو اكتب أمرًا. كل الحساب داخل جهازك من بيانات الصفحة، ولا يُرسل شيء إلى أي خدمة.</p>`;
  return `<section class="ax-out" aria-live="polite"><h4>${esc(o.t)}</h4>${o.draft != null ? `<textarea class="f ax-draft" id="ax-draft" rows="12" readonly>${esc(o.draft)}</textarea><div class="ax-acts"><button type="button" class="btn btn-primary" data-axcopy>نسخ المسودة</button><span class="ax-warn">للنسخ فقط، لا تُرسل ولا تُحفظ</span></div>`
    : `<ul class="ax-l">${o.body.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`}
    <p class="ax-src"><b>المصدر:</b> ${esc(o.src.join(" · "))}</p></section>`; }
function axPaint(){ const p = $("#ax-panel"); if (!p) return; const c = axCtx();
  p.innerHTML = `<div class="ax-h"><b>${ei("spark")}المساعد</b><span class="ax-local">محلي بلا إرسال</span><button type="button" class="x" data-axx aria-label="إغلاق">×</button></div>
    <div class="ax-ctx"><span>الشاشة: <b>${esc(c.title)}</b></span><span>السجل: <b>${esc(axCtxLine(c))}</b></span></div>
    <form class="ax-cmd" data-axform><input class="f" id="ax-q" autocomplete="off" placeholder="أمر: أنشطة الأسبوع القادم للجالية الفلبينية" value="${esc(AX.cmd)}" aria-label="أمر للمساعد"><button type="submit" class="btn btn-primary">تنفيذ</button></form>
    <div class="ax-tools" role="group" aria-label="أدوات المساعد">${AX_TOOLS.map(([k, l]) => `<button type="button" class="btn btn-ghost" data-axt="${k}" aria-pressed="${AX.tool === k}">${l}</button>`).join("")}</div>
    <div class="ax-body">${axOutHTML(AX.out)}</div>
    <p class="ax-foot">اقتراحات للاطلاع فقط: لا يتخذ المساعد قرارًا ولا يعتمد ولا يغيّر أي بيانات.</p>`; }
function axToggle(on){ AX.open = on; const p = $("#ax-panel"), b = $("#ax-fab"); if (!p || !b) return; p.hidden = !on; b.setAttribute("aria-expanded", on ? "true" : "false");
  if (on) { AX.out = null; AX.tool = ""; axPaint(); if (matchMedia("(min-width:901px)").matches) $("#ax-q")?.focus(); } }
function axMount(){ if ($("#ax-fab")) return;
  document.body.insertAdjacentHTML("beforeend", `<button type="button" id="ax-fab" class="ax-fab" aria-expanded="false" aria-controls="ax-panel" title="المساعد: ملخص ونواقص وأوامر بلا إرسال خارجي">${ei("spark")}<span>المساعد</span></button>
    <aside id="ax-panel" class="ax-panel" role="dialog" aria-label="المساعد" hidden></aside>`);
  const d = $("#drawer"); if (d && window.MutationObserver) new MutationObserver(() => { clearTimeout(axDrawer.t); axDrawer.t = setTimeout(axDrawer, 0); }).observe(d, { attributes:true, attributeFilter:["hidden"], childList:true }); }
function axSync(){ axMount(); const app = $("#app"), b = $("#ax-fab"); if (b) b.hidden = !app || app.hidden;
  const cp = $("#cpfab"); document.body.classList.toggle("ax-up", !!cp && !cp.hidden && getComputedStyle(cp).display !== "none");
  if (AX.open) { const c = axCtx(), line = $("#ax-panel .ax-ctx"); if (line) line.innerHTML = `<span>الشاشة: <b>${esc(c.title)}</b></span><span>السجل: <b>${esc(axCtxLine(c))}</b></span>`; } }
/* ARC-02: سجل hooks بدل الغلاف (_afterRender234) */
hookOn("afterRender:chain", function(v){ axSync(); }, "add234:ar1");
/* داخل الدرج: زر «المساعد» في رأسه بدل الزر العائم حتى لا يغطي أزرار الحفظ، ويتابع المساعد الكيان المفتوح */
function axDrawer(){ const d = $("#drawer"), on = !!d && !d.hidden; document.body.classList.toggle("ax-dr", on);
  const h = d?.querySelector(".drawer-h"); if (on && h && !h.querySelector(".ax-dbtn")) h.querySelector("[data-close],.x")?.insertAdjacentHTML("beforebegin", `<button type="button" class="btn btn-ghost ax-dbtn" data-axd title="المساعد: ملخص هذا السجل ونواقصه">${ei("spark")}<span>المساعد</span></button>`);
  axSync(); }
const _openDrawer234 = openDrawer;
openDrawer = function(){ const r = _openDrawer234.apply(this, arguments); axDrawer(); return r; };
document.addEventListener("click", ev => {
  const t = ev.target.closest("#ax-fab,[data-axd],[data-axx],[data-axt],[data-axcopy],[data-axclr]"); if (!t) return;
  if (t.id === "ax-fab" || t.dataset.axd !== undefined) return axToggle(!AX.open);
  if (t.dataset.axx !== undefined) return axToggle(false);
  if (t.dataset.axclr) { if (t.dataset.axclr === "act") { S.f.axf = ""; S.f.axt = ""; } else S.f.axps = ""; return render(); }
  if (t.dataset.axcopy !== undefined) { const v = $("#ax-draft")?.value || ""; (navigator.clipboard?.writeText(v) || Promise.reject()).then(() => toast("نُسخت المسودة، راجعها قبل استعمالها"), () => { $("#ax-draft")?.select(); toast("حدّد النص وانسخه يدويًا"); }); return; }
  const tool = AX_TOOLS.find(x => x[0] === t.dataset.axt); if (!tool) return;
  AX.tool = tool[0]; try { AX.out = tool[2](axCtx()); } catch (e) { console.warn("ax", e); AX.out = { t:tool[1], body:["تعذّر الحساب على هذه الشاشة."], src:["—"] }; }
  axPaint(); $("#ax-panel .ax-out")?.scrollIntoView({ block:"nearest" });
});
document.addEventListener("submit", ev => { if (!ev.target.matches?.("[data-axform]")) return; ev.preventDefault();
  AX.cmd = $("#ax-q")?.value || ""; AX.tool = ""; try { AX.out = axRun(AX.cmd); } catch (e) { console.warn("ax", e); AX.out = { t:"الأمر", body:["تعذّر تنفيذ الأمر."], src:["—"] }; } axPaint(); });
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && AX.open && $("#ax-panel")?.contains(document.activeElement)) { ev.stopPropagation(); axToggle(false); $("#ax-fab")?.focus(); } }, true);
