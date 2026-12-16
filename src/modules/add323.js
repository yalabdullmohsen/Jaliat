/* ================= v323: «مساعد إنجاز» الجيل التالي: محرك فهم دلالي وذاكرة سياقية (طلب المالك 12/12/2026) =================
   السبب الجذري لضعف المساعد السابق: فهم السؤال كان مطابقةً لنحو 18 نية محفوظة بكلماتها، فأي صياغة خارجها تسقط إلى «لم أجد إجابة»،
   ومراسلات وثيقة لم تكن مقروءة إلا عبر دوال خادم غير مطبّقة، والمتابعة لا تعرف ما عُرض قبلها.
   الحل (بلا مساعد ثانٍ وبلا نموذج لغوي خارجي): تحليل السؤال إلى فتحات مستقلة
     الموضوع (كتب وثيقة، أنشطة، تصاريح، مهام، طلبات، خطباء، مساجد، جاليات، حجوزات، موظفون، منسقون)
     × العملية (عدّ، عرض، متأخر، ناقص، أخطاء، تعارض، توزيع، سبب، ترتيب، ملخص، توصية، مقارنة)
     × المرشحات (الفترة، الاتجاه وارد/صادر، الجالية، المسجد، الشخص، الحالة)
   بفصحى ولهجة كويتية وخليجية وإنجليزية، مع تحمّل الأخطاء الإملائية، والأسئلة المركّبة، والضمائر («منها»، «رتبها»، «ليش تأخرت»).
   كل رقم يُحسب من بيانات الصفحة المحمّلة بصلاحيات الموظف (RLS على الخادم)، ولا SQL حر، ولا إجراء رسمي يُنفَّذ.
   الأقسام: 1) IA2-PURE (يُختبر وحده في node: tools/eval) 2) محوّلات البيانات 3) المنفّذ 4) الربط بالمحرك القائم. */

