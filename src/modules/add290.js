/* ================= v290: «مساعد إنجاز» الموحد (قرار المالك 10/12/2026) =================
   مساعد مؤسسي واحد بنقطة دخول واحدة يحل محل: المساعد العائم (add234)، تبويب Copilot في لوحته (add254/255/263/265)،
   صفحة «المساعد الذكي» (add173/add190)، وصفحة Copilot في القائمة وأيقونتها العائمة (add5/add72).
   الوحدات القديمة لا تُحذف: نقاط دخولها تُعاد إلى هذا المساعد، وإعدادات تكامل Copilot القائمة تبقى في «إعدادات متقدمة».
   المكوّنات (بالترتيب في هذا الملف):
     1) المحرك النقي (IA-PURE): التطبيع، المرادفات واللهجة الكويتية، مطابقة النوايا القواعدية والتوجيه، تحليل الأشهر،
        مرشح الحساسية، الحسابات (التجديد، التعارض، التوزيع، الخطباء، التقرير الشهري، المقارنة، النواقص)، CSV، بحث المعرفة.
     2) أدوات الاستعلام: تقرأ ما حمّلته الصفحة بصلاحيات الموظف أو تستدعي القراءات القائمة نفسها (RLS على الخادم)،
        ثم دوال B11 (assistant_*) إن طُبّقت (فحص توفر، وتعمل قبل التطبيق وبعده).
     3) مدير السياق: الشاشة الحالية والسجل المفتوح ⇒ أسئلة مقترحة.
     4) طبقة Copilot: انتقال وعودة فقط (لا دمج مباشر): سياق مسموح بعد المرشح، نسخ وفتح، ولصق الرد ملاحظة «من Copilot — غير متحقق».
     5) المعرفة: حزمة المعرفة القائمة (agkSources/agkBuild، الملفات 00-08) بإصدارها وتاريخها، وبحث محلي فيها.
     6) مسودات الإجراءات: بطاقة مراجعة، ولا تنفيذ إلا بضغطة المستخدم وعبر النماذج القائمة (تحقق الخادم نفسه).
     7) الواجهة: لوحة جانبية قابلة للتوسعة والسحب (حاسوب) وشاشة كاملة (جوال) تحترم لوحة المفاتيح (visualViewport) وsafe-area.
   لا نموذج لغوي خارجي إطلاقًا. كل نص من ملف أو من Copilot غير موثوق: يُعرض بـesc() فقط. */

/*IA-PURE*/
const IA_DIAC = /[ً-ٰٟـ]/g;
const IA_AR_DIG = "٠١٢٣٤٥٦٧٨٩", IA_FA_DIG = "۰۱۲۳۴۵۶۷۸۹";
/* تطبيع عربي للمطابقة: بلا تشكيل ولا تطويل، الهمزات والتاء المربوطة والألف المقصورة، الأرقام الهندية إلى عربية */
function iaNorm(s){ return String(s == null ? "" : s).replace(IA_DIAC, "")
  .replace(/[٠-٩]/g, d => String(IA_AR_DIG.indexOf(d))).replace(/[۰-۹]/g, d => String(IA_FA_DIG.indexOf(d)))
  .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").toLowerCase()
  .replace(/[^\p{L}\p{N}\s/-]/gu, " ").replace(/\s+/g, " ").trim(); }
/* جذع تقريبي: يزيل أدوات الربط والتعريف واللواحق الشائعة، فتطابق «للأنشطة» «نشاط» تقريبًا */
function iaStem(w){ let s = iaNorm(w); if (s.length > 4) s = s.replace(/ا$/, "");
  if (s.length > 4) s = s.replace(/^(وبال|وال|فال|بال|كال|لل|ال)/, "");
  else if (s.length > 3) s = s.replace(/^(ال)/, "");
  if (s.length > 4) s = s.replace(/(ات|ين|ون|يه|ها|هم|نا)$/, "");
  else if (s.length > 3) s = s.replace(/[هي]$/, "");
  return s; }
const iaToks = s => iaNorm(s).split(" ").filter(Boolean);
/* المفاهيم: مرادفات فصحى ولهجة كويتية (شنو، وين، شكثر، اللي، الحين...) */
const IA_C = {
  today:["اليوم","الحين","هالحين","الحين","الان","حاليا","هاليوم","باجر"],
  me:["مني","علي","عندي","لي","حقي","حقتي","ابي","اسوي","سوي","شغلي","مهامي","انا"],
  need:["مطلوب","المطلوب","لازم","يبيله","يبي","تبي","يحتاج","تحتاج","يحتاجون","اولويات","الاولويات","سوي","اسوي","اعمل","شغل"],
  renew:["تجديد","يجدد","تجدد","التجديد","تنتهي","ينتهي","ينتهون","منتهيه","تخلص","يخلص","قارب","قاربت","قربت","انتهاء"],
  act:["نشاط","انشطه","الانشطه","نشاطات","دروس","درس","محاضره","محاضرات","دوره","دورات","حلقات"],
  permit:["تصريح","تصاريح","التصاريح","التصريح","تصريحات"],
  late:["متاخر","متاخره","المتاخره","متاخرين","تاخر","تاخرت","فات","فاتت","ناقصه","بدون","بلا","ماله","مالها","منتهي","المنتهيه","منتهيه"],
  conflict:["تعارض","تتعارض","تعارضات","التعارض","التعارضات","تضارب","تداخل","متعارض","متعارضه","تتضارب","يتعارض"],
  khatib:["خطيب","خطباء","الخطباء","الخطيب","خطب","الخطب","خطبه","خطبات"],
  rank:["ترتيب","رتب","رتبهم","اكثر","الاكثر","اعلى","افضل","عدد","كم","شكثر","اكثرهم","تصنيف"],
  dist:["توزيع","وزع","توزع","موزعه","حسب","لكل","على","بين"],
  comm:["جاليه","جاليات","الجاليات","الجاليه","جالية"],
  report:["تقرير","التقرير","ملخص","احصائيه","احصائيات","حصيله","موجز","خلاصه"],
  month:["شهر","الشهر","شهري","الشهري","شهريا","يناير","فبراير","مارس","ابريل","مايو","يونيو","يوليو","اغسطس","سبتمبر","اكتوبر","نوفمبر","ديسمبر"],
  compare:["قارن","مقارنه","قارنلي","مقابل","فرق","الفرق","مقارنا","وش الفرق"],
  head:["رئيس","المدير","مدير","اعتماد","يعتمد","توقيع","بانتظار","تنتظر","انتظار"],
  tx:["معامله","معاملات","المعاملات","طلبات","طلب","الطلبات","كتب","مهام"],
  reward:["مكافات","المكافات","مكافاه","المكافاه","مكافاة","كشف","الكشف","كشوف","بنك","البنك"],
  missing:["ناقص","ناقصه","نواقص","النواقص","الناقصه","اكمال","فارغ","فارغه","ناقصين","مكتمل","مكتمله"],
  data:["بيانات","البيانات","معلومات","حقول"],
  compose:["صغ","صيغ","صياغه","اكتب","اكتبلي","حرر","حررلي","ترجم","ترجمه","اعد","خطاب","مذكره","ايميل","بريد","رساله رسميه","كتاب رسمي","حسن"],
  summarize:["لخص","لخصلي","تلخيص","اختصر"],
  howto:["كيف","شلون","خطوات","الخطوات","اجراء","اجراءات","الاجراء","لائحه","اللائحه","تعميم","تعاميم","قرار","قانون","شروط","مهله","المهله","المده","دليل","طريقه","سياسه"],
  draft:["انشئ","انشي","سوي مهمه","اضف","ضيف","ذكرني","تذكير","ذكرني","اسند","سند","جهز","جهزلي","سجل"],
  task:["مهمه","مهام","المهمه"],
  remind:["ذكرني","تذكير","نبهني","فكرني"],
  assign:["اسند","سند","وزع","كلف","تكليف","اسناد"],
  msg:["مراسله","رساله","بلغ","ابلغ","راسل"],
  wq:["وثيقه","كتاب","كتب","الكتب","مراسلات","المراسلات","الوارد","وارد","صادر","خطابات"],
  reply:["رد","ردود","الرد","الردود","انرد","يرد","ردوا","جواب"],
  noreply:["بلا رد","ما انرد","ما ردوا","لم يرد","بدون رد","ما جانا رد"],
  cond:["شروط","شرط","الشروط"],
  complete:["استكمال","يستكمل","استيفاء","نواقص الرد"],
  approval:["موافقه","موافقات","الموافقه","الموافقات"],
  arrived:["وصل","وصلت","ورد","وردت","جديد","الجديد","تحدث"],
};
const IA_CS = Object.fromEntries(Object.entries(IA_C).map(([k, L]) => [k, L.map(iaNorm)]));
/* أي مفاهيم في النص (عبارات كاملة أو كلمات بعد التطبيع أو الجذع) */
function iaConcepts(text){ const t = " " + iaNorm(text) + " ", toks = iaToks(text), stems = new Set(toks.map(iaStem)), hit = {};
  for (const [k, L] of Object.entries(IA_CS)) for (const w of L) {
    if (w.includes(" ") ? t.includes(" " + w + " ") : (toks.includes(w) || stems.has(iaStem(w)))) { hit[k] = (hit[k] || 0) + 1; break; } }
  return hit; }