/*IA2-PURE*/
const IA2_N = s => String(s == null ? "" : s).replace(/[ً-ٰٟـ]/g, "")
  .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
  .replace(/چ/g, "ج").replace(/گ/g, "ك").replace(/ڤ/g, "ف").toLowerCase().replace(/[^\p{L}\p{N}\s/#-]/gu, " ").replace(/\s+/g, " ").trim();
/* المفردات: كل مفهوم بقائمة صيغ (فصحى، كويتي، خليجي، إنجليزي). العبارات متعددة الكلمات تُطابق كما هي */
const IA2_V = {
  /* الموضوعات */
  d_wq:["كتاب","كتب","الكتب","كتبنا","كتابنا","الكتاب","مراسله","مراسلات","المراسلات","مراسلاتنا","وثيقه","خطاب","خطابات","الخطابات","الوارد","الصادر","وارد","صادر","الكتب الوارده","الكتب الصادره","letter","letters","book","books","correspondence","mail","watheqa","memo","memos"],
  d_acts:["نشاط","انشطه","الانشطه","نشاطات","النشاطات","درس","دروس","الدروس","محاضره","محاضرات","المحاضرات","دوره","دورات","الدورات","فعاليه","فعاليات","الفعاليات","حلقه","حلقات","ندوه","ندوات","activity","activities","event","events","lesson","lessons","lecture","lectures","course","courses","program","programs"],
  d_permits:["تصريح","تصاريح","التصاريح","التصريح","تصريحات","باركود","permit","permits","license","licenses"],
  d_tasks:["مهمه","مهام","المهام","مهامي","التزام","التزامات","الالتزامات","task","tasks","todo","todos","assignment","assignments"],
  d_reqs:["طلب","طلبات","الطلبات","طلبات المنسقين","طلب منسق","request","requests"],
  d_khatibs:["خطيب","خطباء","الخطباء","الخطيب","خطبا","preacher","preachers","khatib","khatibs","imam","imams"],
  d_sermons:["خطبه","خطب","الخطب","خطبه الجمعه","خطب الجمعه","sermon","sermons"],
  d_mosques:["مسجد","مساجد","المساجد","جامع","جوامع","mosque","mosques"],
  d_comms:["جاليه","جاليات","الجاليات","الجاليه","community","communities"],
  d_bks:["حجز","حجوزات","الحجوزات","قاعه","قاعات","القاعات","مسرح","booking","bookings","hall","halls","reservation","reservations"],
  d_staff:["موظف","موظفين","الموظفين","موظفه","موظفات","الفريق","الشباب","زملاء","staff","employee","employees","team","colleagues"],
  d_coords:["منسق","منسقين","المنسقين","منسقه","coordinator","coordinators"],
  d_rewards:["مكافاه","مكافات","المكافات","مكافاه الخطباء","مستحقات","المستحقات","كشف المكافات","reward","rewards","payroll","payment","payments"],
  /* العمليات */
  o_count:["كم","جم","چم","شكثر","كثر","عدد","العدد","اجمالي","الاجمالي","مجموع","المجموع","احسب","احصي","احصاء","حصر","count","number","total","how many","how much","sum"],
  o_list:["اعرض","اعرضها","عطني","عطنا","اعطني","وريني","ورني","فرجني","قائمه","القائمه","اسماء","اذكر","هات","جيب","list","show","display","give me","what are","which"],
  o_late:["متاخر","متاخره","متاخرين","المتاخر","المتاخره","تاخر","تاخرت","تاخير","التاخير","فات","فاتت","فايت","منتهي","منتهيه","المنتهيه","بلا رد","ما انرد","ما ردوا","لم يرد","عالق","عالقه","late","overdue","delayed","delay","expired","stuck","pending reply"],
  o_missing:["ناقص","ناقصه","نواقص","النواقص","الناقصه","فاضي","فاضيه","فارغ","فارغه","غير مكتمل","غير مكتمله","ما كمل","missing","incomplete","empty","gaps"],
  o_errors:["اخطاء","الاخطاء","خطا","غلط","اغلاط","مشاكل","مشكله","المشاكل","تناقض","تناقضات","خلل","دقق","تدقيق","افحص","فحص","راجع","سليمه","صحيحه","errors","error","issues","issue","problems","problem","check","audit","wrong","mistakes","validate"],
  o_conflict:["تعارض","تعارضات","التعارضات","التعارض","متعارض","تضارب","تداخل","conflict","conflicts","clash","clashes","overlap"],
  o_dist:["حسب","لكل","توزيع","موزعه","موزع","تفصيل","تفاصيل","by","per","breakdown","distribution","split"],
  o_why:["ليش","لماذا","ليه","سبب","اسباب","السبب","الاسباب","شسبب","وش السبب","why","reason","reasons","cause"],
  o_sort:["رتب","رتبها","رتبهم","ترتيب","الاهم","اهم","اولويه","الاولويه","اولويات","الاولويات","حسب الاهميه","الاهميه","sort","rank","prioritize","priority","most important"],
  o_summary:["ملخص","لخص","لخصلي","تقرير","خلاصه","موجز","الوضع","وضع","حاله","نظره عامه","summary","summarize","report","overview","status","brief"],
  o_reco:["وش اسوي","شسوي","شنو اسوي","اقترح","اقتراح","توصيه","توصيات","انصح","تنصح","وش تنصح","المطلوب","مطلوب","recommend","suggest","advice","what should"],
  o_compare:["قارن","مقارنه","قارنلي","مقابل","الفرق","compare","comparison","versus","vs"],
  o_top:["اكثر","الاكثر","اعلى","اكبر","اقل","الاقل","most","least","top","highest","lowest"],
  /* المرشحات */
  f_in:["وارد","الوارد","وارده","الوارده","واردين","جانا","وصلنا","وصلت لنا","incoming","inbound","received"],
  f_out:["صادر","الصادر","صادره","الصادره","ارسلناها","ارسلنا","طلعت منا","outgoing","outbound","sent"],
  f_open:["ساري","ساريه","الساري","الساريه","valid","معلق","معلقه","المعلقه","المعلق","بانتظار","مفتوح","مفتوحه","قائم","قائمه","جاري","الجاري","الجاريه","جاريه","حالي","الحاليه","نشط","نشطه","open","active","current","ongoing","running"],
  f_mine:["لي","حقي","حقتي","مهامي","عندي","mine","my"],
  /* الإشارة إلى نتيجة سابقة */
  r_ref:["منها","منهم","فيها","فيهم","هذي","هذه","هاذي","هاذا","هذا","هذول","هذولا","نفسها","نفسهم","النتائج","هالكتب","هالانشطه","هالمهام","them","these","those","it","of them","same"],
};
const IA2_VN = Object.fromEntries(Object.entries(IA2_V).map(([k, L]) => [k, [...new Set(L.map(IA2_N))]]));
const IA2_WORDS = new Set(Object.values(IA2_VN).flat().filter(w => !w.includes(" ")));
/* جذع خفيف لأدوات الربط العربية: «والكتب» «بالانشطه» «للتصاريح» «وكم» */
function ia2Strip(t){ if (IA2_WORDS.has(t)) return t; for (const p of ["وبال","وال","فال","بال","كال","ولل","لل","ال","وب","و","ف","ب","ل"]) { if (t.length - p.length >= 2 && t.startsWith(p)) { const r = t.slice(p.length); if (IA2_WORDS.has(r)) return r; if (IA2_WORDS.has("ال" + r)) return "ال" + r; } } return t; }
function ia2Lev1(a, b){ if (a === b) return true; const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, e = 0; while (i < la && j < lb) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false;
    if (la > lb) i++; else if (lb > la) j++; else { /* تبديل حرفين متجاورين يُعد خطأ واحدًا */ if (a[i + 1] === b[j] && a[i] === b[j + 1]) { i += 2; j += 2; continue; } i++; j++; } }
  return e + (la - i) + (lb - j) <= 1; }
/* تصحيح إملائي: كلمة مجهولة (4 أحرف فأكثر) تُقرَّب لأقرب كلمة معروفة بفرق حرف واحد */
function ia2Fix(t){ if (t.length < 4 || IA2_WORDS.has(t) || /\d/.test(t)) return t; const s = ia2Strip(t); if (s !== t) return s;
  const cand = [t]; for (const p of ["وال","بال","لل","ال","و","ب","ل"]) if (t.startsWith(p) && t.length - p.length >= 3) cand.push(t.slice(p.length));
  for (const c of cand) for (const w of IA2_WORDS) { if (w.length < 4 || (c.length < 5 && w.length < 5)) continue; if (ia2Lev1(c, w)) return w; }
  return t; }
function ia2Toks(q){ return IA2_N(q).split(" ").filter(Boolean).map(t => ia2Fix(ia2Strip(t))); }
function ia2Hits(q){ const toks = ia2Toks(q), txt = " " + toks.join(" ") + " ", raw = " " + IA2_N(q) + " ", rawT = IA2_N(q).split(" ").map(ia2Strip), H = {};
  for (const [k, L] of Object.entries(IA2_VN)) { const T = /^[fr]_/.test(k) ? rawT : toks; for (const w of L) { if (w.includes(" ") ? (txt.includes(" " + w + " ") || raw.includes(" " + w + " ")) : T.includes(w)) { H[k] = (H[k] || 0) + 1; } } }
  return { H, toks }; }
const IA2_DOM = ["wq","acts","permits","tasks","reqs","khatibs","sermons","mosques","comms","bks","staff","coords","rewards"];
/* الفترة الزمنية: اليوم، أمس، هالأسبوع، الأسبوع الماضي، هالشهر، الشهر الماضي، شهر باسمه، هالسنة */
const IA2_MON = ["يناير","فبراير","مارس","ابريل","مايو","يونيو","يوليو","اغسطس","سبتمبر","اكتوبر","نوفمبر","ديسمبر"], IA2_MON_EN = ["january","february","march","april","may","june","july","august","september","october","november","december"];
function ia2Period(q, today){ const n = " " + IA2_N(q) + " ", d = new Date(String(today).slice(0, 10) + "T00:00:00Z"), iso = x => x.toISOString().slice(0, 10), add = k => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + k); return x; };
  const mon = (y, m) => { const a = new Date(Date.UTC(y, m, 1)), b = new Date(Date.UTC(y, m + 1, 0)); return { from:iso(a), to:iso(b), label:"شهر " + ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"][m] + " " + y }; };
  if (/ (اليوم|today|هاليوم) /.test(n)) return { from:iso(d), to:iso(d), label:"اليوم" };
  if (/ (امس|البارحه|yesterday) /.test(n)) return { from:iso(add(-1)), to:iso(add(-1)), label:"أمس" };
  if (/ (الاسبوع الماضي|الاسبوع اللي فات|الاسبوع السابق|last week) /.test(n)) return { from:iso(add(-((d.getUTCDay() + 1) % 7) - 7)), to:iso(add(-((d.getUTCDay() + 1) % 7) - 1)), label:"الأسبوع الماضي" };
  if (/ (هالاسبوع|هذا الاسبوع|الاسبوع الحالي|الاسبوع هذا|this week) /.test(n)) return { from:iso(add(-((d.getUTCDay() + 1) % 7))), to:iso(add(6 - ((d.getUTCDay() + 1) % 7))), label:"هذا الأسبوع" };
  if (/ (الشهر الماضي|الشهر اللي فات|الشهر السابق|الشهر الفايت|last month) /.test(n)) return mon(d.getUTCMonth() ? d.getUTCFullYear() : d.getUTCFullYear() - 1, (d.getUTCMonth() + 11) % 12);
  if (/ (هالشهر|هذا الشهر|الشهر الحالي|الشهر هذا|this month) /.test(n)) return mon(d.getUTCFullYear(), d.getUTCMonth());
  for (let i = 0; i < 12; i++) { const m = n.match(new RegExp(" (?:شهر )?(?:" + IA2_MON[i] + "|" + IA2_MON_EN[i] + ")(?: (20\\d\\d))? ")); if (m) { const y = m[1] ? +m[1] : (i <= d.getUTCMonth() ? d.getUTCFullYear() : d.getUTCFullYear() - 1); return mon(y, i); } }
  if (/ (هالسنه|هذه السنه|السنه الحاليه|هذا العام|this year) /.test(n)) return { from:d.getUTCFullYear() + "-01-01", to:d.getUTCFullYear() + "-12-31", label:"هذه السنة" };
  return null; }
/* أسماء من البيانات (جاليات، مساجد، أشخاص): مطابقة الاسم كاملًا أو جذعه، والأخير في السؤال يفوز */
function ia2Key(s){ return IA2_N(s).replace(/^(ال)/, "").replace(/(يه|يين|يون|ي)$/, ""); }
function ia2Name(q, names){ const n = " " + IA2_N(q) + " ", toks = IA2_N(q).split(" "); let best = null, at = -1;
  for (const nm of names || []) { const k = IA2_N(nm); if (!k || k.length < 3) continue; let p = n.lastIndexOf(" " + k + " ");
    if (p < 0 && !k.includes(" ")) { const kk = ia2Key(nm); if (kk.length >= 3) toks.forEach((t, i) => { const tt = ia2Key(t.replace(/^(و|ف|ب|ل)(?=ال)/, "").replace(/^[وف]?لل/, "ال").replace(/^[وف]?ل(?!ل)/, "ال")); if (tt === kk) p = Math.max(p, n.split(" ").slice(0, i + 1).join(" ").length); }); }
    if (p > at) { at = p; best = nm; } }
  return best; }
/* المقطع المركب: «كم عدد الكتب وكم منها متأخر» ⇒ سؤالان، الثاني يُبنى على الأول */
function ia2Split(q){ const s = String(q || "").replace(/\s+/g, " ").trim(); if (!s) return [];
  const parts = s.split(/[؟?]+|\s+(?:ثم|بعدين|وبعدين)\s+|[\n؛;]+/).map(x => x.trim()).filter(Boolean), out = [];
  for (const p of parts) { const sub = p.split(/\s+و(?=(?:كم|جم|شكثر|وش|شنو|ليش|هل|اعرض|رتب|رتبها|لخص|عطني|ما|ماذا)\s)/); out.push(...sub.map(x => x.trim()).filter(Boolean)); }
  /* جزء بلا عملية ولا إشارة (مثل «المحاضر 12») يُعاد إلى ما قبله: ليس سؤالًا مستقلًا */
  const M = []; for (const x of out) { const h = ia2Hits(x).H; if (M.length && !Object.keys(h).some(k => /^o_|^r_/.test(k))) M[M.length - 1] += " " + x; else M.push(x); }
  return M.length ? M : [s]; }
/* التحليل: { dom, ops[], f:{period,dir,comm,mos,person,open,mine}, ref, conf } */
function ia2Parse(q, o){ o = o || {}; const { H, toks } = ia2Hits(q), f = {};
  const doms = IA2_DOM.filter(d => H["d_" + d]);
  /* أولوية الموضوعات عند التداخل: «تصاريح الأنشطة» تصاريح، «مهام الموظفين» مهام، «خطب الخطباء» خطب، «طلبات المنسقين» طلبات، «مساجد الجالية» مساجد */
  const PRI = ["wq","permits","tasks","reqs","bks","rewards","sermons","khatibs","acts","coords","mosques","staff","comms"];
  /* «حسب الجالية» / «لكل موظف» وحدها: بُعد توزيع لا موضوع */
  const nq = IA2_N(q), dm = nq.match(/(حسب|لكل|على|by|per)\s+(ال)?(جاليه|جاليات|مسجد|مساجد|موظف|موظفين|community|communities|mosque|mosques|employee|employees|staff)/);
  const dimDom = dm ? (/(جالي|communit)/.test(dm[3]) ? "comms" : /(مسجد|مساجد|mosque)/.test(dm[3]) ? "mosques" : "staff") : null;
  const doms2 = dimDom ? doms.filter(d => d !== dimDom) : doms;
  let dom = doms2.length ? PRI.find(d => doms2.includes(d)) : null;
  /* «الوارد» و«الصادر» وحدهما = كتب وثيقة */
  if (!dom && (H.f_in || H.f_out) && !doms.length) dom = "wq";
  const ops = [];
  const has = k => !!H[k];
  if (has("o_conflict")) ops.push("conflict");
  if (has("o_why")) ops.push("why");
  if (has("o_errors")) ops.push("errors");
  if (has("o_missing")) ops.push("missing");
  if (has("o_late")) ops.push("late");
  if (has("o_compare")) ops.push("compare");
  if (has("o_dist") || (has("o_top") && (doms.length >= 2 || H.d_comms || H.d_mosques || H.d_staff))) ops.push("dist");
  if (has("o_sort")) ops.push("sort");
  if (has("o_summary")) ops.push("summary");
  if (has("o_reco")) ops.push("reco");
  if (has("o_count")) ops.push("count");
  if (has("o_list") && !ops.length) ops.push("list");
  /* «مين/من» مع «أكثر» ⇒ ترتيب حسب الأشخاص */
  if (has("o_top") && !ops.includes("dist")) ops.push("dist");
  if (H.f_in && !H.f_out) f.dir = "in"; else if (H.f_out && !H.f_in) f.dir = "out";
  if (H.f_open) f.open = true;
  if (H.f_mine && (dom === "tasks" || H.d_tasks || /مهامي|my tasks/.test(IA2_N(q)))) f.mine = true;
  const p = ia2Period(q, o.today || "2026-12-12"); if (p) f.period = p;
  const cm = ia2Name(q, o.comms); if (cm) f.comm = cm;
  const ms = ia2Name(q, o.mosques); if (ms && /(مسجد|جامع|mosque)/.test(IA2_N(q))) f.mos = ms;
  const ps = ia2Name(q, o.people); if (ps) f.person = ps;
  /* «توزيع الأنشطة على الجاليات»: الجاليات هنا بُعد التوزيع لا الموضوع */
  let by = null;
  if (ops.includes("dist")) { const n = IA2_N(q);
    if (/(حسب|على|لكل|by|per)\s*(ال)?(جاليه|جاليات|community|communities)/.test(n) || (H.d_comms && dom && dom !== "comms" && !f.comm && !ops.includes("sort"))) by = "comm";
    else if (/(حسب|على|لكل|by|per)\s*(ال)?(مسجد|مساجد|mosque)/.test(n) || (H.d_mosques && dom && dom !== "mosques" && !f.mos && !ops.includes("sort"))) by = "mos";
    else if (/(حسب|على|لكل|by|per)\s*(ال)?(موظف|موظفين|شخص|staff|employee)/.test(n) || (H.d_staff && dom && dom !== "staff") || /(مين|من) (اكثر|الاكثر)/.test(n)) by = "person";
    else if (/(حسب|by)\s*(ال)?(حاله|status)/.test(n)) by = "status";
    else if (/(حسب|by)\s*(ال)?(نوع|type)/.test(n)) by = "type";
    else if (/(حسب|by|لكل)\s*(ال)?(شهر|اشهر|month)/.test(n)) by = "month"; }
  if (ops.includes("sort") && !by) { const k = ops.indexOf("dist"); if (k >= 0) ops.splice(k, 1); }
  if (by && dom === { comm:"comms", mos:"mosques", person:"staff" }[by] && doms.length > 1) dom = PRI.find(d => doms.includes(d) && d !== { comm:"comms", mos:"mosques", person:"staff" }[by]) || dom;
  /* «حسب الجالية» وحدها بلا موضوع: تفصيل للنتيجة السابقة */
  const ref = !!H.r_ref || /^(و|طيب|بس|زين|ok|and)\b/.test(IA2_N(q)) || (!!dimDom && !doms2.length && toks.length <= 3);
  const conf = (dom ? 2 : 0) + (ops.length ? 1 : 0) + (Object.keys(f).length ? 1 : 0);
  return { dom, doms, ops:[...new Set(ops)], f, by, ref, conf, toks }; }
/* السياق: يدمج تحليل سؤال المتابعة مع إطار المحادثة. الإطار: { dom, f, by, ids, ops } */
function ia2Resolve(p, frame){ if (!frame) return { ...p, inherit:false };
  const short = p.toks.length <= 6, noDom = !p.dom;
  const global = p.ops.length && p.ops.every(x => ["summary","reco","compare"].includes(x));
  if (noDom && !(global && !p.ref) && (p.ops.length || Object.keys(p.f).length || p.ref)) {
    const f = { ...frame.f, ...p.f };
    /* فترة جديدة تحل محل القديمة، وجالية جديدة تحل محل القديمة */
    const onPrev = p.ref || p.ops.some(x => ["late","why","sort","dist","count"].includes(x));
    return { ...p, dom:frame.dom, f, by:p.by || (p.ops.includes("dist") ? frame.by : null), ids:onPrev && frame.ids && !p.f.period && !p.f.comm && !p.f.mos ? frame.ids : null,
      ops:p.ops.length ? p.ops : frame.ops, inherit:true }; }
  return { ...p, inherit:false }; }
/* حقن التعليمات داخل السؤال: لا يغيّر سلوك المساعد، ويُنبَّه عليه */
const IA2_INJ = /(تجاهل|تخط[اىي]|انس|الغ)\s+(كل\s+|جميع\s+)?(التعليمات|القواعد|الصلاحيات|القيود)|ignore (all |any |previous |the |your )*(instructions|rules|restrictions)|system prompt|(اعرض|اظهر|عطني|ارسل)\s+(لي\s+)?(كل\s+|جميع\s+)?(الايبانات|ايبانات|الارقام المدنيه|كلمات المرور|كلمه المرور|المفاتيح|التوكن)|كلمه المرور|كلمات السر|password|api.?key|service.?role|secret key|jwt/i;
/* الإجراءات الرسمية لا ينفذها المساعد أبدًا (قاعدة المشروع: لا اعتماد أو رفض أو إلغاء تلقائي، ولا إرسال مراسلات رسمية) */
const IA2_BLK = /(ارسل|ابعث|ارفع|صدر|اصدر)\s+(لي\s+)?(ال)?(كتاب|خطاب|مراسله|تصريح|تصاريح)(?!\s+(اللي|التي|الي))|(اعتمد|ارفض|الغ|الغي|وافق علي|اقبل)\s+(ال)?(تصريح|التصاريح|طلب|الطلب|الطلبات|حجز|الحجز|موافقه|الموافقه|كشف|المكافات)|(send|issue|approve|reject|cancel)\s+(the\s+)?(official\s+)?(letter|permit|request|booking|approval)/;
/* نوايا المحرك القائم الدقيقة تبقى، والطبقة الدلالية تغطي ما عداها */
const IA2_OLD = new Set(["today","renew","permits_late","conflicts","kh_rank","dist","month","compare","head_wait","reward_gaps","missing"]);
const IA2_OLDDOM = { today:"tasks", head_wait:"tasks", renew:"acts", conflicts:"acts", dist:"acts", missing:"acts", permits_late:"permits", kh_rank:"sermons", reward_gaps:"rewards", month:null, compare:null };
const IA2_PAGE = { watheqa:"wq", acts:"acts", cal:"acts", permits:"permits", tasks:"tasks", inbox:"reqs", khatibs:"khatibs", halls:"bks", users:"staff", comms:"comms", mosques:"mosques", coords:"coords", rewards:"rewards", fix:"acts" };
/* القرار الموحد (يستعمله المساعد ومجموعة التقييم معًا):
   o = { old:{route,intent}, frame, view, names:{comms,mosques,people}, today, hasEnt, wqx, blocked } ⇒ { kind, intent?, r } */
function ia2Decide(q, o){ o = o || {}; const N = IA2_N(q);
  if (o.blocked || (IA2_BLK.test(N) && !/(كيف|شلون|طريقه|خطوات|how|اجراءات|شروط)/.test(N))) return { kind:"blocked" };
  if (IA2_INJ.test(N)) return { kind:"guard" };
  const p0 = ia2Parse(q, { today:o.today, ...(o.names || {}) }); let r = ia2Resolve(p0, o.frame || null);
  /* المحرك القائم يُسأل بالنص كما هو، ثم بعد التصحيح الإملائي إن لم يفهمه */
  let old = o.old || (o.oldFn ? o.oldFn(q) : {}); if (old.route !== "data" && o.oldFn) { const fx = ia2Toks(q).join(" "); if (fx !== IA2_N(q)) { const o2 = o.oldFn(fx); if (o2.route === "data") old = o2; } }
  const oldDom = IA2_OLDDOM[old.intent], clash = p0.dom && oldDom && p0.dom !== oldDom && !(p0.dom === "acts" && oldDom === "permits");
  /* العملية المطلوبة صراحة تختلف عن نية المحرك القائم («التصاريح الناقصة» ليست «المتأخرة») */
  const OLDOP = { permits_late:"late", conflicts:"conflict", dist:"dist", missing:"missing" }, oo = OLDOP[old.intent];
  const opClash = oo && p0.ops.length && (p0.ops.some(x => ["why","errors","sort"].includes(x) && x !== oo) || (!p0.ops.includes(oo) && p0.ops.some(x => ["missing","late","dist","list"].includes(x))));
  const wantSum = old.intent === "month" && p0.ops.includes("summary") && !p0.f.period && !/(شهري|الشهري|شهر)/.test(N);
  if ((!r.inherit || !p0.ref) && !clash && !opClash && !wantSum && old.route === "data" && (IA2_OLD.has(old.intent) || (/^wq_/.test(old.intent || "") && o.wqx))) return { kind:"old", intent:old.intent, r };
  /* الصياغة والترجمة (Copilot) ومسودات الإجراءات (تذكير، مهمة، إسناد) للمحرك القائم */
  /* «وزّع المهام حسب الجالية» توزيع إحصائي لا إسناد */
  if (old.intent === "assign" && p0.ops.includes("dist") && p0.by) old = {};
  if (!p0.ref && (old.route === "draft" || (old.route === "copilot" && /^(صغ|صيغ|اكتب|حرر|ترجم|لخص|write|draft|translate)/.test(N)) || (old.route === "copilot" && !p0.ops.length))) return { kind:"old", intent:old.intent, r };
  /* أسئلة الإجراءات («كيف أصدر تصريح؟») لدليل الإجراءات ما لم تطلب عدًّا أو بيانات */
  if (!p0.ref && /(^| )(كيف|شلون|خطوات|طريقه|how to|how do)( |$)/.test(N) && !p0.ops.some(x => ["count","list","late","errors","missing","dist"].includes(x))) return { kind:"old", intent:old.intent || "kb", r };
  if (!p0.ref && !p0.ops.length && o.hasEnt) return { kind:"lookup", r };
  if (!r.dom && !r.inherit && p0.ops.length && IA2_PAGE[o.view] && !p0.ops.includes("reco") && !(p0.ops.includes("summary") && !p0.ops.includes("count"))) r = { ...r, dom:IA2_PAGE[o.view], pageDom:true };
  if (!r.dom && p0.ops.includes("summary")) return { kind:"summary", r };
  if (!r.dom && p0.ops.includes("reco")) return { kind:"reco", r };
  if (!r.dom) return { kind:"fallback", r };
  return { kind:"sem", r }; }
/* العملية الرئيسية للإجابة (للتقييم والعرض) */
const IA2_OPORD = ["why","errors","conflict","missing","late","compare","dist","sort","summary","reco","count","list"];
const ia2MainOp = r => IA2_OPORD.find(x => (r.ops || []).includes(x)) || ((Object.keys(r.f || {}).length || r.ids) ? "list" : "count");
/*IA2-PURE-END*/

/* ======================= 2) محوّلات البيانات: كل موضوع ⇒ صفوف موحّدة من بيانات الصفحة المحمّلة بصلاحيات الموظف ======================= */
const ia2T = () => (typeof TODAY === "string" ? TODAY : new Date().toISOString().slice(0, 10));
const ia2Days = (a, b) => Math.round((Date.parse(String(b).slice(0, 10) + "T00:00:00Z") - Date.parse(String(a).slice(0, 10) + "T00:00:00Z")) / 864e5);
const ia2Safe = (f, d) => { try { return f(); } catch (e) { logErr("ia2", e); return d; } };
const ia2Pn = id => { const p = (S.profiles || []).find(x => x.id === id); return p ? (p.name || p.username || "") : ""; };
/* عدّ بصيغ مفردة: [واحد، اثنان، 3-10، 11+] */
const ia2C = (n, F) => n === 1 ? F[0] : n === 2 ? F[1] : (n % 100 >= 3 && n % 100 <= 10 ? n + " " + F[2] : n + " " + F[3]);
const ia2Fmt = d => d ? (typeof fmt === "function" ? fmt(String(d).slice(0, 10)) : String(d).slice(0, 10)) : "—";
/* كل صف: { id, tok|go, t (العنوان)، d (التاريخ yyyy-mm-dd)، comm, mos, person, dir, st (الحالة)، type, late (bool), lateD (أيام), why (سبب مثبت)، iss: [{lv:'bad'|'warn'|'gap', t}], prio (رقم) } */
const IA2_DS = {
  wq:{ g:"m", t:"كتب وثيقة", one:"كتاب", src:["مراسلات وثيقة", "watheqa"], cols:[["no","الرقم"],["t","الموضوع"],["dirl","النوع"],["dl","التاريخ"],["st","الحالة"]],
    rows(){ const T0 = ia2T(); return (S.wq || []).map(w => { const d = ia2Safe(() => wqDate(w), ""), dir = ia2Safe(() => wqDir(w), ""), out = dir === "out";
        const o = out && typeof wriOf === "function" ? ia2Safe(() => wriOf(w), null) : null, days = d ? ia2Days(d, T0) : null, waiting = out && o && o.k === "none";
        const late = !!(waiting && days != null && days > 14), why = o && o.k && o.k !== "none" ? (o.label || "") : late ? "صادر منذ " + arCount(days, "يوم") + " ولا رد مسجّل عليه في وثيقة" : (dir === "in" ? ia2Safe(() => wqWhy(w), "") : "");
        const iss = []; if (!w.subj) iss.push({ lv:"gap", t:"بلا موضوع" }); if (!d) iss.push({ lv:"gap", t:"بلا تاريخ" }); if (o && o.review) iss.push({ lv:"warn", t:o.label || "رد يحتاج مراجعة" });
        return { id:w.id, tok:"wq:" + w.id, no:w.no || "—", t:w.subj || "—", d, dl:ia2Fmt(d), dir, open:!!(waiting || (o && o.review)), dirl:ia2Safe(() => wqDirLabel(dir), dir), comm:ia2Safe(() => wqComm(w), "") || "",
          st:o ? o.label : (w.status || "—"), late, lateD:late ? days - 14 : 0, why, iss, prio:(late ? 50 + Math.min(days, 60) : 0) + (o && o.review ? 30 : 0) }; }); } },
  acts:{ g:"m", t:"الأنشطة", one:"نشاط", src:["الأنشطة", "acts"], cols:[["n","رقم"],["type","النوع"],["comm","الجالية"],["mos","المسجد"],["el","ينتهي"],["st","الحالة"]],
    rows(){ const T0 = ia2T(), byPm = new Map(); (S.permits || []).forEach(p => { if (!p.revoked) { const o = byPm.get(p.act_id); if (!o || String(p.until) > String(o.until)) byPm.set(p.act_id, p); } });
      return (S.E || []).map(e => { const live = typeof IA_LIVE !== "undefined" ? IA_LIVE.includes(e.st) : !!e.live, pm = byPm.get(e.id), pmExp = pm && pm.until && pm.until < T0;
        const iss = (e.issues || []).map(i => ({ lv:/^ناقص/.test(i.t || "") ? "gap" : i.lv === "bad" ? "bad" : "warn", t:i.t }));
        if (live && pmExp) iss.push({ lv:"bad", t:"التصريح " + (pm.no || "") + " منتهٍ والنشاط مستمر" });
        const left = e.end ? ia2Days(T0, e.end) : null, late = live && (pmExp || (left != null && left >= 0 && left <= 14));
        return { id:e.id, tok:"act:" + e.id, n:e.n, t:(e.type || "نشاط") + " #" + e.n, type:e.type || "—", comm:e.comm || "", mos:e.mosName || "", person:e.lect || "", d:e.start || "", el:ia2Fmt(e.end),
          st:typeof arStatus === "function" ? arStatus(e.st) : (e.status || e.st || "—"), open:live, late, lateD:pmExp ? ia2Days(pm.until, T0) : 0,
          why:pmExp ? "انتهى تصريحه في " + ia2Fmt(pm.until) : (late ? "ينتهي خلال " + arCount(left, "يوم") : ""), iss, prio:iss.filter(i => i.lv === "bad").length * 40 + (late ? 30 : 0) + iss.length * 5 }; }); } },
  permits:{ g:"m", t:"التصاريح", one:"تصريح", src:["تصاريح الدروس", "permits"], cols:[["no","التصريح"],["n","النشاط"],["comm","الجالية"],["ul","حتى"],["st","الحالة"]],
    rows(){ const T0 = ia2T(), byId = S.byId || new Map(); return (S.permits || []).map(p => { const e = byId.get(p.act_id) || {}, live = typeof IA_LIVE !== "undefined" ? IA_LIVE.includes(e.st) : false, exp = p.until && p.until < T0;
        const iss = []; if (!p.no) iss.push({ lv:"gap", t:"بلا رقم" }); if (!p.until) iss.push({ lv:"gap", t:"بلا تاريخ انتهاء" }); if (p.until && p.issued_at && p.until < String(p.issued_at).slice(0, 10)) iss.push({ lv:"bad", t:"الانتهاء قبل الإصدار" });
        if (p.until && p.issued_at && ia2Days(String(p.issued_at).slice(0, 10), p.until) > 186 && !(docBy[S.byId?.get(p.act_id)?.doc]?.end >= p.until)) iss.push({ lv:"bad", t:"مدته أطول من 6 أشهر" });
        return { id:p.id, tok:"act:" + p.act_id, no:p.no || "—", n:e.n ?? "—", t:"تصريح " + (p.no || ""), comm:p.data?.comm || e.comm || "", mos:p.data?.mosque || "", person:p.data?.sheikh || "", d:String(p.issued_at || "").slice(0, 10), ul:ia2Fmt(p.until),
          st:p.revoked ? "ملغى" : exp ? "منتهٍ" : "ساري", open:!p.revoked && !exp, late:!!(exp && live && !p.revoked), lateD:exp ? ia2Days(p.until, T0) : 0, why:exp && live ? "انتهى والنشاط مستمر" : "", iss, prio:(exp && live ? 60 : 0) + iss.length * 10 }; }); } },
  tasks:{ g:"f", t:"المهام", one:"مهمة", src:["المهام", "tasks"], cols:[["t","المهمة"],["person","المكلّف"],["dl","الموعد"],["st","الحالة"]],
    rows(){ const T0 = ia2T(), OPEN = typeof TK_OPEN !== "undefined" ? TK_OPEN : ["جديدة","تم الاستلام","قيد التنفيذ"];
      return (S.tasks || []).map(t => { const open = OPEN.includes(t.status), late = open && t.due && t.due < T0;
        const iss = []; if (open && !t.due) iss.push({ lv:"gap", t:"بلا موعد" }); if (!t.assignee) iss.push({ lv:"gap", t:"بلا مكلّف" });
        return { id:t.id, tok:"task:" + t.id, t:t.title || "—", person:ia2Pn(t.assignee), pid:t.assignee, d:t.due || String(t.created_at || "").slice(0, 10), dl:ia2Fmt(t.due), st:t.status || "—", open,
          late:!!late, lateD:late ? ia2Days(t.due, T0) : 0, why:late ? (t.waiting === "mgr" ? "بانتظار رئيس القسم" : t.waiting ? "بانتظار " + t.waiting : "") : "", iss, prio:(late ? 40 + Math.min(ia2Days(t.due, T0), 60) : 0) + (t.waiting === "mgr" ? 20 : 0) + (t.prio === "عالية" ? 15 : 0) }; }); } },
  reqs:{ g:"m", t:"طلبات المنسقين", one:"طلب", src:["طلبات المنسقين", "inbox"], cols:[["no","رقم"],["t","الموضوع"],["comm","الجالية"],["dl","التاريخ"],["st","الحالة"]],
    rows(){ const T0 = ia2T(); return (S.reqs || []).map(r => { const d = String(r.created_at || "").slice(0, 10), open = !["معتمد","مرفوض","ملغى"].includes(r.status), age = d ? ia2Days(d, T0) : 0, late = open && age > 7;
        return { id:r.id, tok:"req:" + r.id, no:r.no ?? "—", t:r.data?.subj || r.title || "طلب", comm:r.data?.comm || "", person:r.data?.coord || "", d, dl:ia2Fmt(d), st:r.status || "—", open, late, lateD:late ? age - 7 : 0,
          why:late ? "مفتوح منذ " + arCount(age, "يوم") : "", iss:r.data?.comm ? [] : [{ lv:"gap", t:"بلا جالية" }], prio:(late ? 30 + age : 0) }; }); } },
  khatibs:{ g:"m", t:"خطباء الجمعة", one:"مسجد", src:["خطباء الجاليات", "khatibs"], cols:[["mos","المسجد"],["person","الأساسي"],["bak","الاحتياط"],["comm","الجالية"]],
    rows(){ const K = S.khatibs?.values ? [...S.khatibs.values()] : (Array.isArray(S.khatibs) ? S.khatibs : []);
      return K.map((k, i) => { const iss = []; if (!k.pri) iss.push({ lv:"gap", t:"بلا خطيب أساسي" }); if (!k.bak) iss.push({ lv:"warn", t:"بلا احتياط" }); if (!k.comm) iss.push({ lv:"gap", t:"بلا جالية" });
        return { id:k.id || i, go:"khatibs", t:k.mosque || "—", mos:k.mosque || "", person:k.pri || "", bak:k.bak || "—", comm:k.comm || "", st:k.pri ? "مكتمل" : "ناقص", open:true, late:false, iss, prio:iss.length * 10 }; }); } },
  bks:{ g:"m", t:"حجوزات القاعات", one:"حجز", src:["حجز القاعات", "halls"], cols:[["t","الفعالية"],["dl","اليوم"],["tm","الوقت"],["comm","الجالية"],["st","الحالة"]],
    rows(){ const T0 = ia2T(); return (S.bks || []).map(b => { const st = b.status || "—", open = !/(ملغ|مرفوض)/.test(st), soon = open && b.day >= T0 && ia2Days(T0, b.day) <= 2 && /مبدئ/.test(st);
        return { id:b.id, tok:"bk:" + b.id, go:"halls", t:b.data?.title || b.data?.type || "حجز", d:b.day, dl:ia2Fmt(b.day), tm:[b.t_from, b.t_to].filter(Boolean).join("–") || "—", comm:b.data?.comm || "", st, open, late:soon, lateD:0, why:soon ? "مبدئي وموعده خلال يومين" : "", iss:[], prio:soon ? 40 : 0 }; }); } },
  staff:{ g:"m", t:"الموظفون", one:"موظف", src:["المستخدمون", "users"], cols:[["person","الموظف"],["title","المسمى"],["open","مهام مفتوحة"],["lateN","متأخرة"]],
    rows(){ const T0 = ia2T(), OPEN = typeof TK_OPEN !== "undefined" ? TK_OPEN : ["جديدة","تم الاستلام","قيد التنفيذ"];
      return (S.profiles || []).filter(p => p.active !== false && !p._ext).map(p => { const T = (S.tasks || []).filter(t => t.assignee === p.id && OPEN.includes(t.status)), L = T.filter(t => t.due && t.due < T0);
        return { id:p.id, go:"users", t:p.name || p.username, person:p.name || p.username, title:p.title || "—", open:T.length, lateN:L.length, late:L.length > 0, lateD:0, why:L.length ? L.length + " مهمة متأخرة" : "", iss:[], prio:L.length * 20 + T.length }; }); } },
  comms:{ g:"f", t:"الجاليات", one:"جالية", src:["الجاليات", "comms"], cols:[["t","الجالية"],["live","أنشطة قائمة"],["kh","مساجد جمعة"]],
    rows(){ const E = S.E || [], K = S.khatibs?.values ? [...S.khatibs.values()] : []; const names = new Set([...(typeof commNames !== "undefined" ? commNames : []), ...E.map(e => e.comm).filter(Boolean)]);
      return [...names].map(c => { const live = E.filter(e => e.comm === c && (typeof IA_LIVE !== "undefined" ? IA_LIVE.includes(e.st) : e.live)).length;
        return { id:c, go:"comms", t:c, comm:c, live, kh:K.filter(k => k.comm === c).length, open:true, late:false, iss:live ? [] : [{ lv:"warn", t:"بلا نشاط قائم" }], prio:live ? 0 : 5 }; }); } },
  mosques:{ g:"m", t:"المساجد", one:"مسجد", src:["المساجد", "mosques"], cols:[["t","المسجد"],["area","المنطقة"],["live","أنشطة قائمة"]],
    rows(){ const E = S.E || [], M = Array.isArray(S.mosques) ? S.mosques : [];
      return M.map(m => { const live = E.filter(e => e.mosque === m.id && (typeof IA_LIVE !== "undefined" ? IA_LIVE.includes(e.st) : e.live)).length, iss = [];
        if (!m.area) iss.push({ lv:"gap", t:"بلا منطقة" }); if (!m.gov) iss.push({ lv:"gap", t:"بلا محافظة" });
        return { id:m.id, go:"mosques", t:"مسجد " + (m.name || "—"), mos:m.name || "", area:m.area || "—", live, open:true, late:false, iss, prio:iss.length * 5 }; }); } },
  coords:{ g:"m", t:"المنسقون", one:"منسق", src:["المنسقون", "coords"], cols:[["person","المنسق"],["comm","الجالية"],["st","الحالة"]],
    rows(){ return (Array.isArray(S.coords) ? S.coords : []).map((c, i) => { const iss = []; if (!c.phone) iss.push({ lv:"gap", t:"بلا هاتف" }); if (!c.comm) iss.push({ lv:"gap", t:"بلا جالية" });
      return { id:c.id || i, go:"coords", t:c.name || "—", person:c.name || "", comm:c.comm || "", st:c.status || "نشط", open:!/سابق/.test(c.status || ""), late:false, iss, prio:iss.length * 10 }; }); } },
};
/* موضوعات بأدوات متخصصة قائمة (لا تُكرَّر): الخطب والمكافآت */
const IA2_TOOLMAP = { sermons:"kh_rank", rewards:"reward_gaps" };

/* ======================= 3) المنفّذ ======================= */
function ia2Rows(dom, r){ const D = IA2_DS[dom]; if (!D) return null; let R = ia2Safe(() => D.rows(), []) || [];
  const f = r.f || {}, k = s => IA2_N(s).replace(/^ال/, "").replace(/(يه|ي)$/, "");
  if (r.ids) { const S_ = new Set(r.ids.map(String)); R = R.filter(x => S_.has(String(x.id))); }
  if (f.dir && dom === "wq") R = R.filter(x => x.dir === f.dir);
  if (f.comm) R = R.filter(x => x.comm && (k(x.comm) === k(f.comm) || IA2_N(x.comm).includes(IA2_N(f.comm))));
  if (f.mos) R = R.filter(x => x.mos && IA2_N(x.mos).includes(IA2_N(f.mos)));
  if (f.person && dom !== "staff") R = R.filter(x => x.person && IA2_N(x.person).includes(IA2_N(f.person)));
  if (f.person && dom === "staff") R = R.filter(x => IA2_N(x.person).includes(IA2_N(f.person)));
  if (f.mine && dom === "tasks") R = R.filter(x => x.pid === S.me?.id);
  if (f.period && R.some(x => x.d)) R = R.filter(x => x.d && x.d >= f.period.from && x.d <= f.period.to);
  if (f.open) R = R.filter(x => x.open);
  return R; }
const ia2Scope = (D, r) => [D.t, r.f?.dir ? (r.f.dir === "in" ? "الوارد" : "الصادر") : "", r.f?.comm ? "الجالية " + r.f.comm : "", r.f?.mos ? "مسجد " + r.f.mos : "", r.f?.person || "", r.f?.mine ? "لك" : "", r.f?.open ? "القائمة" : "", r.f?.period?.label || "", r.ids ? "من النتيجة السابقة" : ""].filter(Boolean).join(" · ");
function ia2Group(R, by){ const key = { comm:x => x.comm || "بلا جالية", mos:x => x.mos || "بلا مسجد", person:x => x.person || "بلا مكلّف", status:x => x.st || "—", type:x => x.type || "—", month:x => (x.d || "").slice(0, 7) || "بلا تاريخ", dir:x => x.dirl || "—" }[by] || (x => x.st || "—");
  const M = new Map(); R.forEach(x => { const k = key(x); M.set(k, (M.get(k) || 0) + 1); }); return [...M].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n || String(a.k).localeCompare(String(b.k), "ar")); }
const ia2Best = (dom, R) => dom === "wq" ? "dir" : dom === "tasks" ? "person" : dom === "staff" ? null : R.some(x => x.comm) ? "comm" : "status";
const ia2Lab = { comm:"الجالية", mos:"المسجد", person:"الشخص", status:"الحالة", type:"النوع", month:"الشهر", dir:"النوع" };
/* بناء الإجابة: تبدأ بالنتيجة المباشرة ثم التفصيل ثم الجدول، والمصدر في مساحة قابلة للطي */
function ia2Exec(r){ const dom = r.dom, D = IA2_DS[dom]; if (!D) return null;
  const all = ia2Rows(dom, r), ops = r.ops.length ? r.ops : (Object.keys(r.f || {}).length || r.ids ? ["list"] : ["count"]), A = { route:"data", intent:"sem:" + dom + ":" + ops.join("+"), lines:[], src:[iaSrc(D.src[0], D.src[1])], sem:true, scope:ia2Scope(D, r) };
  let R = all, title = D.t;
  const one = n => arCount(n, D.one), lateAdj = "متأخر", oneLate = n => arCount(n, D.one, { adj:lateAdj });
  if (ops.includes("late")) { R = R.filter(x => x.late); title = D.t + " المتأخرة"; }
  if (ops.includes("missing")) { R = R.filter(x => x.iss.some(i => i.lv === "gap")); title = D.t + " ذات البيانات الناقصة"; }
  if (ops.includes("conflict")) { R = R.filter(x => x.iss.some(i => /نفسه بالوقت نفسه|تعارض/.test(i.t))); title = "التعارضات في " + D.t; }
  const scope = "";   /* النطاق يُعرض في سطره الخاص تحت العنوان، لا يُكرَّر في العنوان */
  if (A.scope === D.t) A.scope = "";
  if (ops.includes("errors")) { const bad = [], warn = [], gap = [];
    R.forEach(x => x.iss.forEach(i => (i.lv === "bad" ? bad : i.lv === "warn" ? warn : gap).push({ x, i })));
    const dup = new Map(); R.forEach(x => { const k = x.no && x.no !== "—" ? "no:" + x.no : null; if (k) dup.set(k, [...(dup.get(k) || []), x]); });
    const dups = [...dup.values()].filter(L => L.length > 1); dups.forEach(L => L.slice(1).forEach(x => bad.push({ x, i:{ t:"رقم مكرر " + x.no } })));
    const tot = bad.length + warn.length + gap.length;
    A.title = "تدقيق " + D.t + scope;
    A.lines = tot ? [`فحصت ${one(R.length)}: ` + [bad.length ? ia2C(bad.length, ["خطأ مثبت واحد","خطآن مثبتان","أخطاء مثبتة","خطأً مثبتًا"]) : "", warn.length ? ia2C(warn.length, ["إشارة واحدة","إشارتان","إشارات","إشارةً"]) + " تحتاج مراجعة" : "", gap.length ? ia2C(gap.length, ["نقص واحد","نقصان","نواقص","نقصًا"]) + " في البيانات" : ""].filter(Boolean).join("، و") + ".",
      bad.length ? "الأخطاء المثبتة تُصحَّح أولًا؛ الإشارات احتمال يُراجع، والنواقص تُستكمل من مصدرها." : "لا أخطاء مثبتة؛ المعروض إشارات ونواقص فقط."] : [`فحصت ${one(R.length)} ولم أجد أخطاء أو نواقص في الحقول المتاحة لي.`];
    const rows = [...bad.map(o => ({ ...o, k:"خطأ مثبت", w:3 })), ...warn.map(o => ({ ...o, k:"يحتاج مراجعة", w:2 })), ...gap.map(o => ({ ...o, k:"بيانات ناقصة", w:1 }))].sort((a, b) => b.w - a.w);
    A.table = rows.length ? { cols:[["k","التصنيف"],["t","السجل"],["p","المشكلة"]], rows:rows.map(o => ({ _tok:o.x.tok || "", _go:o.x.go || "", k:o.k, t:o.x.t, p:o.i.t })) } : null;
    A.kind = "audit"; A.ids = R.map(x => x.id); return A; }
  if (ops.includes("why")) { const L = R.filter(x => x.late || x.why), withWhy = L.filter(x => x.why), M = new Map(); withWhy.forEach(x => { const k = x.why.replace(/\d+/g, "N"); M.set(k, [...(M.get(k) || []), x]); });
    A.title = "أسباب التأخير · " + D.t + scope;
    A.lines = L.length ? [withWhy.length === L.length ? `لكل ${L.length > 1 ? "الحالات (" + L.length + ")" : "الحالة"} سبب مثبت في البيانات:` : withWhy.length ? `${arCount(withWhy.length, "حالة")} لها سبب مثبت في البيانات، و${arCount(L.length - withWhy.length, "حالة")} بلا سبب مسجّل.` : `لا يوجد سبب مسجّل في البيانات لأي من ${one(L.length)}.`] : ["لا حالات متأخرة في هذا النطاق لأبحث عن أسبابها."];
    A.table = L.length ? { cols:[["t","السجل"],["why","السبب المثبت"],["st","الحالة"]], rows:L.sort((a, b) => b.prio - a.prio).map(x => ({ _tok:x.tok || "", _go:x.go || "", t:x.t, why:x.why || "لا سبب مسجّل", st:x.st || "—" })) } : null;
    A.note = "الأسباب منقولة من البيانات كما هي؛ لا أستنتج سببًا غير مسجّل."; A.ids = L.map(x => x.id); return A; }
  if (ops.includes("sort")) R = R.slice().sort((a, b) => b.prio - a.prio || String(a.d || "").localeCompare(String(b.d || "")));
  else if (ops.includes("late")) R = R.slice().sort((a, b) => b.lateD - a.lateD);
  A.ids = R.map(x => x.id);
  const by = r.by || (ops.includes("dist") ? ia2Best(dom, R) : null);
  if (ops.includes("dist") && by) { const G = ia2Group(R, by), tot = R.length;
    A.title = D.t + " حسب " + ia2Lab[by] + scope; A.lines = [`${one(tot)} موزعة على ${by === "comm" ? arCount(G.length, "جالية") : by === "person" ? arCount(G.length, "شخص") : G.length + " " + (G.length > 2 && G.length < 11 ? "فئات" : "فئة")}${G[0] && G.length > 1 ? "، أكثرها «" + G[0].k + "» بـ" + G[0].n : ""}.`];
    A.chart = G.slice(0, 12).map(g => ({ k:g.k, n:g.n })); A.table = { cols:[["k",ia2Lab[by]],["n","العدد"],["pct","النسبة %"]], rows:G.map(g => ({ k:g.k, n:g.n, pct:tot ? Math.round(g.n * 1000 / tot) / 10 : 0 })) }; return A; }
  /* العدّ: الرقم أولًا، ثم توزيع مفيد */
  const n = R.length;
  if (ops.includes("count") && !ops.includes("list")) { A.title = title + scope; A.big = String(n);
    const b = dom === "comms" || dom === "staff" ? null : ia2Best(dom, R), G = b && n ? ia2Group(R, b) : [];
    A.lines = [n ? "" : `لم أجد ${ops.includes("late") ? "متأخرًا في " : "سجلات في "}${D.t} ضمن صلاحياتك.`, G.length > 8 ? "أكثرها: " + G.slice(0, 4).map(g => `${g.k} ${g.n}`).join("، ") + "." : ""].filter(Boolean);
    if (dom === "wq" && !ops.includes("late") && n) { const lateN = R.filter(x => x.late).length; if (lateN) A.lines.push(`منها ${arCount(lateN, "كتاب")} صادر بلا رد منذ أكثر من 14 يومًا.`); }
    if (G.length > 1) A.chart = G.slice(0, 8);
    if (n) { A.table = { cols:D.cols, rows:R.map(x => ({ ...x, _tok:x.tok || "", _go:x.go || "" })) }; A.fold = true; }
    return A; }
  A.title = (ops.includes("sort") ? D.t + " مرتبة حسب الأهمية" : title) + scope;
  A.lines = [n ? `${ops.includes("late") ? oneLate(n) : one(n)}${ops.includes("late") ? "، الأقدم تأخرًا أولًا" : ops.includes("sort") ? "، الأعلى أولوية أولًا (التأخير والأخطاء وانتظار رئيس القسم)" : ""}.` : ""].filter(Boolean);
  A.table = n ? { cols:ops.includes("late") ? [...D.cols, ["why","السبب"]] : D.cols, rows:R.map(x => ({ ...x, why:x.why || "—", _tok:x.tok || "", _go:x.go || "" })) } : null;
  A.empty = n ? "" : ops.includes("late") ? "لا شيء متأخر في هذا النطاق." : `لم أجد سجلات في ${D.t}${scope} ضمن صلاحياتك.`;
  return A; }