/* النوايا الداخلية: الأوزان والحد الأدنى. المسار: data (أدوات إنجاز) أو kb (المعرفة) أو copilot (انتقال) أو draft (مسودة إجراء) */
const IA_INTENTS = [
  { id:"today", t:"المطلوب منك اليوم", w:{ today:2, need:2, me:1 }, min:3, ex:"شنو المطلوب مني اليوم؟" },
  { id:"renew", t:"الأنشطة التي تحتاج تجديدًا", w:{ renew:3, act:1 }, min:3, ex:"الأنشطة التي تحتاج تجديدًا" },
  { id:"permits_late", t:"التصاريح المتأخرة", w:{ permit:3, late:2, need:1 }, min:4, ex:"التصاريح المتأخرة" },
  { id:"conflicts", t:"تعارض الأنشطة", w:{ conflict:4, act:1 }, min:4, ex:"وين التعارضات؟" },
  { id:"kh_rank", t:"ترتيب الخطباء بعدد الخطب", w:{ khatib:3, rank:2 }, min:4, ex:"ترتيب الخطباء بعدد الخطب" },
  { id:"dist", t:"توزيع الأنشطة على الجاليات", w:{ dist:2, comm:2, act:1 }, min:4, ex:"توزيع الأنشطة على الجاليات" },
  { id:"compare", t:"مقارنة شهرين", w:{ compare:3, month:2 }, min:4, ex:"قارن نوفمبر بأكتوبر" },
  { id:"month", t:"التقرير الشهري", w:{ report:3, month:2 }, min:3, ex:"تقرير شهري" },
  { id:"head_wait", t:"المعاملات التي تحتاج رئيس القسم", w:{ head:3, tx:2 }, min:3, ex:"المعاملات التي تحتاج رئيس القسم" },
  { id:"reward_gaps", t:"نواقص كشف المكافآت", w:{ reward:3, missing:2, khatib:1 }, min:4, ex:"نواقص كشف المكافآت" },
  { id:"missing", t:"البيانات الناقصة", w:{ missing:3, data:2, act:1 }, min:3, ex:"البيانات الناقصة" },
  /* مراسلات وثيقة (دوال B12 للقراءة، خلف فحص توفر) */
  { id:"wq_today", t:"ما وصل من وثيقة اليوم", w:{ wq:3, today:2, arrived:1 }, min:5, ex:"شنو وصل من وثيقة اليوم؟" },
  { id:"wq_unanswered", t:"طلباتنا بلا رد", w:{ noreply:4, wq:2, reply:1 }, min:4, ex:"الكتب اللي ما انرد عليها" },
  { id:"wq_overdue", t:"المراسلات المتأخرة", w:{ wq:3, late:2 }, min:5, ex:"الكتب المتأخرة" },
  { id:"wq_needs", t:"ردود تطلب استكمالًا", w:{ complete:3, reply:1, wq:1 }, min:3, ex:"الردود اللي تطلب استكمال" },
  { id:"wq_expiring", t:"موافقات تنتهي قريبًا", w:{ approval:3, renew:2 }, min:5, ex:"الموافقات اللي تنتهي قريب" },
  { id:"wq_cond", t:"شروط الموافقة", w:{ cond:3, approval:1 }, min:3, ex:"شنو شروط هذه الموافقة؟" },
];
const IA_ROUTES = { data:"بيانات إنجاز", kb:"قاعدة المعرفة", copilot:"Microsoft Copilot (انتقال)", draft:"مسودة إجراء", help:"مساعد إنجاز" };
/* التوجيه: يعيد { route, intent, score, kind } */
function iaRoute(text, o){ o = o || {}; const c = iaConcepts(text), n = iaNorm(text);
  if (!n) return { route:"help", intent:"", score:0 };
  const sc = I => Object.entries(I.w).reduce((s, [k, w]) => s + (c[k] ? w : 0), 0);
  let best = null; for (const I of IA_INTENTS) { const s = sc(I); if (s >= I.min && (!best || s > best.score)) best = { route:"data", intent:I.id, score:s }; }
  /* شهران مذكوران ⇒ مقارنة حتى بلا كلمة «قارن» */
  if (o.today && iaMonths(text, o.today).length >= 2 && (c.compare || c.report || c.month || best?.intent === "month")) best = { route:"data", intent:"compare", score:9 };
  /* صياغة رسمية أو ترجمة ⇒ Copilot؛ «لخّص» وحدها ⇒ Copilot إلا إن كانت عن بيانات إنجاز (تقرير داخلي) */
  if (c.compose && !c.draft) return { route:"copilot", intent:"compose", score:5 };
  if (c.summarize && !best) return { route:"copilot", intent:"summarize", score:4 };
  /* مسودات الإجراءات الداخلية */
  if (c.remind) return { route:"draft", intent:"reminder", score:5 };
  if (c.draft && c.task) return { route:"draft", intent:c.assign ? "assign" : "task", score:5 };
  if (c.assign && (c.task || c.tx)) return { route:"draft", intent:"assign", score:5 };
  if (c.draft && c.report) return { route:"draft", intent:"report", score:5 };
  if (c.msg && (c.draft || c.compose || /^(اكتب|جهز|سوي)/.test(n))) return { route:"draft", intent:"message", score:4 };
  if (best) return best;
  if (c.howto) return { route:"kb", intent:"kb", score:3 };
  return { route:"kb", intent:"fallback", score:0 };
}
/* الأشهر المذكورة: أسماء الأشهر الميلادية، هذا الشهر، الماضي، القادم، أو 2026-11 و11/2026. تعيد [{y,m}] بالترتيب */
const IA_MONTHS = ["يناير","فبراير","مارس","ابريل","مايو","يونيو","يوليو","اغسطس","سبتمبر","اكتوبر","نوفمبر","ديسمبر"];
const IA_MON_AR = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
function iaMonths(text, today){ const t = " " + iaNorm(text) + " ", d = String(today || "").slice(0, 10).split("-"), y0 = +d[0], m0 = +d[1] - 1, out = [], seen = new Set();
  const push = (y, m) => { while (m < 0) { m += 12; y--; } while (m > 11) { m -= 12; y++; } const k = y + "-" + m; if (!seen.has(k)) { seen.add(k); out.push({ y, m, at:out.length }); } };
  const found = [];
  for (const m of t.matchAll(/(20\d\d)[-/](\d{1,2})(?!\d)/g)) found.push([m.index, +m[1], +m[2] - 1]);
  for (const m of t.matchAll(/(^|[^\d-])(\d{1,2})[-/](20\d\d)/g)) found.push([m.index + m[1].length, +m[3], +m[2] - 1]);
  IA_MONTHS.forEach((name, i) => { let p = -1; while ((p = t.indexOf(name, p + 1)) >= 0) { const ym = t.slice(p).match(new RegExp("^" + name + "\\s+(20\\d\\d)"));
    found.push([p, ym ? +ym[1] : (i <= m0 ? y0 : y0 - 1), i]); } });
  const rel = [[/(هذا الشهر|الشهر الحالي|الشهر هذا|هالشهر)/, 0], [/(الشهر الماضي|الشهر السابق|الشهر اللي فات|الشهر الفايت|الشهر المنصرم)/, -1], [/(الشهر القادم|الشهر الجاي|الشهر المقبل)/, 1]];
  for (const [re, k] of rel) { const m = t.match(re); if (m) found.push([m.index, y0, m0 + k]); }
  found.sort((a, b) => a[0] - b[0]).forEach(([, y, m]) => push(y, m));
  return out.map(({ y, m }) => ({ y, m })); }
const iaYm = o => o.y + "-" + String(o.m + 1).padStart(2, "0");
const iaMonLabel = o => IA_MON_AR[o.m] + " " + o.y;
function iaMonRange(o){ const a = iaYm(o) + "-01", last = new Date(Date.UTC(o.y, o.m + 1, 0)).getUTCDate(); return [a, iaYm(o) + "-" + String(last).padStart(2, "0")]; }

/* ---- مرشح الحساسية: يُطبّق على كل نص يخرج إلى Copilot أو يُحفظ في السجل المحلي أو يُنقل من Copilot ---- */
const IA_PII = [
  ["رقم مدني", /(^|\D)[1-3]\d{11}(?!\d)/g, "[رقم مدني محجوب]"],
  ["آيبان", /\b[A-Z]{2}\d{2}(?:[ -]?[A-Z0-9]{2,4}){3,8}\b/gi, "[آيبان محجوب]"],
  ["بطاقة", /(^|\D)(?:\d{4}[ -]){3}\d{4}(?!\d)/g, "[رقم بطاقة محجوب]"],
  ["بريد", /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[بريد محجوب]"],
  ["هاتف", /(?:\+|00)\s?\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,4}(?:[\s-]?\d{2,4})?|(^|[^\d-])(?:[124569]\d{7}|[124569]\d{3}\s\d{4})(?![\d-])/g, "[هاتف محجوب]"],
  ["مبلغ", /(?:KWD|KD|د\.?\s?ك\.?|دينار|دنانير|فلس|فلوس)\s*\d[\d.,٫٬]*|\d[\d.,٫٬]*\s*(?:KWD|KD|د\.?\s?ك\.?|دينار|دنانير|دينارا|دينارًا|فلس)|(^|\D)\d{1,6}\.\d{3}(?!\d)/gi, "[مبلغ محجوب]"],
];
/* الألقاب قبل الأسماء: «الشيخ فلان الفلاني» ⇒ «الشيخ [اسم]» */
const IA_TITLE = /(الشيخ|الشيخه|شيخ|الاستاذ|الأستاذ|استاذ|أستاذ|الاستاذه|الأستاذة|الدكتور|الدكتوره|الدكتورة|د\.|المنسق|المنسقة|المنسقه|السيد|السيدة|السيده|الأخ|الاخ|الأخت|الاخت|مولانا|الخطيب|المحاضر|الموظف|الموظفة)\s+((?:[ء-ي]{2,}\s*){1,3})/g;
const IA_NAME_STOP = new Set(["في","من","على","الى","إلى","عن","مع","يوم","مسجد","جامع","الجالية","الجاليه","و","او","أو","لم","لا","قد","تم","هل","بعد","قبل"]);
function iaRedact(text, o){ o = o || {}; let s = String(text == null ? "" : text); const hits = new Set();
  for (const [lab, re, rep] of IA_PII) { if (lab === "مبلغ" && o.fin) continue; s = s.replace(re, (m, p) => { hits.add(lab); return (typeof p === "string" ? p : "") + rep; }); }
  /* أسماء معروفة من بيانات إنجاز (خطباء، محاضرون، منسقون، موظفون): الأطول أولًا */
  const names = (o.names || []).map(x => String(x || "").trim()).filter(x => x.length >= 5 && /\s/.test(x)).sort((a, b) => b.length - a.length);
  for (const nm of names) { const esc_ = nm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    const re = new RegExp(esc_, "g"); if (re.test(s)) { hits.add("اسم شخص"); s = s.replace(re, "[اسم]"); } }
  s = s.replace(IA_TITLE, (m, t, nm) => { const w = nm.trim().split(/\s+/); let k = 0; while (k < w.length && !IA_NAME_STOP.has(w[k])) k++;
    if (!k || w[0] === "[اسم]") return m; hits.add("اسم شخص"); return t + " [اسم]" + (k < w.length ? " " + w.slice(k).join(" ") : "") + (/\s$/.test(nm) ? " " : ""); });
  return { text:s, hits:[...hits] }; }

/* ---- الحسابات النقية على بيانات مبسطة ---- */
const IA_LIVE = ["جارٍ", "ينتهي قريباً", "قادم"];
const iaDays = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
function iaRenew(E, today, warn){ warn = warn > 0 ? warn : 30; return (E || []).filter(e => e.live && e.end && e.end >= today && iaDays(today, e.end) <= warn && !["ملغى","مؤجل","مكتمل"].includes(e.status))
  .map(e => ({ ...e, left:iaDays(today, e.end) })).sort((a, b) => a.left - b.left); }
function iaConflicts(E){ const seen = new Set(), out = [];
  for (const e of E || []) for (const c of e.cf || []) { const o = c.o || {}, k = [e.id, o.id].sort().join("|"); if (seen.has(k)) continue; seen.add(k); out.push({ a:e, b:o, k:c.k }); }
  return out; }
function iaDist(E){ const M = new Map(); for (const e of E || []) { if (!IA_LIVE.includes(e.st)) continue; const k = e.comm || "بلا جالية";
  const r = M.get(k) || { comm:k, n:0, types:{} }; r.n++; r.types[e.type || "—"] = (r.types[e.type || "—"] || 0) + 1; M.set(k, r); }
  const L = [...M.values()].sort((a, b) => b.n - a.n || a.comm.localeCompare(b.comm, "ar")), tot = L.reduce((s, r) => s + r.n, 0);
  return L.map(r => ({ ...r, pct:tot ? Math.round(r.n * 1000 / tot) / 10 : 0, top:Object.entries(r.types).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]).join("، ") })); }