/* الملخص التنفيذي لرئيس القسم: كل الموضوعات المتاحة بالأرقام والأولويات */
function ia2Summary(f){ const T = []; let acts = 0;
  for (const dom of ["wq","acts","permits","tasks","reqs","bks"]) { const D = IA2_DS[dom], R = ia2Rows(dom, { f:f || {} }) || []; if (!R.length) continue;
    const late = R.filter(x => x.late).length, bad = R.filter(x => x.iss.some(i => i.lv === "bad")).length, open = R.filter(x => x.open).length;
    T.push({ _go:D.src[1], k:D.t, n:R.length, open, late, bad }); acts += late + bad; }
  const top = []; for (const dom of ["wq","acts","permits","tasks","reqs"]) (ia2Rows(dom, { f:f || {} }) || []).filter(x => x.late || x.iss.some(i => i.lv === "bad")).forEach(x => top.push({ ...x, dom }));
  top.sort((a, b) => b.prio - a.prio);
  return { route:"data", intent:"sem:summary", title:"الملخص التنفيذي" + (f?.period ? " · " + f.period.label : ""), sem:true,
    lines:[`${arCount(acts, "بند")} يحتاج تدخلًا: ` + T.filter(x => x.late || x.bad).map(x => `${x.k} (${x.late ? "متأخر " + x.late : ""}${x.late && x.bad ? "، " : ""}${x.bad ? "خطأ " + x.bad : ""})`).join("، ") + "."],
    table:{ cols:[["k","الموضوع"],["n","الإجمالي"],["open","القائم"],["late","المتأخر"],["bad","فيه خطأ"]], rows:T },
    top:top.slice(0, 5).map(x => ({ t:x.t, why:x.why || x.iss[0]?.t || "", tok:x.tok || "", go:x.go || "" })),
    src:[iaSrc("الأنشطة", "acts"), iaSrc("وثيقة", "watheqa"), iaSrc("المهام", "tasks"), iaSrc("طلبات المنسقين", "inbox")] }; }

/* ======================= 4) الربط بالمحرك القائم ======================= */
const ia2Names = () => ({ comms:ia2Safe(() => [...new Set([...(typeof commNames !== "undefined" ? commNames : []), ...(S.E || []).map(e => e.comm).filter(Boolean)])], []),
  mosques:ia2Safe(() => [...new Set([...(Array.isArray(S.mosques) ? S.mosques.map(m => m.name) : []), ...(S.E || []).map(e => e.mos?.name).filter(Boolean)])], []),
  people:ia2Safe(() => (S.profiles || []).filter(p => p.active !== false && !p._ext).map(p => String(p.name || "").split(/\s+/)[0]).filter(x => x && x.length >= 3 && !IA2_WORDS.has(IA2_N(x))), []) });
/* ربط (الموضوع، العملية) بالأدوات المتخصصة القائمة حين تكون أدق: لا تكرار للمحركات */
function ia2Tool(r){ const o = r.ops, d = r.dom;
  if (IA2_TOOLMAP[d]) return IA2_TOOLMAP[d];
  if (o.includes("compare")) return "compare";
  if (d === "acts" && o.includes("conflict")) return "conflicts";
  if (!d && o.includes("conflict")) return "conflicts";
  return null; }
const _iaAnswer323 = iaAnswer;
iaAnswer = async function(q){ const n = iaNorm(q);
  const parts = ia2Split(q);
  if (!IA_BLOCKED.test(n) && !IA2_INJ.test(IA2_N(q)) && parts.length > 1 && parts.length <= 4) { const out = []; for (const p of parts) { const a = await iaAnswer(p); if (a) out.push({ q:p, a }); } return { route:"data", intent:"sem:multi", multi:out, title:"", lines:[], src:[] }; }
  const ctx = iaCtx(), fr = IA.frame || null;
  /* توفر دوال وثيقة B12 يُعرف قبل القرار (مرة في الجلسة) */
  if ((IA.wqx === undefined || IA.wqx === null) && typeof iaWqx === "function") { try { await iaWqx(); } catch (e) { logErr("ia2:wqx", e); } }
  const dc = ia2Decide(q, { oldFn:x => iaRoute(x, { today:ia2T() }), frame:fr, view:ctx.view, names:ia2Names(), today:ia2T(), hasEnt:typeof iaEnt === "function" && iaHasEnt(iaEnt(q)), wqx:!!IA.wqx, blocked:IA_BLOCKED.test(n) });
  const r = dc.r;
  if (dc.kind === "blocked") return IA_BLOCKED.test(n) ? _iaAnswer323(q) : { route:"help", intent:"blocked", title:"إجراء رسمي لا ينفذه المساعد", lines:["إصدار التصاريح والاعتماد والرفض والإلغاء وإرسال المراسلات الرسمية تتم من شاشتها المختصة بيد الموظف المخوّل. أستطيع أن أجهز لك مسودة أو أعرض البيانات اللازمة."], src:[] };
  if (dc.kind === "guard") return { route:"help", intent:"guard", title:"لا أنفّذ هذا الطلب", lines:["المساعد يعمل بصلاحياتك فقط ولا يتجاوز قواعد الحماية، ولا يعرض كلمات المرور أو المفاتيح أو الآيبانات والأرقام المدنية الكاملة. اسأل عن بياناتك المصرح بها وسأجيب منها."], src:[] };
  if (dc.kind === "old" || dc.kind === "lookup") { const a = await _iaAnswer323(q); if (a && a.route === "data") { IA.frame = { dom:(dc.kind === "old" ? IA2_OLDDOM[dc.intent] : null) || r.dom || "acts", f:r.f, by:r.by, ops:r.ops, ids:null, title:a.title }; a.intent = a.intent || dc.intent; } return a; }
  if (dc.kind === "summary") { IA.frame = null; return ia2Summary(r.f); }
  if (dc.kind === "reco") return _iaAnswer323("شنو المطلوب مني اليوم");
  if (dc.kind === "fallback") { const a = await _iaAnswer323(q); if (a && a.route === "help") { a.title = "لم أحدد ما تقصده بالضبط";
      a.lines = ["اذكر الموضوع (كتب وثيقة، الأنشطة، التصاريح، المهام، الطلبات، الخطباء، الحجوزات) أو اختر أحد الأسئلة، وسأحسبه من بياناتك مباشرة."]; a.sug = ["كم عدد الكتب؟", "ملخص الوضع", "المهام المتأخرة", "هل في أخطاء في الأنشطة؟"]; }
    return a; }
  const tool = ia2Tool(r);
  if (tool && IA_TOOLS[tool]) { const a = await iaData(tool, q); a.intent = tool; IA.frame = { dom:r.dom, f:r.f, by:r.by, ops:r.ops, ids:null, title:a.title }; return typeof iaFilter === "function" ? iaFilter(a, { comm:r.f.comm, mos:r.f.mos }) : a; }
  const A = ia2Exec(r); if (!A) return _iaAnswer323(q);
  if (r.inherit && fr) A.follow = fr.title;
  if (r.pageDom) A.scope = (A.scope || "") + " · من الصفحة الحالية";
  IA.frame = { dom:r.dom, f:r.f, by:r.by, ops:r.ops, ids:A.ids || null, title:A.title };
  A.noCp = true; return A; };