/* ترتيب الخطباء: صفوف sermons {fri, kh_id, who, name} مع khatibs {pri, bak}؛ who=none لا تُحسب */
function iaKhRank(rows, kh, from, to){ const P = new Map();
  for (const r of rows || []) { if (!r || r.who === "none" || (from && r.fri < from) || (to && r.fri > to)) continue; const k = (kh && kh(r.kh_id)) || {};
    const name = r.who === "pri" ? k.pri : r.who === "bak" ? k.bak : r.name; const key = String(name || "").replace(/\s+/g, " ").trim(); if (!key) continue;
    const it = P.get(key) || { name:key, n:0, mos:new Set(), last:"" }; it.n++; if (k.mosque) it.mos.add(k.mosque); if (r.fri > it.last) it.last = r.fri; P.set(key, it); }
  return [...P.values()].map(x => ({ name:x.name, n:x.n, mos:x.mos.size, last:x.last })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ar")); }
const iaIn = (d, a, b) => !!d && String(d).slice(0, 10) >= a && String(d).slice(0, 10) <= b;
/* مؤشرات شهر واحد من البيانات المحمّلة: كل مؤشر { k, label, n, src } */
function iaMonthStats(D, o){ const [a, b] = iaMonRange(o), E = D.E || [];
  const R = [
    { k:"act_run", label:"أنشطة قائمة خلال الشهر", n:E.filter(e => e.start && e.end && e.start <= b && e.end >= a && !["ملغى","مؤجل"].includes(e.status)).length, src:"الأنشطة" },
    { k:"act_new", label:"أنشطة بدأت في الشهر", n:E.filter(e => iaIn(e.start, a, b) && !["ملغى"].includes(e.status)).length, src:"الأنشطة" },
    { k:"act_end", label:"أنشطة انتهت في الشهر", n:E.filter(e => iaIn(e.end, a, b)).length, src:"الأنشطة" },
    { k:"pm_new", label:"تصاريح صدرت", n:(D.permits || []).filter(p => iaIn(p.issued_at, a, b)).length, src:"التصاريح" },
    { k:"rq_new", label:"طلبات وردت", n:(D.reqs || []).filter(r => iaIn(r.created_at, a, b)).length, src:"طلبات المنسقين" },
    { k:"tk_new", label:"مهام أُسندت", n:(D.tasks || []).filter(t => iaIn(t.created_at, a, b)).length, src:"المهام" },
    { k:"tk_done", label:"مهام أُنجزت", n:(D.tasks || []).filter(t => iaIn(t.done_at, a, b)).length, src:"المهام" },
  ];
  if (Array.isArray(D.sermons)) R.push({ k:"serm", label:"خطب مسجلة", n:D.sermons.filter(r => r.who !== "none" && iaIn(r.fri, a, b)).length, src:"سجل الخطب" });
  return R; }
function iaCompare(A, B){ return A.map((x, i) => { const y = B[i] || { n:0 }, d = x.n - y.n; return { k:x.k, label:x.label, a:x.n, b:y.n, d, pct:y.n ? Math.round(d * 1000 / y.n) / 10 : null, src:x.src }; }); }
/* نواقص النشاط الجوهرية من قواعد التحقق القائمة (issues تبدأ بـ«ناقص») */
function iaMissing(E){ return (E || []).filter(e => !["ملغى","مكتمل"].includes(e.status) && (e.issues || []).some(i => /^ناقص/.test(i.t || "")))
  .map(e => ({ ...e, miss:(e.issues || []).filter(i => /^ناقص/.test(i.t || "")).map(i => i.t.replace(/^ناقص:\s*/, "")).join("، ") })); }

/* CSV آمن: يمنع حقن الصيغ في Excel (= + - @ في أول الخلية) ويضيف BOM للعربية */
function iaCSV(cols, rows){ const cell = v => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return "﻿" + [cols.map(c => cell(c[1])).join(","), ...rows.map(r => cols.map(c => cell(r[c[0]])).join(","))].join("\r\n"); }

/* بحث المعرفة: أقسام { file, title, text } ⇒ أفضل النتائج بتقاطع الجذوع (العنوان بوزن أعلى) */
const IA_KB_STOP = new Set(["ما","ماذا","هل","كيف","شلون","في","من","على","الى","عن","او","و","هي","هو","التي","الذي","شنو","وش","ابي","اريد","لو","كم","عند","مع","ثم"].map(iaNorm));
function iaKbSections(files){ const out = [];
  for (const f of files || []) { const parts = String(f.text || "").split(/\n(?=##\s)/);
    for (const p of parts) { const m = p.match(/^##\s+([^\n]+)/), body = p.replace(/^##\s+[^\n]+\n?/, "").trim(); if (body.length < 8) continue;
      out.push({ file:f.name, title:m ? m[1].trim() : (f.name || "").replace(/\.txt$/, ""), text:body.slice(0, 4000) }); } }
  return out; }
function iaKbSearch(secs, q, lim){ const Q = [...new Set(iaToks(q).filter(w => !IA_KB_STOP.has(w) && w.length > 1).map(iaStem))]; if (!Q.length) return [];
  const R = [];
  for (const s of secs || []) { const tt = new Set(iaToks(s.title).map(iaStem)), bt = new Set(iaToks(s.text).map(iaStem)); let sc = 0, hit = 0;
    for (const w of Q) { const a = tt.has(w), b = bt.has(w); if (a || b) hit++; sc += (a ? 3 : 0) + (b ? 1 : 0); }
    if (hit && hit >= Math.max(1, Math.ceil(Q.length / 2))) R.push({ ...s, score:sc + hit * 2 }); }
  return R.sort((a, b) => b.score - a.score).slice(0, lim || 4); }
/* مقتطف حول أول كلمة مطابقة */
function iaSnippet(text, q, n){ n = n || 220; const T = String(text || ""), Q = iaToks(q).map(iaStem).filter(w => w.length > 2);
  const lines = T.split("\n"); let i = lines.findIndex(l => iaToks(l).map(iaStem).some(w => Q.includes(w))); if (i < 0) i = 0;
  const s = lines.slice(i, i + 4).join(" ").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; }
/*IA-PURE-END*/

/* ======================= 2) أدوات الاستعلام ======================= */
const IA = { open:false, wide:false, busy:false, msgs:[], conv:null, side:"", att:null, w:0, kb:null, kbAt:0, b11:null, rec:null, voice:null, cp:{ url:"", proj:false, at:0 } };
const IA_KEEP_DAYS = 30, IA_MAX_CONV = 15, IA_MAX_MSG = 40;
const iaUid = () => S.me?.id || "x";
const iaToday = () => typeof TODAY === "string" ? TODAY : new Date().toISOString().slice(0, 10);
const iaCanAmt = () => typeof canAmount === "function" ? !!canAmount() : !!S.admin;
const iaWarn = k => { try { return typeof slaWarn === "function" ? slaWarn(k) : 0; } catch (_) { return 0; } };
/* أسماء الأشخاص المعروفة للمرشح (لا تُحفظ ولا تُرسل؛ تُستعمل للحجب فقط) */
function iaNames(){ const N = new Set(); const add = v => String(v || "").split(/[\/،؛]/).forEach(x => { x = x.trim(); if (x) N.add(x); });
  try { (S.E || []).forEach(e => add(e.lect)); } catch (_) { /* مصدر اختياري غير محمّل */ }
  try { if (S.khatibs?.forEach) S.khatibs.forEach(k => { add(k.pri); add(k.bak); }); } catch (_) { /* مصدر اختياري غير محمّل */ }
  try { (S.profiles || []).forEach(p => add(p.name)); } catch (_) { /* مصدر اختياري غير محمّل */ }
  try { (S.coords || []).forEach(c => add(c.name)); } catch (_) { /* مصدر اختياري غير محمّل */ }
  try { (S.permits || []).forEach(p => add(p.data?.sheikh)); } catch (_) { /* مصدر اختياري غير محمّل */ }
  return [...N]; }
const iaRed = (s, fin) => iaRedact(s, { names:iaNames(), fin:!!fin });
/* فحص توفر دوال B11 (assistant_*) مرة واحدة في الجلسة؛ قبل تطبيق الدفعة تعمل الأدوات من القراءات القائمة */
async function iaB11(){ if (IA.b11 !== null) return IA.b11;
  try { const { data, error } = await sb.rpc("assistant_caps"); IA.b11 = !error && data && typeof data === "object" ? data : false; } catch (e) { IA.b11 = false; }
  return IA.b11; }
/* استدعاء أداة خادم B11 (قراءة فقط، الخادم يسجّلها في سجل التدقيق المختصر)؛ null = غير متاحة ⇒ المسار المحلي */
async function iaRpc(fn, args){ const caps = await iaB11(); if (!caps || !caps.tools || !caps.tools.includes(fn)) return null;
  try { const { data, error } = await sb.rpc("assistant_" + fn, args || {}); if (error) { logErr("ia:" + fn, error); return null; } return data; } catch (e) { logErr("ia:" + fn, e); return null; } }
/* صياغة الإجابة: { route, title, lines[], table:{cols,rows}, src:[{l, go|tok}], empty } */
const iaA = (title, o) => ({ route:"data", title, lines:[], src:[], ...o });
const iaSrc = (l, go, tok) => ({ l, go:go || "", tok:tok || "" });
const iaActRow = e => ({ _tok:"act:" + e.id, n:e.n, type:e.type || "—", comm:e.comm || "—", mos:e.mosName || "—", time:e.time || "—", end:e.end ? fmt(e.end) : "—", st:typeof arStatus === "function" ? arStatus(e.st) : e.st });

const IA_TOOLS = {
  async today(){ const L = typeof priorities === "function" ? (priorities() || []) : [], me = S.me?.id, t0 = iaToday();
    const mine = (S.tasks || []).filter(t => t.assignee === me && (typeof TK_OPEN === "undefined" ? !["منجزة","ملغاة"].includes(t.status) : TK_OPEN.includes(t.status)));
    const rows = L.slice(0, 12).map(p => ({ _go:p.act?.go || "", _tok:p.act?.tok || p.act?.link || "", t:p.t, s:p.s || "", act:p.act?.l || "" }));
    const late = mine.filter(t => t.due && t.due < t0).length, due = mine.filter(t => t.due === t0).length;
    return iaA("المطلوب منك اليوم", { lines:[`${arCount(mine.length, "مهمة")} مفتوحة لك، منها ${arCount(late, "مهمة", { adj:"متأخر" })} و${arCount(due, "مهمة")} موعدها اليوم.`],
      table:rows.length ? { cols:[["t","البند"],["s","التفاصيل"],["act","الإجراء"]], rows } : null,
      empty:rows.length ? "" : "لا بنود في أولويات اليوم لحسابك.", src:[iaSrc("أولويات اليوم", "home"), iaSrc("المهام (tasks)", "tasks")] }); },
  async renew(){ const w = Math.max(iaWarn("act.renew"), 30), L = iaRenew(S.E || [], iaToday(), w);
    return iaA("الأنشطة التي تحتاج تجديدًا", { lines:[`${arCount(L.length, "نشاط")} ينتهي خلال ${arCount(w, "يوم")} القادمة.`],
      table:L.length ? { cols:[["n","رقم"],["type","النوع"],["comm","الجالية"],["mos","المسجد"],["end","ينتهي"],["left","باقٍ (يوم)"]], rows:L.map(e => ({ ...iaActRow(e), left:e.left })) } : null,
      empty:L.length ? "" : "لا أنشطة تنتهي خلال المهلة.", src:[iaSrc("الأنشطة (acts): تاريخ النهاية", "acts"), iaSrc("قاعدة المهلة act.renew", "sla")] }); },
  async permits_late(){ const t0 = iaToday(), byId = S.byId || new Map();
    const exp = (S.permits || []).filter(p => !p.revoked && p.until && p.until < t0).map(p => ({ p, e:byId.get(p.act_id) })).filter(x => x.e && IA_LIVE.includes(x.e.st));
    const need = typeof permitNeeds === "function" ? (() => { try { return permitNeeds(); } catch (e) { logErr("ia:permitNeeds", e); return []; } })() : [];
    const rows = [...exp.map(x => ({ _tok:"act:" + x.e.id, kind:"منتهٍ والنشاط مستمر", no:x.p.no || "—", n:x.e.n, comm:x.e.comm || "—", d:fmt(x.p.until) })),
      ...need.map(x => ({ _tok:"act:" + x.e.id, kind:"موافقة سارية بلا تصريح", no:"—", n:x.e.n, comm:x.e.comm || "—", d:x.ap?.date ? fmt(x.ap.date) : "—" }))];
    return iaA("التصاريح المتأخرة", { lines:[`${arCount(exp.length, "تصريح")} انتهى ونشاطه مستمر، و${arCount(need.length, "نشاط")} بموافقة سارية لم يصدر له تصريح.`],
      table:rows.length ? { cols:[["kind","الحالة"],["no","التصريح"],["n","النشاط"],["comm","الجالية"],["d","التاريخ"]], rows } : null,
      empty:rows.length ? "" : "لا تصاريح متأخرة.", src:[iaSrc("تصاريح الدروس (permits)", "permits"), iaSrc("الأنشطة (acts)", "acts")] }); },
  async conflicts(){ const L = iaConflicts(S.E || []);
    return iaA("تعارض الأنشطة", { lines:[`${arCount(L.length, "تعارض")} بين الأنشطة القائمة (نفس المسجد والوقت والفئة، أو المحاضر نفسه).`],
      table:L.length ? { cols:[["a","النشاط"],["b","يتعارض مع"],["k","السبب"],["mos","المسجد"],["time","الوقت"]], rows:L.map(x => ({ _tok:"act:" + x.a.id, a:"#" + x.a.n, b:"#" + (x.b.n ?? "—"), k:x.k === "lect" ? "المحاضر نفسه" : "المسجد نفسه", mos:x.a.mosName || "—", time:x.a.time || "—" })) } : null,
      empty:L.length ? "" : "لا تعارضات بين الأنشطة.", src:[iaSrc("الأنشطة (acts): الأيام والوقت والمسجد", "acts"), iaSrc("قاعدة التعارض")] }); },
  async kh_rank(q){ const M = iaMonths(q, iaToday()), r = M[0] ? iaMonRange(M[0]) : [null, null];
    if (!(typeof SR === "object" && SR.loaded) && typeof srLoad === "function") { try { await srLoad(); } catch (e) { logErr("ia:srLoad", e); } }
    const rows = typeof SR === "object" && SR.rows ? [...SR.rows.values()] : [];
    if (!rows.length) return iaA("ترتيب الخطباء", { empty:"لا سجلات خطب متاحة لحسابك (sermons).", src:[iaSrc("مكافآت الخطباء", "rewards")] });
    const L = iaKhRank(rows, id => S.khatibs?.get?.(id), r[0], r[1]);
    return iaA("ترتيب الخطباء بعدد الخطب" + (M[0] ? " · " + iaMonLabel(M[0]) : ""), { lines:[`${arCount(L.length, "خطيب")}، مجموع ${arCount(L.reduce((s, x) => s + x.n, 0), "خطبة")}.`],
      table:{ cols:[["i","#"],["name","الخطيب"],["n","عدد الخطب"],["mos","المساجد"],["last","آخر جمعة"]], rows:L.map((x, i) => ({ ...x, i:i + 1, last:x.last ? fmt(x.last) : "—" })) },
      src:[iaSrc("سجل الخطب (sermons)", "rewards"), iaSrc("خطباء الجاليات (khatibs)", "khatibs")] }); },
  async dist(){ const L = iaDist(S.E || []);
    return iaA("توزيع الأنشطة على الجاليات", { lines:[`${arCount(L.reduce((s, r) => s + r.n, 0), "نشاط")} قائم أو قادم على ${arCount(L.length, "جالية")}.`],
      table:L.length ? { cols:[["comm","الجالية"],["n","الأنشطة"],["pct","النسبة %"],["top","أكثر الأنواع"]], rows:L.map(r => ({ ...r, _go:"comms" })) } : null,
      empty:L.length ? "" : "لا أنشطة قائمة.", src:[iaSrc("الأنشطة (acts): الجالية والحالة", "acts"), iaSrc("الجاليات", "comms")] }); },
  async month(q){ const M = iaMonths(q, iaToday()), o = M[0] || { y:+iaToday().slice(0, 4), m:+iaToday().slice(5, 7) - 1 };
    const D = await iaMonthData(), R = iaMonthStats(D, o);
    return iaA("التقرير الشهري · " + iaMonLabel(o), { table:{ cols:[["label","المؤشر"],["n","العدد"],["src","المصدر"]], rows:R },
      lines:D.sermons ? [] : ["سجل الخطب غير محمّل لحسابك، فلم يُحسب عدد الخطب."], src:[iaSrc("التقرير الشهري", "report"), iaSrc("الأنشطة والتصاريح والطلبات والمهام")] }); },
  async compare(q){ const t0 = iaToday(), cur = { y:+t0.slice(0, 4), m:+t0.slice(5, 7) - 1 }; let M = iaMonths(q, t0);
    if (M.length < 2) { const a = M[0] || cur; M = [a, { y:a.m ? a.y : a.y - 1, m:a.m ? a.m - 1 : 11 }]; }
    const D = await iaMonthData(), C = iaCompare(iaMonthStats(D, M[0]), iaMonthStats(D, M[1]));
    return iaA(`مقارنة ${iaMonLabel(M[0])} بـ${iaMonLabel(M[1])}`, { table:{ cols:[["label","المؤشر"],["a",iaMonLabel(M[0])],["b",iaMonLabel(M[1])],["d","الفرق"],["pct","التغير %"]],
      rows:C.map(x => ({ ...x, d:(x.d > 0 ? "+" : "") + x.d, pct:x.pct == null ? "—" : (x.pct > 0 ? "+" : "") + x.pct })) }, src:[iaSrc("التقرير الشهري", "report")] }); },
  async head_wait(){ const T = (S.tasks || []).filter(t => t.waiting === "mgr" && (typeof TK_OPEN === "undefined" || TK_OPEN.includes(t.status)));
    const Q = (S.reqs || []).filter(r => /بانتظار/.test(r.status || ""));
    let tx = null; try { const { data, error } = typeof rpcList === "function" ? await rpcList("tx_list", { p_filter:{ open:true } }, "ref") : { data:null, error:true }; if (!error && Array.isArray(data)) tx = data.filter(x => x.open && /رئيس|اعتماد|بانتظار/.test((x.next_step || "") + (x.status || ""))); } catch (e) { logErr("ia:tx_list", e); }
    const rows = [...T.map(t => ({ _tok:"task:" + t.id, k:"مهمة", t:t.title || "—", at:t.due ? fmt(t.due) : "—" })), ...Q.map(r => ({ _tok:"req:" + r.id, k:"طلب منسق", t:r.data?.subj || r.title || "—", at:fmt(String(r.created_at || "").slice(0, 10)) })),
      ...(tx || []).map(x => ({ _tok:"tx:" + x.ref, k:x.kind || "معاملة", t:x.subj || "—", at:x.due ? fmt(x.due) : "—" }))];
    return iaA("المعاملات التي تحتاج رئيس القسم", { lines:[`${arCount(rows.length, "معاملة")} بانتظار رئيس القسم.`], table:rows.length ? { cols:[["k","النوع"],["t","الموضوع"],["at","الموعد/التاريخ"]], rows } : null,
      empty:rows.length ? "" : "لا معاملات بانتظار رئيس القسم.", src:[iaSrc("المهام (waiting = mgr)", "tasks"), iaSrc("طلبات المنسقين", "inbox"), ...(tx ? [iaSrc("مركز المعاملات", "txc")] : [])] }); },
  async reward_gaps(q){ if (!(typeof SR === "object" && SR.loaded) && typeof srLoad === "function") { try { await srLoad(); } catch (e) { logErr("ia:srLoad", e); } }
    if (typeof srSheet !== "function" || typeof SR !== "object") return iaA("نواقص كشف المكافآت", { empty:"شاشة المكافآت غير متاحة لحسابك.", src:[iaSrc("مكافآت الخطباء", "rewards")] });
    const M = iaMonths(q, iaToday())[0]; if (M) { SR.y = M.y; SR.m = M.m; } const [y, m] = srMonth(), sheet = srSheet();
    let bank = null; try { const r = await sbAll("khatib_bank", { select:"cid,name,bank,issue,iban_ok", key:"cid" }); if (!r.error) bank = new Map((r.data || []).map(b => [String(b.cid), b])); } catch (e) { logErr("ia:khatib_bank", e); }
    const rows = [];
    for (const p of sheet) { const b = p.pid && bank ? bank.get(String(p.pid)) : null;
      const why = !p.pid ? "لا رقم مدني مسجل للخطيب" : bank && !b ? "لا بيانات بنكية" : b && b.issue ? "ملاحظة على البيانات البنكية" : b && b.iban_ok === false ? "الآيبان غير صالح" : "";
      if (why) rows.push({ _go:"rewards", name:p.name || "—", n:p.n, why, ...(iaCanAmt() ? { amt:kd(p.sum) } : {}) }); }
    let miss = []; try { miss = typeof srMissing === "function" ? srMissing(sheet) || [] : []; } catch (e) { logErr("ia:srMissing", e); }
    const cols = [["name","الخطيب"],["n","الخطب"],["why","النقص"], ...(iaCanAmt() ? [["amt","المبلغ"]] : [])];
    return iaA(`نواقص كشف المكافآت · ${IA_MON_AR[m]} ${y}`, { lines:[`${arCount(rows.length, "خطيب")} في الكشف بنقص يمنع الصرف` + (Array.isArray(miss) && miss.length ? `، و${arCount(miss.length, "جمعة")} بلا تسجيل خطبة.` : ".") + (bank ? "" : " (تعذّرت قراءة البيانات البنكية بصلاحيتك).")],
      table:rows.length ? { cols, rows } : null, empty:rows.length ? "" : "لا نواقص في كشف الشهر.", src:[iaSrc("مكافآت الخطباء (sermons)", "rewards"), iaSrc("سجل البنوك (khatib_bank) بلا آيبان")] }); },
  async missing(){ const L = iaMissing(S.E || []);
    return iaA("البيانات الناقصة", { lines:[`${arCount(L.length, "نشاط")} ينقصه حقل جوهري.`], table:L.length ? { cols:[["n","رقم"],["type","النوع"],["comm","الجالية"],["miss","الناقص"]], rows:L.map(e => ({ ...iaActRow(e), miss:e.miss })) } : null,
      empty:L.length ? "" : "لا بيانات ناقصة في الأنشطة.", src:[iaSrc("إكمال البيانات", "fix"), iaSrc("الأنشطة (acts): قواعد التحقق", "acts")] }); },
};
/* بيانات التقرير الشهري: ما حمّلته الصفحة + سجل الخطب إن أمكن (قراءة RLS) */
async function iaMonthData(){ if (!(typeof SR === "object" && SR.loaded) && typeof srLoad === "function") { try { await srLoad(); } catch (e) { logErr("ia:srLoad", e); } }
  return { E:S.E || [], permits:S.permits || [], reqs:S.reqs || [], tasks:S.tasks || [], sermons:typeof SR === "object" && SR.loaded ? [...SR.rows.values()] : null }; }
/* أدوات B11 تحل محل المحلية عند توفرها (نفس الشكل)؛ المبالغ لا تأتي إلا لمن reward_can_amount (يفرضه الخادم) */
/* ---- مراسلات وثيقة: دوال الدفعة B12 (قراءة فقط، معزولة بقسم المستخدم)؛ لا تُرسل نتائجها إلى Copilot أبدًا ---- */
async function iaWqx(){ if (IA.wqx !== undefined && IA.wqx !== null) return IA.wqx;
  try { const { data, error } = await sb.rpc("wqx_available"); IA.wqx = !error && data && data.v ? data : false; } catch (e) { logErr("ia:wqx", e); IA.wqx = false; }
  return IA.wqx; }
const IA_WQ_NOTE = "النتيجة غير المؤكدة استنتاج آلي من نص الرد، وليست قرارًا رسميًا.";
const iaWqRow = r => ({ _tok:r.id ? "wq:" + r.id : "", no:r.no || "—", subj:r.subj || "—", d:r.date ? fmt(String(r.date).slice(0, 10)) : r.expires ? fmt(String(r.expires).slice(0, 10)) : "—",
  days:r.days ?? "—", out:r.outcome ? r.outcome + (r.confirmed === false ? " (غير مؤكد)" : "") : "—", dir:r.dir || "—" });
async function iaWqTool(intent, c){
  const W = await iaWqx(), base = { noCp:true, src:[iaSrc("وثيقة (دوال القراءة B12)", "watheqa")] };
  if (!W) return iaA(IA_INTENTS.find(x => x.id === intent)?.t || "مراسلات وثيقة", { ...base, empty:"أدوات استعلام وثيقة غير مفعّلة بعد على الخادم، فلا تتوفر هذه البيانات الآن. راجع صفحة وثيقة مباشرة." });
  const call = async (fn, args) => { const { data, error } = await sb.rpc(fn, args || {}); if (error) { if (error.code === "42501") throw new Error("حسابك غير مخوّل أو لم يُحدد القسم"); throw error; } return data; };
  const tbl = (L, cols, title, lines, empty) => { const rows = (Array.isArray(L) ? L : []).map(iaWqRow), unc = (L || []).some(r => r && r.confirmed === false);
    return iaA(title, { ...base, lines:[...(lines || []), ...(unc ? [IA_WQ_NOTE] : [])], table:rows.length ? { cols, rows } : null, empty:rows.length ? "" : empty }); };
  if (intent === "wq_today") { const L = await call("wqx_q_today"); return tbl(L, [["no","الرقم"],["subj","الموضوع"],["dir","الاتجاه"],["out","النتيجة"]], "ما وصل أو تحدّث في وثيقة اليوم", [`${arCount((L || []).length, "كتاب")} اليوم.`], "لم يصل شيء اليوم."); }
  if (intent === "wq_unanswered") { const L = await call("wqx_q_unanswered", { p_days:7 }); return tbl(L, [["no","الرقم"],["subj","الموضوع"],["d","التاريخ"],["days","منذ (يوم)"]], "طلباتنا بلا رد منذ 7 أيام فأكثر", [`${arCount((L || []).length, "كتاب")} بلا رد.`], "لا طلبات بلا رد."); }
  if (intent === "wq_overdue") { const L = await call("wqx_q_overdue"); return tbl(L, [["no","الرقم"],["subj","الموضوع"],["d","التاريخ"],["days","منذ (يوم)"]], "المراسلات المتأخرة", [`${arCount((L || []).length, "كتاب")} تجاوز حد المتأخرات.`], "لا مراسلات متأخرة."); }
  if (intent === "wq_needs") { const L = await call("wqx_q_needs_completion"); return tbl(L, [["no","الرقم"],["subj","الموضوع"],["out","النتيجة"]], "ردود تطلب استكمالًا أو تعديلًا", [], "لا ردود تطلب استكمالًا."); }
  if (intent === "wq_expiring") { const L = await call("wqx_q_expiring", { p_days:14 }); return tbl(L, [["no","الرقم"],["subj","الموضوع"],["d","تنتهي"]], "موافقات تنتهي خلال 14 يومًا", [], "لا موافقات تنتهي قريبًا."); }
  if (intent === "wq_cond") { const id = c.ent && /^wq/.test(c.ent.kind || "") ? String(c.ent.id || "") : "";
    if (!id) return iaA("شروط الموافقة", { ...base, empty:"افتح كتاب الموافقة في وثيقة ثم اسأل عن شروطه." });
    const r = await call("wqx_q_conditions", { p_doc:id }) || {}, C = Array.isArray(r.conditions) ? r.conditions : [];
    return iaA(`شروط الموافقة ${r.no || ""}`.trim(), { ...base, lines:[r.outcome ? "النتيجة: " + r.outcome : "", r.expires ? "تنتهي: " + fmt(String(r.expires).slice(0, 10)) : ""].filter(Boolean),
      table:C.length ? { cols:[["text","الشرط"],["src","المصدر"],["page","الصفحة"]], rows:C.map(x => ({ _tok:"wq:" + id, text:x.text || "—", src:x.src || "—", page:x.page ?? "—" })) } : null, empty:C.length ? "" : "لا شروط مسجلة لهذه الموافقة." }); }
  if (intent === "wq_act") { const r = await call("wqx_q_act_approval", { p_act:String(c.ent.id) }) || {}, R = Array.isArray(r.replies) ? r.replies : [];
    const rows = R.map(x => ({ _tok:"wq:" + x.id, no:x.no || "—", d:x.date ? fmt(String(x.date).slice(0, 10)) : "—", out:(x.outcome || "—") + (x.confirmed === false ? " (غير مؤكد)" : "") }));
    return iaA("هل وردت موافقة على هذا النشاط؟", { ...base, lines:[r.found ? (rows.length ? `وُجد كتاب الطلب ${r.doc?.no || ""} و${arCount(rows.length, "رد")}.` : `وُجد كتاب الطلب ${r.doc?.no || ""} ولم يرد عليه رد بعد.`) : "لم يُعثر على كتاب طلب مرتبط بهذا النشاط.", r.note || "", ...(R.some(x => x.confirmed === false) ? [IA_WQ_NOTE] : [])].filter(Boolean),
      table:rows.length ? { cols:[["no","الرد"],["d","التاريخ"],["out","النتيجة"]], rows } : null }); }
  return null; }
const IA_B11_MAP = { renew:"renew", permits_late:"permits_late", conflicts:"conflicts", kh_rank:"khatib_rank", dist:"comm_dist", missing:"missing_data", head_wait:"head_wait", month:"month_stats" };
async function iaData(intent, q){
  const fn = IA_B11_MAP[intent];
  if (fn) { const args = intent === "month" || intent === "kh_rank" ? (() => { const M = iaMonths(q, iaToday())[0]; return M ? { p_month:iaYm(M) } : {}; })() : {};
    const r = await iaRpc(fn, args); if (r && Array.isArray(r.rows) && Array.isArray(r.cols)) return iaA(String(r.title || IA_INTENTS.find(x => x.id === intent)?.t || "").replace(/(20\d\d)-(\d\d)/, (m, y, mm) => IA_MON_AR[+mm - 1] + " " + y), { lines:r.lines || [], table:r.rows.length ? { cols:r.cols, rows:r.rows } : null,
      empty:r.rows.length ? "" : (r.empty || "لا نتائج."), src:(r.src || []).map(s => iaSrc(s.l, s.go)), b11:true }); }
  return IA_TOOLS[intent](q); }

/* ======================= 3) مدير السياق ======================= */
const IA_SUG = {
  home:["شنو المطلوب مني اليوم؟", "الأنشطة التي تحتاج تجديدًا", "التصاريح المتأخرة"],
  acts:["وين التعارضات؟", "البيانات الناقصة", "توزيع الأنشطة على الجاليات"],
  cal:["وين التعارضات؟", "الأنشطة التي تحتاج تجديدًا"],
  permits:["التصاريح المتأخرة", "الأنشطة التي تحتاج تجديدًا"],
  khatibs:["ترتيب الخطباء بعدد الخطب", "نواقص كشف المكافآت"],
  rewards:["نواقص كشف المكافآت", "ترتيب الخطباء بعدد الخطب هذا الشهر"],
  stats:["تقرير شهري", "قارن هذا الشهر بالشهر الماضي", "توزيع الأنشطة على الجاليات"],
  report:["تقرير شهري", "قارن هذا الشهر بالشهر الماضي"],
  tasks:["شنو المطلوب مني اليوم؟", "المعاملات التي تحتاج رئيس القسم"],
  inbox:["المعاملات التي تحتاج رئيس القسم", "كيف أبت في طلب منسق؟"],
  txc:["المعاملات التي تحتاج رئيس القسم"],
  comms:["توزيع الأنشطة على الجاليات"],
  fix:["البيانات الناقصة"],
  watheqa:["المعاملات التي تحتاج رئيس القسم", "كيف أرد على كتاب وثيقة؟"],
  _wq:["شنو وصل من وثيقة اليوم؟", "الكتب اللي ما انرد عليها", "الموافقات اللي تنتهي قريب"],
};
function iaCtx(){ let c = { view:S.view, title:(typeof TITLES === "object" && TITLES[S.view]) || S.view || "", ent:null };
  try { if (typeof axCtx === "function") c = axCtx(); } catch (e) { logErr("ia:ctx", e); }
  const line = c.ent ? (c.ent.kind === "dom" ? (c.ent.title || "سجل مفتوح") : c.ent.spec?.head?.(c.ent.rec) || "") : "";
  return { ...c, line }; }
function iaSuggest(c){ const L = [...(IA_SUG[c.view] || IA_SUG.home)];
  if (IA.wqx && c.view === "watheqa") L.unshift(...IA_SUG._wq);
  if (IA.wqx && c.ent?.kind === "act") L.unshift("هل وردت موافقة على هذا النشاط؟");
  if (c.ent) L.unshift("لخّص هذا السجل", "ما الخطوة التالية لهذا السجل؟");
  if (S.admin && !L.includes("المعاملات التي تحتاج رئيس القسم")) L.push("المعاملات التي تحتاج رئيس القسم");
  L.push("صغ خطاب شكر لمنسق الجالية");
  return [...new Set(L)].slice(0, 5); }

/* ======================= 5) المعرفة ======================= */
async function iaKbLoad(){ if (IA.kb && Date.now() - IA.kbAt < 10 * 6e4) return IA.kb;
  let files = [], man = null;
  try { if (typeof agkSources === "function" && typeof agkBuild === "function") { const src = await agkSources(); files = agkBuild(src).files || agkBuild(src); } } catch (e) { logErr("ia:kb", e); }
  try { if (typeof agkManLoad === "function") man = await agkManLoad(); } catch (e) { logErr("ia:kbman", e); }
  if (!Array.isArray(files)) files = [];
  IA.kb = { secs:iaKbSections(files.filter(f => /^0[1-8]-/.test(f.name || ""))), ver:man?.ver || null, at:man?.at || man?.date || "", n:files.length }; IA.kbAt = Date.now(); return IA.kb; }
async function iaKb(q){ const K = await iaKbLoad(), R = iaKbSearch(K.secs, q, 4);
  const ver = K.ver ? `حزمة المعرفة الإصدار ${K.ver}${K.at ? "، مراجعة " + fmt(String(K.at).slice(0, 10)) : ""}` : "حزمة المعرفة (لم تُصدر نسخة بعد)";
  if (!R.length) return null;
  return { route:"kb", title:"من قاعدة المعرفة", lines:[], kb:R.map(r => ({ file:r.file, title:r.title, snip:iaSnippet(r.text, q) })), src:[iaSrc(ver), iaSrc("مركز المعرفة", "kb")] }; }

/* ======================= 4) طبقة Copilot: انتقال وعودة ======================= */
async function iaCpCfg(){ if (Date.now() - IA.cp.at < 6e4) return IA.cp;
  try { if (typeof agtCfg === "function") await agtCfg(); } catch (e) { logErr("ia:cpcfg", e); }
  IA.cp = { url:(typeof AGT === "object" && AGT.url) || (typeof AGT_CHAT === "string" ? AGT_CHAT : "https://m365.cloud.microsoft/chat/"), proj:typeof agpIsProj === "function" ? !!agpIsProj() : false, set:!!(typeof AGT === "object" && AGT.url), at:Date.now() };
  return IA.cp; }
/* السياق المسموح: السؤال بعد المرشح + اسم الشاشة + نوع السجل فقط (بلا قيم) + آخر نتيجة داخلية كأعداد فقط */
function iaCpPack(q, c){ const r = iaRed(q, false), last = [...IA.msgs].reverse().find(m => m.role === "a" && m.ans?.route === "data" && !m.ans.noCp);
  const ctx = [`الشاشة الحالية في نظام إنجاز: ${c.title}`];
  if (c.ent) ctx.push(`السجل المفتوح: ${c.ent.kind === "dom" ? "سجل" : c.ent.spec?.label || "سجل"} (التفاصيل غير مرفقة لحمايتها)`);
  if (last?.ans?.table) ctx.push(`آخر نتيجة داخلية: «${last.ans.title}» بعدد ${arCount(last.ans.table.rows.length, "سجل")} (الأرقام فقط، بلا أسماء)`);
  const head = IA.cp.proj && typeof AGP_HEAD === "string" ? AGP_HEAD : "";
  const text = head + r.text + "\n\n— سياق من نظام إنجاز (بلا بيانات شخصية):\n" + ctx.map(x => "• " + x).join("\n") + "\n\nأجب بالعربية، واذكر مصدر كل معلومة.";
  return { text, hits:r.hits }; }

/* ======================= 6) مسودات الإجراءات ======================= */
function iaDraft(kind, q){ const t0 = iaToday(), clean = iaRed(q, false).text.replace(/^(انشئ|أنشئ|سوي|سوّي|اضف|أضف|ضيف|ذكرني|ذكّرني|اسند|أسند|جهز|جهّز|سجل|سجّل)\s+/, "").trim();
  const due = (() => { const n = iaNorm(q); if (/باجر|غدا|بكره/.test(n)) return isoOf(new Date(dOf(t0).getTime() + 864e5)); const m = n.match(/بعد (\d+) (يوم|ايام)/); return m ? isoOf(new Date(dOf(t0).getTime() + (+m[1]) * 864e5)) : ""; })();
  if (kind === "task" || kind === "reminder") return { route:"draft", title:kind === "task" ? "مسودة مهمة" : "مسودة تذكير", draft:{ kind:"task", rem:kind === "reminder", title:(kind === "reminder" ? "تذكير: " : "") + (clean || "مهمة جديدة").slice(0, 120), due, assignee:S.me?.id || "" },
    lines:[kind === "reminder" ? "يُحفظ تذكيرًا كمهمة لك بموعدها، فيظهر في أولويات اليوم ويصلك إشعار المهام." : "تُفتح بطاقة الإسناد القائمة لتراجعها ثم تحفظها بنفسك."], src:[iaSrc("المهام", "tasks")] };
  if (kind === "assign") { const load = new Map(); (S.tasks || []).forEach(t => { if (typeof TK_OPEN === "undefined" || TK_OPEN.includes(t.status)) load.set(t.assignee, (load.get(t.assignee) || 0) + 1); });
    const ppl = (S.profiles || []).filter(p => p.active && p.role !== "viewer" && (!S.me?.dept || S.me.dept === "all" || p.dept === S.me.dept)).sort((a, b) => (load.get(a.id) || 0) - (load.get(b.id) || 0));
    const p = ppl[0]; return { route:"draft", title:"إسناد مقترح", draft:{ kind:"task", title:(clean || "مهمة").slice(0, 120), due, assignee:p?.id || "" },
      lines:[p ? `المقترح: ${p.name || p.username} (أقل عبء: ${arCount(load.get(p.id) || 0, "مهمة")} مفتوحة). الإسناد لرئيس القسم وتتحقق منه صلاحيات الخادم.` : "لا موظف متاح للإسناد."], src:[iaSrc("المهام: عبء كل موظف", "tasks")] }; }
  if (kind === "report") return { route:"draft", title:"مسودة تقرير", draft:{ kind:"report" }, lines:["يفتح «منشئ التقارير» لتختار الفترة والمصدر ثم تصدّر."], src:[iaSrc("منشئ التقارير", "rbuild")] };
  if (kind === "message") return { route:"draft", title:"مسودة مراسلة داخلية", draft:{ kind:"message", text:clean }, lines:["مراسلة داخلية للنسخ فقط: لا يرسل المساعد أي مراسلة رسمية."], src:[iaSrc("المحادثات", "chat")] };
  return null; }
const IA_BLOCKED = /(اعتمد|اعتماد)\s+(المكاف|كشف)|صرف|حوّل|حول مبلغ|امنح\s+صلاحي|اعط\s*صلاحي|منح\s+صلاحي|ارسل\s+(الكتاب|كتاب|خطاب)\s+رسمي|احذف\s+(كل|جميع)/;

/* ======================= السؤال: التوجيه ثم التنفيذ ======================= */
async function iaAnswer(q){ const c = iaCtx(), n = iaNorm(q);
  if (IA_BLOCKED.test(n)) return { route:"help", title:"إجراء غير متاح للمساعد", lines:["المساعد لا ينفّذ إجراءات مالية ولا اعتماد مكافآت ولا منح صلاحيات ولا إرسال مراسلات رسمية. نفّذها من شاشتها المختصة بصلاحيتك."], src:[] };
  if (c.ent && /لخص|ملخص/.test(n) && /السجل|هذا|هذي|هذه/.test(n) && typeof axSummary === "function") return iaFromAx(axSummary(c));
  if (c.ent && /الخطوه|التاليه|بعدين|وش اسوي/.test(n) && typeof axNext === "function") return iaFromAx(axNext(c));
  if (IA.att && /ملف|المرفق|استخرج|حلل/.test(n)) return { route:"draft", title:"تحليل الملف داخل إنجاز", draft:{ kind:"file" }, lines:[`الملف «${IA.att.name}» يُحلل محليًا في جهازك (نص، PDF، صورة، Word، Excel) بأداة الاستخراج القائمة، ولا يُرسل لأي خدمة.`], src:[iaSrc("صندوق المرفقات")] };
  if (c.ent && c.ent.kind === "act" && /موافق/.test(n) && /(ورد|وصل|جات|جت|هل|في)/.test(n)) return await iaWqTool("wq_act", c);
  const r = iaRoute(q, { today:iaToday() });
  if (r.route === "data" && /^wq_/.test(r.intent)) return await iaWqTool(r.intent, c);
  if (r.route === "data") return await iaData(r.intent, q);
  if (r.route === "draft") return iaDraft(r.intent, q) || iaHelp();
  if (r.route === "copilot") { await iaCpCfg(); const p = iaCpPack(q, c); return { route:"copilot", title:"هذا السؤال يناسب Microsoft Copilot", cp:{ text:p.text, hits:p.hits, opened:false, reply:"" },
    lines:["الصياغة والتلخيص المتقدم يتمان في مشروع Copilot المؤسسي بحسابك. يُنسخ السؤال مع سياق مسموح فقط ويُفتح Copilot، ثم تلصق الرد هنا."], src:[iaSrc(IA.cp.proj ? "مشروع «مساعد إنجاز» في Copilot" : IA.cp.set ? "وكيل إنجاز في Copilot" : "Copilot Chat")] }; }
  const kb = await iaKb(q); if (kb) return kb;
  /* أمر تنقل وفلترة («أنشطة الأسبوع القادم للجالية الفلبينية») عبر قاموس الأوامر القائم */
  if (typeof axParse === "function" && typeof axRun === "function") { try { const p = axParse(q, { comms:typeof commNames !== "undefined" ? commNames : [], govs:typeof GOVS !== "undefined" ? GOVS : [], types:typeof TYPES !== "undefined" ? TYPES : [], titles:TITLES, today:iaToday() });
    if (p.view) return iaFromAx(axRun(q), "data"); } catch (e) { logErr("ia:axRun", e); } }
  return iaHelp(); }
function iaFromAx(o, route){ return { route:route || "data", title:o.t, lines:o.body || [], src:(o.src || []).map(s => iaSrc(s)) }; }
function iaHelp(){ return { route:"help", title:"لم أجد إجابة مؤكدة", lines:["لم أجد ذلك في بيانات إنجاز ولا في قاعدة المعرفة. جرّب صياغة أخرى أو أحد الأسئلة المقترحة، أو اطلب «صغ…» لنقله إلى Copilot."],
  sug:IA_INTENTS.slice(0, 6).map(i => i.ex), src:[] }; }

/* ======================= السجل المحلي (على الجهاز فقط، بلا بيانات حساسة) ======================= */
const iaHKey = () => "ia-h:" + iaUid();
function iaHist(){ const L = LS.get(iaHKey(), []) || [], lim = Date.now() - IA_KEEP_DAYS * 864e5; return (Array.isArray(L) ? L : []).filter(c => c && c.at > lim).slice(0, IA_MAX_CONV); }
function iaHistSave(){ if (!IA.conv) return; const qs = IA.msgs.filter(m => m.role === "u").map(m => ({ q:iaRed(m.text, false).text.slice(0, 300) })).slice(-IA_MAX_MSG); if (!qs.length) return;
  const L = iaHist().filter(c => c.id !== IA.conv); L.unshift({ id:IA.conv, at:Date.now(), title:qs[0].q.slice(0, 60), qs }); LS.set(iaHKey(), L.slice(0, IA_MAX_CONV)); }
function iaNew(){ IA.msgs = []; IA.conv = "c" + Date.now().toString(36); IA.side = ""; iaPaint(); setTimeout(() => $("#ia-q")?.focus(), 30); }
async function iaLoadConv(id){ const c = iaHist().find(x => x.id === id); if (!c) return; IA.conv = id; IA.msgs = []; IA.side = ""; iaPaint();
  for (const m of c.qs) await iaAsk(m.q, true); }

/* ======================= 7) الواجهة ======================= */
/* رمز «مساعد إنجاز» (v322): مربع أخضر ملكي بزوايا ناعمة، ونجمة ثمانية ذهبية بمركز عاجي (هوية إنجاز)، ولمعة عاجية للذكاء. ألوان ثابتة كأيقونة تطبيق، واضح من 16 إلى 96 بكسل */
const IA_LOGO = `<svg class="ia-logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect class="ia-lg-b" x="1.5" y="1.5" width="29" height="29" rx="8.5"/><path class="ia-lg-s" d="M14.6 8.5l2.61 2.61h3.68v3.68l2.61 2.61-2.61 2.61v3.68h-3.68l-2.61 2.61-2.61-2.61H8.31v-3.68L5.7 17.4l2.61-2.61v-3.68h3.68z"/><circle class="ia-lg-c" cx="14.6" cy="17.4" r="2.7"/><path class="ia-lg-k" d="M24.2 3.2c.83 3.77.83 3.77 4.6 4.6-3.77.83-3.77.83-4.6 4.6-.83-3.77-.83-3.77-4.6-4.6 3.77-.83 3.77-.83 4.6-4.6z"/></svg>`;
const IA_X = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const IA_BADGE = { data:["ia-b-data","بيانات إنجاز"], kb:["ia-b-kb","قاعدة المعرفة"], copilot:["ia-b-cp","Copilot · انتقال"], draft:["ia-b-dr","مسودة إجراء"], help:["ia-b-help","مساعد إنجاز"] };
const iaMobile = () => innerWidth <= 700;
function iaMount(){ if ($("#ia")) return;
  document.body.insertAdjacentHTML("beforeend", `<aside id="ia" class="ia" role="dialog" aria-modal="false" aria-labelledby="ia-ttl" hidden><div class="ia-grip" data-iagrip title="اسحب لتغيير العرض" aria-hidden="true"></div><div class="ia-in" id="ia-in"></div></aside>`);
  const top = $(".top"); if (top && !$("#ia-btn")) { const anchor = $("#finder") || $("#title");
    anchor?.insertAdjacentHTML("afterend", `<button type="button" class="ia-btn" id="ia-btn" aria-controls="ia" aria-expanded="false" title="مساعد إنجاز">${IA_LOGO}<span>مساعد إنجاز</span></button>`); }
  document.body.classList.add("ia-on"); }
function iaToggle(on, q){ iaMount(); IA.open = on == null ? !IA.open : !!on; const p = $("#ia"), b = $("#ia-btn"); if (!p) return;
  p.hidden = !IA.open; b?.setAttribute("aria-expanded", IA.open ? "true" : "false"); document.body.classList.toggle("ia-open", IA.open); document.body.classList.toggle("ia-wide", IA.open && IA.wide);
  if (IA.open) { if (!IA.conv) IA.conv = "c" + Date.now().toString(36); if (IA.wqx === undefined) { IA.wqx = null; iaWqx().then(w => { if (w && IA.open && !IA.msgs.length && !IA.side) iaPaint(); }, e => logErr("ia:wqx", e)); } iaPaint(); iaVV(); if (q) iaAsk(q); else if (!iaMobile()) setTimeout(() => $("#ia-q")?.focus(), 40); }
  else { iaHistSave(); b?.focus(); } }
function iaMsgHTML(m, i){
  if (m.role === "u") return `<div class="ia-m ia-u"><p>${esc(m.text)}</p></div>`;
  if (m.role === "w") return `<div class="ia-m ia-a ia-wait" role="status"><span class="ia-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>جارٍ البحث في بيانات إنجاز…</span></div>`;
  if (m.role === "e") return `<div class="ia-m ia-a ia-err" role="alert"><b>تعذّرت الإجابة</b><p>${esc(m.text)}</p><button type="button" class="btn btn-ghost" data-iaretry="${i}">إعادة المحاولة</button></div>`;
  const a = m.ans, B = IA_BADGE[a.route] || IA_BADGE.help, T = a.table, MAXR = 50;
  return `<article class="ia-m ia-a" data-iam="${i}"><header class="ia-ah"><span class="ia-badge ${B[0]}">${esc(B[1])}</span><h4>${esc(a.title)}</h4></header>
    ${(a.lines || []).map(l => `<p>${esc(l)}</p>`).join("")}
    ${a.empty ? `<p class="ia-empty">${esc(a.empty)}</p>` : ""}
    ${T ? `<div class="ia-tw"><table class="ia-t"><thead><tr>${T.cols.map(c => `<th scope="col">${esc(c[1])}</th>`).join("")}</tr></thead><tbody>${T.rows.slice(0, m.all ? 1e4 : MAXR).map((r, j) => `<tr${r._tok || r._go ? ` data-iarow="${i}:${j}" tabindex="0" title="فتح السجل"` : ""}>${T.cols.map(c => `<td>${esc(r[c[0]] == null ? "—" : r[c[0]])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${T.rows.length > MAXR && !m.all ? `<button type="button" class="btn btn-ghost ia-more" data-iaall="${i}">عرض الكل (${T.rows.length})</button>` : ""}` : ""}
    ${a.kb ? `<ul class="ia-kb">${a.kb.map(k => `<li><b>${esc(k.title)}</b><span class="ia-kbf">${esc(k.file)}</span><p>${esc(k.snip)}</p></li>`).join("")}</ul>` : ""}
    ${a.sug ? `<div class="ia-sugs">${a.sug.map(s => `<button type="button" class="ia-chip" data-iasug="${esc(s)}">${esc(s)}</button>`).join("")}</div>` : ""}
    ${a.cp ? iaCpHTML(a.cp, i) : ""}
    ${a.draft ? iaDraftHTML(a.draft, i) : ""}
    ${a.src && a.src.length ? `<footer class="ia-src"><span>المصدر:</span>${a.src.map((s, j) => s.go ? `<button type="button" class="ia-srcl" data-iasrc="${i}:${j}">${esc(s.l)}</button>` : `<span>${esc(s.l)}</span>`).join("")}${a.b11 ? `<span class="ia-srv">دالة خادم</span>` : ""}</footer>` : ""}
    ${a.route === "data" || a.route === "kb" ? `<div class="ia-acts"><button type="button" class="btn btn-ghost" data-iacopy="${i}">نسخ</button>${T ? `<details class="ia-exp"><summary class="btn btn-ghost">تصدير</summary><div><button type="button" class="btn btn-ghost" data-iacsv="${i}">ملف CSV</button><button type="button" class="btn btn-ghost" data-iaprint="${i}">طباعة</button></div></details>` : ""}</div>` : ""}
  </article>`; }
function iaCpHTML(cp, i){ const hit = cp.hits.length ? "<p class=\"ia-hint\">حُجب من السؤال: " + esc(cp.hits.join("، ")) + ".</p>" : "";
  if (!cp.opened) return `<div class="ia-cp">${hit}<button type="button" class="btn btn-primary" data-iacpgo="${i}">انسخ وافتح Copilot</button><details class="ia-adv"><summary>ما الذي سيُنسخ؟</summary><pre class="ia-pre">${esc(cp.text)}</pre></details></div>`;
  if (cp.saved) return `<div class="ia-cp ia-done"><p>حُفظ رد Copilot ملاحظةً للفريق موسومة «من Copilot — غير متحقق».</p><button type="button" class="ia-srcl" data-iago="notes">الملاحظات</button></div>`;
  return `<div class="ia-cp"><p class="ia-hint">${cp.manual ? "تعذّر النسخ التلقائي: انسخ النص من «ما الذي سيُنسخ؟» ثم الصقه في Copilot." : "نُسخ السؤال وفُتح Copilot: الصقه وأرسله، ثم انسخ الرد وعُد إلى هنا."}</p>
    <label class="ia-lbl" for="ia-rp-${i}">رد Copilot (غير متحقق)</label><textarea class="f" id="ia-rp-${i}" rows="4" placeholder="الصق رد Copilot هنا">${esc(cp.reply || "")}</textarea>
    <div class="ia-acts"><button type="button" class="btn btn-ghost" data-iapaste="${i}">لصق من الحافظة</button><button type="button" class="btn btn-primary" data-iasave="${i}">حفظ ملاحظة</button><button type="button" class="btn btn-ghost" data-iacpgo="${i}">فتح Copilot مجددًا</button></div>
    <details class="ia-adv"><summary>ما الذي نُسخ؟</summary><pre class="ia-pre">${esc(cp.text)}</pre></details></div>`; }
function iaDraftHTML(d, i){
  if (d.kind === "task") { const who = (S.profiles || []).find(p => p.id === d.assignee);
    return `<div class="ia-draft"><dl><dt>العنوان</dt><dd>${esc(d.title)}</dd><dt>المكلّف</dt><dd>${esc(who ? who.name || who.username : "—")}</dd><dt>الموعد</dt><dd>${esc(d.due ? fmt(d.due) : "بلا موعد")}</dd></dl><button type="button" class="btn btn-primary" data-iadraft="${i}">مراجعة وحفظ</button></div>`; }
  if (d.kind === "report") return `<div class="ia-draft"><button type="button" class="btn btn-primary" data-iadraft="${i}">فتح منشئ التقارير</button></div>`;
  if (d.kind === "file") return `<div class="ia-draft"><button type="button" class="btn btn-primary" data-iadraft="${i}">تحليل الملف</button></div>`;
  if (d.kind === "message") return `<div class="ia-draft"><textarea class="f" id="ia-msg-${i}" rows="4">${esc(d.text || "")}</textarea><button type="button" class="btn btn-primary" data-iadraft="${i}">نسخ المسودة</button></div>`;
  return ""; }
function iaWelcome(c){ const S_ = iaSuggest(c);
  return `<div class="ia-hello">${IA_LOGO}<h3>كيف أساعدك؟</h3><p>أجيب من بيانات إنجاز بصلاحياتك، ومن قاعدة المعرفة، وأنقل الصياغة المتقدمة إلى Copilot المؤسسي.</p>
    <div class="ia-sugs">${S_.map(s => `<button type="button" class="ia-chip" data-iasug="${esc(s)}">${esc(s)}</button>`).join("")}</div></div>`; }
function iaHistHTML(){ const L = iaHist();
  return `<div class="ia-panel"><div class="ia-ph"><b>المحادثات السابقة</b><span class="ia-hint">على هذا الجهاز فقط، ${arCount(IA_KEEP_DAYS, "يوم")} حدًا أقصى، ويُحفظ السؤال بعد حجب البيانات الحساسة.</span></div>
    ${L.length ? `<ul class="ia-hl">${L.map(c => `<li><button type="button" data-iaconv="${esc(c.id)}"><b>${esc(c.title || "محادثة")}</b><span>${esc(fmtTime(new Date(c.at).toISOString()))} · ${arCount(c.qs.length, "سؤال")}</span></button></li>`).join("")}</ul><button type="button" class="btn btn-ghost" data-iaclear>مسح السجل</button>` : `<p class="ia-empty">لا محادثات محفوظة.</p>`}</div>`; }
function iaSetHTML(){ const cp = IA.cp, K = IA.kb;
  return `<div class="ia-panel"><div class="ia-ph"><b>إعدادات متقدمة</b></div>
    <dl class="ia-dl"><dt>Copilot</dt><dd>${esc(cp.set ? (cp.proj ? "مشروع «مساعد إنجاز» مضبوط" : "وكيل إنجاز مضبوط") : "غير مضبوط: يُفتح Copilot Chat العام")}</dd>
    <dt>نوع التكامل</dt><dd>انتقال وعودة (نسخ ولصق) بلا دمج مباشر، لأن Chat API يتطلب موافقة إدارية وترخيصًا إضافيًا.</dd>
    <dt>المعرفة</dt><dd>${esc(K ? (K.ver ? `الإصدار ${K.ver}` : "بلا إصدار منشور") + ` · ${arCount(K.secs.length, "قسم")}` : "لم تُحمّل بعد")}</dd>
    <dt>أدوات الخادم</dt><dd>${esc(IA.b11 ? "دوال المساعد (B11) مفعّلة" : "القراءات القائمة (دوال B11 غير مطبقة بعد)")}</dd></dl>
    <button type="button" class="btn btn-ghost" data-iacpset>إعدادات تكامل Copilot وحزمة المعرفة</button></div>`; }
function iaPaint(){ const box = $("#ia-in"); if (!box) return; const c = iaCtx(), keep = $("#ia-q")?.value || "";
  box.innerHTML = `<header class="ia-h">${IA_LOGO}<h2 id="ia-ttl">مساعد إنجاز</h2>
      <button type="button" class="ia-ib" data-ianew title="محادثة جديدة" aria-label="محادثة جديدة"><svg><use href="#i-plus"/></svg></button>
      <button type="button" class="ia-ib${IA.side === "hist" ? " on" : ""}" data-iaside="hist" title="السجل" aria-label="سجل المحادثات"><svg><use href="#i-log"/></svg></button>
      <button type="button" class="ia-ib${IA.side === "set" ? " on" : ""}" data-iaside="set" title="إعدادات متقدمة" aria-label="إعدادات متقدمة"><svg><use href="#i-gear"/></svg></button>
      <button type="button" class="ia-ib ia-wbtn" data-iawide title="${IA.wide ? "تصغير" : "توسيع"}" aria-label="${IA.wide ? "تصغير اللوحة" : "توسيع اللوحة"}"><svg><use href="#i-chev"/></svg></button>
      <button type="button" class="ia-ib" data-iax title="إغلاق" aria-label="إغلاق المساعد">${IA_X}</button></header>
    <div class="ia-ctx"><span>${esc(c.title)}</span>${c.line ? `<span>· ${esc(c.line)}</span>` : ""}</div>
    <div class="ia-body" id="ia-body" aria-live="polite">${IA.side === "hist" ? iaHistHTML() : IA.side === "set" ? iaSetHTML() : IA.msgs.length ? IA.msgs.map(iaMsgHTML).join("") : iaWelcome(c)}</div>
    <form class="ia-form" data-iaform>${IA.att ? `<div class="ia-att"><span>${esc(IA.att.name)}</span><button type="button" class="ia-ib" data-iaattx aria-label="إزالة المرفق">${IA_X}</button></div>` : ""}
      <div class="ia-row"><label class="ia-ib" title="إرفاق ملف" aria-label="إرفاق ملف"><svg><use href="#i-paperclip"/></svg><input type="file" id="ia-file" accept=".pdf,.txt,.csv,.docx,.xlsx,.png,.jpg,.jpeg,.webp,.heic" hidden></label>
      <textarea id="ia-q" class="ia-q" rows="1" placeholder="اسأل عن بيانات إنجاز أو الإجراءات…" aria-label="سؤالك لمساعد إنجاز" enterkeyhint="send">${esc(keep)}</textarea>
      ${iaVoiceOk() ? `<button type="button" class="ia-ib${IA.voice ? " on" : ""}" data-iamic title="إملاء صوتي" aria-label="إملاء صوتي"><svg><use href="#i-mic"/></svg></button>` : ""}
      <button type="submit" class="ia-send" aria-label="إرسال"${IA.busy ? " disabled" : ""}><svg><use href="#i-send"/></svg></button></div></form>`;
  const b = $("#ia-body"); if (b && !IA.side) b.scrollTop = b.scrollHeight; iaGrow(); }
function iaGrow(){ const t = $("#ia-q"); if (!t) return; t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 140) + "px"; }
async function iaAsk(q, quiet){ q = String(q || "").trim(); if (!q || IA.busy) return; IA.side = ""; IA.busy = true;
  IA.msgs.push({ role:"u", text:q }, { role:"w" }); if (!quiet) { const t = $("#ia-q"); if (t) t.value = ""; } iaPaint();
  let a; try { a = await iaAnswer(q); IA.msgs.pop(); IA.msgs.push({ role:"a", ans:a, q }); }
  catch (e) { logErr("ia:answer", e); IA.msgs.pop(); IA.msgs.push({ role:"e", text:"حدث خطأ أثناء قراءة البيانات. تحقق من الاتصال ثم أعد المحاولة.", q }); }
  IA.busy = false; iaAudit(a); iaPaint(); iaHistSave(); }
/* تدقيق مختصر: نوع المسار والنية فقط، بلا نص السؤال (دالة B11 إن طُبّقت، وإلا عدّاد محلي) */
function iaAudit(a){ if (!a) return; const k = { route:a.route, intent:a.intent || a.title?.slice(0, 40) || "" };
  if (IA.b11 && IA.b11.audit) sb.rpc("assistant_log", { p_route:k.route, p_intent:k.intent }).then(r => { if (r.error) logErr("ia:audit", r.error); }, e => logErr("ia:audit", e));
  else { const L = LS.get("ia-log:" + iaUid(), []) || []; L.unshift({ at:Date.now(), ...k }); LS.set("ia-log:" + iaUid(), L.slice(0, 50)); } }
/* النسخ نصًا (الجدول بفواصل جدولة) */
function iaPlain(a){ const T = a.table; return [a.title, ...(a.lines || []), a.empty || "", ...(T ? [T.cols.map(c => c[1]).join("\t"), ...T.rows.map(r => T.cols.map(c => r[c[0]] ?? "").join("\t"))] : []),
  ...(a.kb || []).map(k => `${k.title} (${k.file}): ${k.snip}`), a.src?.length ? "المصدر: " + a.src.map(s => s.l).join("، ") : ""].filter(Boolean).join("\n"); }
function iaDownload(name, text, type){ const u = URL.createObjectURL(new Blob([text], { type })), el = document.createElement("a"); el.href = u; el.download = name; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
function iaPrint(i){ const el = document.querySelector(`[data-iam="${i}"]`); if (!el) return; el.classList.add("ia-printme"); document.body.classList.add("ia-printing");
  const done = () => { el.classList.remove("ia-printme"); document.body.classList.remove("ia-printing"); removeEventListener("afterprint", done); }; addEventListener("afterprint", done); print(); setTimeout(done, 1500); }
/* لوحة المفاتيح على الجوال: ارتفاع اللوحة = المساحة المرئية فعلًا */
function iaVV(){ const p = $("#ia"), v = window.visualViewport; if (!p) return;
  if (v && iaMobile()) { p.style.setProperty("--ia-vh", v.height + "px"); p.style.setProperty("--ia-vt", v.offsetTop + "px"); p.classList.toggle("ia-kb", innerHeight - v.height > 120); }
  else { p.style.removeProperty("--ia-vh"); p.style.removeProperty("--ia-vt"); p.classList.remove("ia-kb"); } }
if (window.visualViewport) { visualViewport.addEventListener("resize", iaVV); visualViewport.addEventListener("scroll", iaVV); }
addEventListener("resize", iaVV);
/* الإملاء الصوتي (Web Speech API) إن توفر فقط؛ يعالجه المتصفح، فيُنبَّه المستخدم مرة قبل أول استعمال */
const iaVoiceOk = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
function iaMic(){ if (IA.voice) { try { IA.voice.stop(); } catch (_) { /* أُوقف مسبقًا */ } IA.voice = null; iaPaint(); return; }
  if (!LS.get("ia-mic-ok", false)) { return uiConfirm("الإملاء الصوتي يعالجه المتصفح، وقد يرسل الصوت إلى خدمة الشركة المصنّعة للمتصفح. لا تُملِ أرقامًا مدنية أو بيانات شخصية. متابعة؟").then(ok => { if (ok) { LS.set("ia-mic-ok", true); iaMic(); } }); }
  const R = new (window.SpeechRecognition || window.webkitSpeechRecognition)(); R.lang = "ar-KW"; R.interimResults = true; R.continuous = false;
  R.onresult = ev => { const t = [...ev.results].map(r => r[0].transcript).join(" "); const q = $("#ia-q"); if (q) { q.value = t; iaGrow(); } };
  R.onend = () => { IA.voice = null; iaPaint(); }; R.onerror = ev => { IA.voice = null; iaPaint(); if (ev.error !== "aborted" && ev.error !== "no-speech") toast("تعذّر الإملاء الصوتي في هذا المتصفح"); };
  IA.voice = R; try { R.start(); } catch (e) { IA.voice = null; logErr("ia:mic", e); } iaPaint(); }
/* فتح Copilot: النسخ والفتح في الإيماءة نفسها (متطلب المتصفح) */
function iaCpGo(i){ const m = IA.msgs[i], cp = m?.ans?.cp; if (!cp) return;
  let p; try { p = navigator.clipboard.writeText(cp.text); } catch (_) { p = Promise.reject(); }
  window.open(IA.cp.url, "injaz-copilot", "noopener"); cp.opened = true;
  Promise.resolve(p).then(() => { cp.manual = false; iaPaint(); }, () => { cp.manual = true; iaPaint(); }); iaPaint(); }
async function iaCpSave(i){ const m = IA.msgs[i], cp = m?.ans?.cp; if (!cp) return; const raw = ($("#ia-rp-" + i)?.value || "").trim(); cp.reply = raw;
  if (!raw) return toast("الصق رد Copilot أولًا"); if (!S.canWrite) return toast("صلاحيتك عرض فقط");
  const r = iaRed(raw.slice(0, 20000), false), c = iaCtx();
  try { await T.put("notes", null, { title:("من Copilot — غير متحقق: " + iaRed(m.q || c.title, false).text).slice(0, 120), body:r.text + `\n\nالمصدر: Microsoft Copilot (لصق يدوي، غير متحقق). الشاشة: ${c.title}.` + (r.hits.length ? `\nحُجب: ${r.hits.join("، ")}.` : ""),
    prio:"متوسطة", status:"مفتوحة", date:iaToday(), comm:"", src:"من Copilot — غير متحقق" }); cp.saved = true; iaPaint(); toast("حُفظ ملاحظة للفريق"); }
  catch (e) { logErr("ia:cpsave", e); toast("تعذّر الحفظ: " + (e.message || "خطأ")); } }
function iaDraftRun(i){ const d = IA.msgs[i]?.ans?.draft; if (!d) return;
  if (d.kind === "task") { if (typeof taskForm !== "function") return; iaToggle(false); if (S.view !== "tasks") go("tasks"); return taskForm(null, { title:d.title, assignee:d.assignee, due:d.due }); }
  if (d.kind === "report") { iaToggle(false); return go(typeof TITLES === "object" && TITLES.rbuild ? "rbuild" : "report"); }
  if (d.kind === "file") { if (!IA.att || typeof intakeAdd !== "function") return toast("أداة الاستخراج غير متاحة"); const f = IA.att; IA.att = null; iaToggle(false); return intakeAdd([f]); }
  if (d.kind === "message") { const t = $("#ia-msg-" + i)?.value || ""; navigator.clipboard?.writeText(t).then(() => toast("نُسخت المسودة"), () => toast("تعذّر النسخ")); } }
function iaOpenRow(i, j){ const a = IA.msgs[i]?.ans, r = a?.table?.rows?.[j]; if (!r) return; if (iaMobile()) iaToggle(false);
  if (r._tok) { if (r._tok.startsWith("tx:")) { go("txc"); return; } return openLink("#" + r._tok); } if (r._go) go(r._go); }

document.addEventListener("click", ev => { const t = ev.target.closest("#ia-btn,[data-iax],[data-ianew],[data-iaside],[data-iawide],[data-iasug],[data-iaretry],[data-iaall],[data-iacopy],[data-iacsv],[data-iaprint],[data-iasrc],[data-iago],[data-iacpgo],[data-iapaste],[data-iasave],[data-iadraft],[data-iaconv],[data-iaclear],[data-iacpset],[data-iamic],[data-iaattx],[data-iarow]"); if (!t) return;
  const D = t.dataset, ix = k => +String(D[k]).split(":")[0];
  if (t.id === "ia-btn") return iaToggle();
  if (D.iax !== undefined) return iaToggle(false);
  if (D.ianew !== undefined) { iaHistSave(); return iaNew(); }
  if (D.iaside) { IA.side = IA.side === D.iaside ? "" : D.iaside; if (IA.side === "set") Promise.all([iaCpCfg(), iaKbLoad(), iaB11()]).then(iaPaint, e => logErr("ia:set", e)); return iaPaint(); }
  if (D.iawide !== undefined) { IA.wide = !IA.wide; document.body.classList.toggle("ia-wide", IA.wide); return iaPaint(); }
  if (D.iasug) return iaAsk(D.iasug);
  if (D.iaretry) { const q = IA.msgs[ix("iaretry")]?.q; IA.msgs.splice(ix("iaretry") - 1, 2); return iaAsk(q); }
  if (D.iaall) { IA.msgs[ix("iaall")].all = true; return iaPaint(); }
  if (D.iacopy) { const a = IA.msgs[ix("iacopy")]?.ans; return a && navigator.clipboard?.writeText(iaPlain(a)).then(() => toast("نُسخت الإجابة"), () => toast("تعذّر النسخ")); }
  if (D.iacsv) { const a = IA.msgs[ix("iacsv")]?.ans; if (a?.table) iaDownload(`مساعد-إنجاز-${iaToday()}.csv`, iaCSV(a.table.cols, a.table.rows), "text/csv;charset=utf-8"); return; }
  if (D.iaprint) return iaPrint(ix("iaprint"));
  if (D.iasrc) { const [i, j] = D.iasrc.split(":").map(Number), s = IA.msgs[i]?.ans?.src?.[j]; if (s?.go) { if (iaMobile()) iaToggle(false); go(s.go); } return; }
  if (D.iago) { if (iaMobile()) iaToggle(false); return go(D.iago); }
  if (D.iacpgo) return iaCpGo(ix("iacpgo"));
  if (D.iapaste) { const i = ix("iapaste"); return navigator.clipboard?.readText ? navigator.clipboard.readText().then(x => { const el = $("#ia-rp-" + i); if (el) el.value = x; }, () => toast("اسمح بقراءة الحافظة أو الصق يدويًا (Ctrl+V)")) : toast("الصق يدويًا (Ctrl+V)"); }
  if (D.iasave) return iaCpSave(ix("iasave"));
  if (D.iadraft) return iaDraftRun(ix("iadraft"));
  if (D.iaconv) return iaLoadConv(D.iaconv);
  if (D.iaclear !== undefined) { uiConfirm("مسح كل المحادثات المحفوظة على هذا الجهاز؟").then(ok => { if (ok) { LS.set(iaHKey(), []); iaPaint(); } }); return; }
  if (D.iacpset !== undefined) { iaToggle(false); if (typeof axToggle === "function") { IA.legacy = true; axToggle(true); setTimeout(() => { document.querySelector('[data-cpmtab="cp"]')?.click(); setTimeout(() => document.querySelector("[data-cpmst]")?.click(), 200); }, 150); } return; }
  if (D.iamic !== undefined) return iaMic();
  if (D.iaattx !== undefined) { IA.att = null; return iaPaint(); }
  if (D.iarow) { const [i, j] = D.iarow.split(":").map(Number); return iaOpenRow(i, j); }
});
document.addEventListener("submit", ev => { if (!ev.target.closest("[data-iaform]")) return; ev.preventDefault(); iaAsk($("#ia-q")?.value); });
document.addEventListener("input", ev => { if (ev.target.id === "ia-q") iaGrow(); });
document.addEventListener("keydown", ev => { const t = ev.target;
  if (t.id === "ia-q" && ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); return iaAsk(t.value); }
  if (t.dataset?.iarow && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); const [i, j] = t.dataset.iarow.split(":").map(Number); return iaOpenRow(i, j); }
  if (ev.key === "Escape" && IA.open && $("#ia")?.contains(document.activeElement) && $("#drawer")?.hidden !== false) { ev.stopPropagation(); iaToggle(false); }
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "j" && $("#app") && !$("#app").hidden) { ev.preventDefault(); iaToggle(); } }, true);
document.addEventListener("change", ev => { if (ev.target.id !== "ia-file") return; const f = ev.target.files?.[0]; if (!f) return; IA.att = f; iaPaint();
  toast("أُرفق الملف بعد فحصه. اكتب مثلًا «استخرج بيانات الملف»"); });
/* سحب حافة اللوحة لتغيير العرض (حاسوب) */
document.addEventListener("pointerdown", ev => { if (!ev.target.closest("[data-iagrip]") || iaMobile()) return; ev.preventDefault(); const p = $("#ia");
  const mv = e => { const w = Math.max(360, Math.min(innerWidth - 320, document.documentElement.dir === "rtl" || document.dir === "rtl" ? e.clientX : innerWidth - e.clientX)); IA.w = w; p.style.setProperty("--ia-w", w + "px"); document.body.style.setProperty("--ia-w", w + "px"); };
  const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); LS.set("ia-w", IA.w); }; addEventListener("pointermove", mv); addEventListener("pointerup", up); });

/* ======================= نقاط الدخول القديمة ⇒ المساعد الموحد ======================= */
/* صفحتا «Copilot» و«المساعد الذكي» والزران العائمان (ax-fab و cp-fab و cpfab) لم تعودا نقاط دخول.
   الوحدات نفسها باقية: لوحة add234 تُفتح من «إعدادات متقدمة» لإعداد تكامل Copilot وحزمة المعرفة. */
const IA_OLD_VIEWS = new Set(["copilot", "aihub"]);
const _go290 = go;
go = function(v, ...a){ if (IA_OLD_VIEWS.has(v) && S.me) { iaToggle(true); return; } return _go290.call(this, v, ...a); };
hookOn("afterRender", v => { iaMount();
  const nav = $("#nav"); if (nav) { nav.querySelectorAll('[data-nav="aihub"]').forEach(b => b.hidden = true);
    const cp = nav.querySelector('[data-nav="copilot"]'); if (cp && !cp.dataset.ia) { cp.dataset.ia = "1"; cp.classList.add("ia-nav"); cp.setAttribute("aria-label", "مساعد إنجاز"); cp.innerHTML = `${IA_LOGO}<span>مساعد إنجاز</span>`; } }
  iaCtxPaint(); }, "add290:ia");
if (typeof axToggle === "function") { const _axToggle290 = axToggle; axToggle = function(on){ if (on && !IA.legacy) return iaToggle(true); IA.legacy = false; return _axToggle290.apply(this, arguments); }; }
if (typeof palAll === "function") { hookOn("palAll", A0 => { const A = A0.filter(x => !/اسأل Copilot|المساعد الذكي|^Copilot$/.test(x.t || ""));
  A.unshift({ g:"إجراءات", t:"مساعد إنجاز", s:"اسأل عن البيانات والإجراءات (Ctrl J)", ic:"i-spark", run:() => iaToggle(true), txt:"مساعد ذكي copilot كوبايلت اسأل سؤال" }); return A; }, "add290:_palAll290"); }
/* فتح المساعد بسؤال جاهز من أي مكان: openLink("#ia:<سؤال>") */
const _openLink290 = openLink;
openLink = function(h){ const s = String(h || "").replace(/^#/, ""); if (s.startsWith("ia:")) return iaToggle(true, decodeURIComponent(s.slice(3))); return _openLink290(h); };
/* مدير السياق: فتح سجل أو إغلاقه (الدرج) يحدّث سطر السياق والأسئلة المقترحة دون إعادة رسم الصفحة */
function iaCtxPaint(){ if (!IA.open) return; const c = iaCtx(), el = $(".ia-ctx"); if (el) el.innerHTML = `<span>${esc(c.title)}</span>${c.line ? `<span>· ${esc(c.line)}</span>` : ""}`; if (!IA.msgs.length && !IA.side) iaPaint(); }
(function(){ const d = $("#drawer"); if (d && typeof MutationObserver !== "undefined") new MutationObserver(() => setTimeout(iaCtxPaint, 0)).observe(d, { attributes:true, attributeFilter:["hidden"], childList:true }); })();
(function(){ const w = +LS.get("ia-w", 0); if (w >= 360) { IA.w = w; document.body.style.setProperty("--ia-w", w + "px"); } })();