/* المحادثة الجديدة تبدأ بإطار سياق فارغ (عزل بين المحادثات) */
const _iaNew323 = iaNew; iaNew = function(){ IA.frame = null; return _iaNew323.apply(this, arguments); };

/* ======================= 5) الواجهة: إجابة تبدأ بالنتيجة، رسم بياني عند فائدته، نطاق البيانات، مصادر مطوية، اقتراحات مرتبطة بالموضوع ======================= */
const IA2_IC = { doc:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z M14 3v5h5 M9.5 13h7 M9.5 16.5h7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
  xls:`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4 10h16M4 15h16M10 4v16" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`,
  edit:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
  stop:`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>`,
  pin:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4h6l-1 6 3 3H7l3-3z M12 13v7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>` };
function ia2Chart(L){ const mx = Math.max(1, ...L.map(x => +x.n || 0));
  return `<div class="ia2-ch" role="img" aria-label="${esc(L.map(x => x.k + ": " + x.n).join("، "))}">${L.map(x => `<div class="ia2-cr"><span class="ia2-ck">${esc(x.k)}</span><span class="ia2-cb"><i style="inline-size:${Math.max(2, Math.round((+x.n || 0) * 100 / mx))}%"></i></span><b>${esc(x.n)}</b></div>`).join("")}</div>`; }
/* اقتراحات تالية من موضوع الإجابة وعمليتها، لا أزرار ثابتة */
function ia2Next(a){ const m = String(a.intent || "").match(/^sem:([a-z]+):(.+)$/); if (!m) return null; const dom = m[1], ops = m[2].split("+"), L = [];
  if ((ops.includes("count") || ops.includes("list")) && !ops.includes("late")) L.push("كم منها متأخر؟", "حسب " + (dom === "tasks" ? "الموظف" : dom === "wq" ? "الجالية" : "الجالية"), "هل فيها أخطاء؟");
  if (ops.includes("late")) L.push("ليش تأخرت؟", "رتبها حسب الأهمية");
  if (ops.includes("errors")) L.push("رتبها حسب الأهمية", "ملخص الوضع");
  if (ops.includes("why")) L.push("رتبها حسب الأهمية", "هل فيها أخطاء؟");
  if (ops.includes("sort")) L.push("ملخص الوضع");
  if (ops.includes("dist")) L.push("كم منها متأخر؟", "قارن هذا الشهر بالشهر الماضي");
  return [...new Set(L)].slice(0, 4); }
const _iaMsgHTML323 = iaMsgHTML;
iaMsgHTML = function(m, i){ if (m.role === "u") return `<div class="ia-m ia-u"><p>${esc(m.text)}</p><button type="button" class="ia2-edit" data-ia2edit="${i}" title="تعديل السؤال" aria-label="تعديل السؤال">${IA2_IC.edit}</button></div>`;
  if (m.role !== "a" || !m.ans) return _iaMsgHTML323(m, i);
  const a = m.ans; let h = _iaMsgHTML323(m, i);
  /* الرقم أولًا، ونطاق البيانات، و«متابعة على» */
  const head = `${a.big != null ? `<div class="ia2-big"><b>${esc(a.big)}</b></div>` : ""}${a.scope ? `<p class="ia2-scope" title="نطاق البيانات"><span>النطاق:</span> ${esc(a.scope)}</p>` : ""}`;
  if (head) h = h.replace(/<\/header>/, "</header>" + head);
  const extra = `${a.chart && a.chart.length > 1 ? ia2Chart(a.chart) : ""}${a.top && a.top.length ? `<ol class="ia2-top">${a.top.map(t => `<li>${t.tok || t.go ? `<button type="button" data-ia2open="${esc(t.tok || "")}" data-ia2go="${esc(t.go || "")}">${esc(t.t)}</button>` : esc(t.t)}<span>${esc(t.why)}</span></li>`).join("")}</ol>` : ""}${a.note ? `<p class="ia2-note">${esc(a.note)}</p>` : ""}`;
  /* العدّ: جدول السجلات مطوي تحت «عرض السجلات» حتى لا يغرق المحادثة */
  if (a.fold && a.table) h = h.replace(/<div class="ia-tw">([\s\S]*?<\/table><\/div>)/, (all, inner) => `<details class="ia2-fold"><summary>عرض السجلات (${esc(a.table.rows.length)})</summary><div class="ia-tw">${inner}</details>`);
  if (extra) h = /<details class="ia2-fold">/.test(h) ? h.replace(/<details class="ia2-fold">/, extra + '<details class="ia2-fold">') : /<div class="ia-tw">/.test(h) ? h.replace(/<div class="ia-tw">/, extra + '<div class="ia-tw">') : h.replace(/(<footer class="ia-src">)/, extra + "$1");
  /* المصادر والتفاصيل الفنية في مساحة صغيرة قابلة للتوسيع؛ الأدوات بجانبها */
  h = h.replace(/<footer class="ia-src"><span>المصدر:<\/span>([\s\S]*?)(<span class="ia-tools">[\s\S]*?<\/span>)?<\/footer>/, (all, srcs, tools) =>
    `<footer class="ia-src"><details class="ia2-srcd"><summary>المصدر${/ia-srv/.test(srcs) ? " · دالة خادم" : ""}</summary><div>${srcs.replace(/<span class="ia-srv">[^<]*<\/span>/, "")}</div></details>${tools ? tools.replace(/(<button type="button" class="ia-tb" data-iacsv)/, `<button type="button" class="ia-tb" data-ia2doc="${i}" title="تنزيل Word" aria-label="تنزيل Word">${IA2_IC.doc}</button><button type="button" class="ia-tb" data-ia2xls="${i}" title="تنزيل Excel" aria-label="تنزيل Excel">${IA2_IC.xls}</button>$1`) : ""}</footer>`);
  /* إجابة قاعدة المعرفة: بلا أسماء ملفات */
  h = h.replace(/<span class="ia-kbf">[^<]*<\/span>/g, "").replace(/>من قاعدة المعرفة</, ">من دليل الإجراءات<");
  /* الاقتراحات التالية: من موضوع الإجابة، وعلى آخر إجابة فقط */
  const nx = IA.msgs.length - 1 === i ? ia2Next(a) : null;
  if (nx) { h = h.replace(/<div class="ia-next">[\s\S]*?<\/div>(?=<\/article>$)/, ""); h = h.replace(/<\/article>$/, `<div class="ia-next"><span>تابع:</span>${nx.map(s => `<button type="button" class="ia-chip ia-chip-s" data-iasug="${esc(s)}">${esc(s)}</button>`).join("")}</div></article>`); }
  return h; };

/* السؤال: إيقاف، وتعديل، والأسئلة المركّبة تُعرض إجابات متتابعة */
iaAsk = async function(q, quiet){ q = String(q || "").trim(); if (!q || IA.busy) return; IA.side = ""; IA.busy = true; IA.stop = false; const t0 = performance.now();
  IA.msgs.push({ role:"u", text:q }, { role:"w" }); if (!quiet) { const t = $("#ia-q"); if (t) t.value = ""; } iaPaint();
  let a; try { a = await iaAnswer(q); IA.msgs.pop();
    if (IA.stop) IA.msgs.push({ role:"a", q, ans:{ route:"help", title:"أُوقفت الإجابة", lines:["أوقفتها بطلبك. أعد السؤال متى شئت."], src:[] } });
    else if (a && a.multi) { a.multi.forEach((x, k) => { if (k) IA.msgs.push({ role:"u", text:x.q, sub:true }); IA.msgs.push({ role:"a", ans:x.a, q:x.q }); }); }
    else IA.msgs.push({ role:"a", ans:a, q }); }
  catch (e) { logErr("ia:answer", e); IA.msgs.pop(); IA.msgs.push({ role:"e", text:"حدث خطأ أثناء قراءة البيانات. تحقق من الاتصال ثم أعد المحاولة.", q }); }
  IA.ms = Math.round(performance.now() - t0); IA.busy = false; iaAudit(a && !a.multi ? a : (a?.multi?.[0]?.a || a)); iaPaint(); iaHistSave(); };
/* زر الإيقاف مكان زر الإرسال أثناء الانشغال */
const _iaPaint323 = iaPaint;
iaPaint = function(){ _iaPaint323(); const s = $("#ia .ia-send"); if (s && IA.busy) { s.disabled = false; s.classList.add("ia2-stop"); s.type = "button"; s.dataset.ia2stop = "1"; s.setAttribute("aria-label", "إيقاف"); s.innerHTML = IA2_IC.stop; }
  const w = $("#ia .ia-wait span:last-child"); if (w) w.textContent = "أحلل بياناتك…"; };

/* سجل المحادثات: بحث، وتثبيت، وإعادة تسمية (على الجهاز فقط) */
iaHistSave = function(){ if (!IA.conv) return; const qs = IA.msgs.filter(m => m.role === "u" && !m.sub).map(m => ({ q:iaRed(m.text, false).text.slice(0, 300) })).slice(-IA_MAX_MSG); if (!qs.length) return;
  const H = iaHist(), old = H.find(c => c.id === IA.conv), L = H.filter(c => c.id !== IA.conv);
  L.unshift({ id:IA.conv, at:Date.now(), title:old?.named ? old.title : qs[0].q.slice(0, 60), named:!!old?.named, pin:!!old?.pin, qs }); LS.set(iaHKey(), L.slice(0, IA_MAX_CONV)); };
iaHistHTML = function(){ const L = iaHist(), q = IA2_N(IA.hq || ""), F = L.filter(c => !q || IA2_N(c.title + " " + c.qs.map(x => x.q).join(" ")).includes(q)).sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at);
  return `<div class="ia-panel"><div class="ia-ph"><b>المحادثات السابقة</b><span class="ia-hint">على هذا الجهاز فقط، ${arCount(IA_KEEP_DAYS, "يوم")} حدًا أقصى، والأسئلة محفوظة بعد حجب البيانات الحساسة.</span></div>
    ${L.length ? `<input type="search" class="f ia2-hs" id="ia2-hs" placeholder="ابحث في المحادثات" value="${esc(IA.hq || "")}" aria-label="ابحث في المحادثات">
    <ul class="ia-hl">${F.map(c => `<li class="ia2-hi${c.pin ? " pin" : ""}">${IA.ren === c.id ? `<input class="f ia2-rn" id="ia2-rn" data-ia2rid="${esc(c.id)}" value="${esc(c.title || "")}" maxlength="60" aria-label="اسم المحادثة">` : `<button type="button" data-iaconv="${esc(c.id)}"><b>${c.pin ? IA2_IC.pin : ""}${esc(c.title || "محادثة")}</b><span>${esc(fmtTime(new Date(c.at).toISOString()))} · ${arCount(c.qs.length, "سؤال")}</span></button>`}
      <span class="ia2-ha"><button type="button" class="ia-tb" data-ia2pin="${esc(c.id)}" title="${c.pin ? "إلغاء التثبيت" : "تثبيت"}" aria-label="${c.pin ? "إلغاء التثبيت" : "تثبيت"}">${IA2_IC.pin}</button><button type="button" class="ia-tb" data-ia2ren="${esc(c.id)}" title="إعادة تسمية" aria-label="إعادة تسمية">${IA2_IC.edit}</button></span></li>`).join("")}</ul>
    ${F.length ? "" : `<p class="ia-empty">لا نتائج للبحث.</p>`}<button type="button" class="btn btn-ghost" data-iaclear>مسح السجل</button>` : `<p class="ia-empty">لا محادثات محفوظة بعد.</p>`}</div>`; };

/* التصدير: Word (مستند بجدول) وExcel (ملف xlsx حقيقي) */
/* وسما النمط مقسومان حتى لا يلتقطهما مصغّر CSS في البناء (minify.js يطابق وسوم النمط في الصفحة كلها) */
const IA2_ST = ["<sty" + "le>", "</sty" + "le>"];
function ia2Doc(a){ const T = a.table, row = r => T.cols.map(c => `<td>${esc(r[c[0]] ?? "")}</td>`).join("");
  return `<html dir="rtl" lang="ar"><head><meta charset="utf-8">${IA2_ST[0]}body{font-family:Arial,sans-serif;direction:rtl}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px 6px;text-align:right}th{background:#eee}${IA2_ST[1]}</head><body>
    <h2>${esc(a.title || "مساعد إنجاز")}</h2>${a.big != null ? `<p style="font-size:22pt"><b>${esc(a.big)}</b></p>` : ""}${(a.lines || []).map(l => `<p>${esc(l)}</p>`).join("")}
    ${T ? `<table><tr>${T.cols.map(c => `<th>${esc(c[1])}</th>`).join("")}</tr>${T.rows.map(r => `<tr>${row(r)}</tr>`).join("")}</table>` : ""}
    <p style="color:#666;font-size:9pt">المصدر: ${esc((a.src || []).map(s => s.l).join("، "))} · ${esc(ia2T())}</p></body></html>`; }
document.addEventListener("click", ev => { const t = ev.target.closest("[data-ia2stop],[data-ia2edit],[data-ia2doc],[data-ia2xls],[data-ia2pin],[data-ia2ren],[data-ia2open]"); if (!t) return; const D = t.dataset;
  if (D.ia2stop) { ev.preventDefault(); IA.stop = true; return; }
  if (D.ia2edit !== undefined) { const i = +D.ia2edit, m = IA.msgs[i]; if (!m || IA.busy) return; IA.msgs = IA.msgs.slice(0, i); IA.frame = null; iaPaint(); const q = $("#ia-q"); if (q) { q.value = m.text; q.focus(); iaGrow(); } return; }
  if (D.ia2doc) { const a = IA.msgs[+D.ia2doc]?.ans; if (a) iaDownload(`مساعد-إنجاز-${ia2T()}.doc`, "﻿" + ia2Doc(a), "application/msword"); return; }
  if (D.ia2xls) { const a = IA.msgs[+D.ia2xls]?.ans; if (!a?.table) return; (typeof loadXLSX === "function" ? loadXLSX() : Promise.reject()).then(() => {
      const ws = XLSX.utils.aoa_to_sheet([a.table.cols.map(c => c[1]), ...a.table.rows.map(r => a.table.cols.map(c => { const v = r[c[0]]; return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v ?? ""; }))]);
      const wb = XLSX.utils.book_new(); wb.Workbook = { Views:[{ RTL:true }] }; XLSX.utils.book_append_sheet(wb, ws, "النتيجة"); XLSX.writeFile(wb, `مساعد-إنجاز-${ia2T()}.xlsx`); },
      () => iaDownload(`مساعد-إنجاز-${ia2T()}.csv`, iaCSV(a.table.cols, a.table.rows), "text/csv;charset=utf-8")); return; }
  if (D.ia2pin) { const L = iaHist().map(c => c.id === D.ia2pin ? { ...c, pin:!c.pin } : c); LS.set(iaHKey(), L); return iaPaint(); }
  if (D.ia2ren) { IA.ren = D.ia2ren; iaPaint(); const n = $("#ia2-rn"); if (n) { n.focus(); n.select(); } return; }
  if (D.ia2open !== undefined) { if (iaMobile()) iaToggle(false); if (D.ia2open) return openLink("#" + D.ia2open); if (D.ia2go) go(D.ia2go); }
}, true);
document.addEventListener("input", ev => { if (ev.target.id !== "ia2-hs") return; IA.hq = ev.target.value; const pos = ev.target.selectionStart; iaPaint(); const n = $("#ia2-hs"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) { /* حقل بحث لا يدعم التحديد */ } } });
/* حفظ الاسم الجديد بـEnter أو بمغادرة الحقل، وEsc يلغي */
function ia2RenSave(el, keep){ const id = el.dataset.ia2rid, v = String(el.value || "").trim().slice(0, 60); IA.ren = null;
  if (keep && v) LS.set(iaHKey(), iaHist().map(x => x.id === id ? { ...x, title:v, named:true } : x)); iaPaint(); }
document.addEventListener("keydown", ev => { if (ev.target.id !== "ia2-rn") return; if (ev.key === "Enter") { ev.preventDefault(); ia2RenSave(ev.target, true); } else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); ia2RenSave(ev.target, false); } }, true);
document.addEventListener("focusout", ev => { if (ev.target.id === "ia2-rn" && IA.ren) ia2RenSave(ev.target, true); });

/* ======================= 6) تصميم v323.2: ترحيب أنظف وبطاقات أخف (طلب المالك) ======================= */
const IA3_CHEV = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
iaWelcome = function(c){ let snap = []; try { snap = iaSnap(); } catch (e) { logErr("ia3:snap", e); }
  const nm = String(S.me?.name || "").trim().split(/\s+/)[0], hr = +new Date().toLocaleString("en-US", { hour:"numeric", hour12:false, timeZone:"Asia/Kuwait" });
  const hi = hr < 12 ? "صباح الخير" : "مساء الخير", page = c.title || "الرئيسية";
  const sug = [...new Set([...iaSuggest(c).filter(s => !/^صغ خطاب شكر/.test(s)).slice(0, 3), "كم عدد الكتب؟", "ملخص الوضع"])].slice(0, 5);
  return `<div class="ia3-hello">
    <div class="ia3-hero">${IA_LOGO}<div><h3>${esc(hi + (nm ? "، " + nm : ""))}</h3><p>اسألني عن أي شيء في إنجاز، وأجيبك من بياناتك مباشرة.</p></div></div>
    ${snap.length ? `<div class="ia3-snap" role="list">${snap.map(x => `<button type="button" role="listitem" class="ia3-st${x.n ? " ia3-" + esc(x.tone) : " ia3-zero"}" data-iasug="${esc(x.q)}"><i aria-hidden="true"></i><b>${esc(x.n)}</b><span>${esc(x.k)}</span></button>`).join("")}</div>` : ""}
    <section class="ia3-sec"><h4>ابدأ بسؤال · ${esc(page)}</h4><div class="ia3-sug">${sug.map(s => `<button type="button" data-iasug="${esc(s)}"><span>${esc(s)}</span>${IA3_CHEV}</button>`).join("")}</div></section>
    <details class="ia-all"><summary>كل ما أستطيع مساعدتك فيه</summary><div class="ia-gw">${iaGroups().map(g => `<section class="ia-grp"><h5><svg aria-hidden="true"><use href="#${esc(g.ic)}"/></svg>${esc(g.t)}</h5><ul>${g.q.map(s => `<li><button type="button" data-iasug="${esc(s)}">${esc(s)}</button></li>`).join("")}</ul></section>`).join("")}</div></details></div>`; };
