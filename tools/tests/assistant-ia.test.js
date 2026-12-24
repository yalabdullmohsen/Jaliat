// v290: «مساعد إنجاز» الموحد: محرك النوايا والتوجيه، تحليل الأشهر، مرشح الحساسية، الحسابات، CSV، بحث المعرفة.
// بيانات اصطناعية فقط (أرقام مدنية بتاريخ غير صالح، آيبانات وهمية).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "../../src/modules/add290.js"), "utf8");
const pure = src.slice(src.indexOf("/*IA-PURE*/"), src.indexOf("/*IA-PURE-END*/"));
const M = new Function(pure + "; const iaConcepts = iaConcepts0; return { iaNorm, iaStem, iaRoute, iaMonths, iaMonRange, iaRedact, iaRenew:iaRenew0, iaConflicts, iaDist, iaKhRank, iaMonthStats, iaCompare, iaMissing, iaCSV, iaKbSections, iaKbSearch, iaSnippet, IA_INTENTS };")();
const T0 = "2026-12-10";
const R = q => M.iaRoute(q, { today:T0 });

test("الأسئلة الإلزامية الإحدى عشرة تصل إلى أداتها الداخلية", () => {
  const cases = [
    ["شنو المطلوب مني اليوم", "today"], ["الأنشطة التي تحتاج تجديدًا", "renew"], ["التصاريح المتأخرة", "permits_late"],
    ["تعارض الأنشطة", "conflicts"], ["ترتيب الخطباء بعدد الخطب", "kh_rank"], ["توزيع الأنشطة على الجاليات", "dist"],
    ["تقرير شهري", "month"], ["مقارنة شهرين: نوفمبر وأكتوبر", "compare"], ["المعاملات التي تحتاج رئيس القسم", "head_wait"],
    ["نواقص كشف المكافآت", "reward_gaps"], ["البيانات الناقصة", "missing"]];
  for (const [q, id] of cases) { const r = R(q); assert.equal(r.route, "data", q); assert.equal(r.intent, id, q); }
});
test("اللهجة الكويتية والصيغ البديلة", () => {
  assert.equal(R("وش علي اليوم؟").intent, "today");
  assert.equal(R("شنو لازم اسوي الحين").intent, "today");
  assert.equal(R("وين التعارضات؟").intent, "conflicts");
  assert.equal(R("مين اكثر خطيب خطب هالشهر").intent, "kh_rank");
  assert.equal(R("شكثر نشاط لكل جالية").intent, "dist");
  assert.equal(R("الدروس اللي قربت تخلص").intent, "renew");
  assert.equal(R("تصاريح منتهية").intent, "permits_late");
  assert.equal(R("قارن نوفمبر باكتوبر").intent, "compare");
  assert.equal(R("نوفمبر واكتوبر وش الفرق").intent, "compare");
  assert.equal(R("شنو البيانات الناقصه بالأنشطة").intent, "missing");
  assert.equal(R("كشف المكافآت شنو ناقصه").intent, "reward_gaps");
});
test("التوجيه إلى Copilot والمعرفة والمسودات", () => {
  assert.equal(R("صغ خطاب شكر لمنسق الجالية").route, "copilot");
  assert.equal(R("ترجم هذا النص للإنجليزية").route, "copilot");
  assert.equal(R("لخص لي هذا التعميم").route, "copilot");
  assert.equal(R("كيف أصدر تصريح درس؟").route, "kb");
  assert.equal(R("ما المهلة للرد على طلب المنسق").route, "kb");
  assert.deepEqual([R("ذكرني باجر أراجع الكتاب").route, R("ذكرني باجر أراجع الكتاب").intent], ["draft", "reminder"]);
  assert.equal(R("أنشئ مهمة مراجعة موافقات الجالية الفلبينية").intent, "task");
  assert.equal(R("اسند مهمة متابعة التصاريح").intent, "assign");
  assert.equal(R("جهز تقرير الشهر").route, "draft");
  assert.equal(R("").route, "help");
  assert.equal(R("شيء غريب بلا معنى").intent, "fallback");
});
test("أسئلة مراسلات وثيقة (دوال B12) لا تتداخل مع غيرها", () => {
  assert.equal(R("شنو وصل من وثيقة اليوم؟").intent, "wq_today");
  assert.equal(R("الكتب اللي ما انرد عليها").intent, "wq_unanswered");
  assert.equal(R("طلباتنا بلا رد").intent, "wq_unanswered");
  assert.equal(R("الكتب المتأخرة").intent, "wq_overdue");
  assert.equal(R("الردود اللي تطلب استكمال").intent, "wq_needs");
  assert.equal(R("الموافقات اللي تنتهي قريب").intent, "wq_expiring");
  assert.equal(R("شنو شروط هذه الموافقة؟").intent, "wq_cond");
  assert.equal(R("التصاريح المتأخرة").intent, "permits_late", "التصاريح ليست مراسلات");
  assert.equal(R("الأنشطة اللي قربت تخلص").intent, "renew", "تجديد الأنشطة ليس موافقات وثيقة");
  assert.equal(R("شنو المطلوب مني اليوم").intent, "today");
});
test("التطبيع: تشكيل وهمزات وأرقام هندية", () => {
  assert.equal(M.iaNorm("الأنشِطَةُ ٢٠٢٦"), "الانشطه 2026");
  assert.equal(M.iaStem("للأنشطة"), M.iaStem("انشطه"));
});
test("الأشهر: أسماء وهذا الشهر والماضي والصيغة الرقمية", () => {
  assert.deepEqual(M.iaMonths("تقرير هذا الشهر", T0), [{ y:2026, m:11 }]);
  assert.deepEqual(M.iaMonths("الشهر اللي فات", T0), [{ y:2026, m:10 }]);
  assert.deepEqual(M.iaMonths("قارن نوفمبر بأكتوبر", T0), [{ y:2026, m:10 }, { y:2026, m:9 }]);
  assert.deepEqual(M.iaMonths("2026-03 و 4/2025", T0), [{ y:2026, m:2 }, { y:2025, m:3 }]);
  assert.deepEqual(M.iaMonths("يناير", "2026-03-01"), [{ y:2026, m:0 }]);
  assert.deepEqual(M.iaMonths("ديسمبر", "2026-03-01"), [{ y:2025, m:11 }], "شهر لم يأتِ بعد ⇒ السنة السابقة");
  assert.deepEqual(M.iaMonRange({ y:2026, m:1 }), ["2026-02-01", "2026-02-28"]);
});
test("مرشح الحساسية: رقم مدني وآيبان وهاتف وبريد ومبلغ وأسماء", () => {
  const s = "المستفيد 299999999990 آيبانه KW81CBKU0000000000001234560101 هاتفه 99887766 أو +965 5123 4567 بريده a.b@example.com والمبلغ 120.500 د.ك أو 75 دينار";
  const r = M.iaRedact(s, {});
  for (const bad of ["299999999990", "KW81CBKU", "99887766", "5123", "a.b@example.com", "120.500", "75 دينار"]) assert.ok(!r.text.includes(bad), bad + " ⇒ " + r.text);
  for (const h of ["رقم مدني", "آيبان", "هاتف", "بريد", "مبلغ"]) assert.ok(r.hits.includes(h), h);
  const n = M.iaRedact("راجع الشيخ محمد عبدالله في مسجد النور، والخطيب أحمد سالم الكندري، وفاطمة علي حسن", { names:["فاطمة علي حسن"] });
  assert.ok(!/محمد عبدالله|أحمد سالم|فاطمة علي حسن/.test(n.text), n.text);
  assert.match(n.text, /الشيخ \[اسم\] في مسجد النور/);
  assert.ok(n.hits.includes("اسم شخص"));
  assert.equal(M.iaRedact("ما عدد الأنشطة في ديسمبر 2026؟", {}).text, "ما عدد الأنشطة في ديسمبر 2026؟", "السنة ليست بيانات حساسة");
  assert.match(M.iaRedact("المبلغ 120.500 د.ك", { fin:true }).text, /120\.500/, "المبلغ يبقى لصاحب الصلاحية المالية");
  assert.match(M.iaRedact("رقم النشاط 45 والكتاب 2611-7001", {}).text, /45.*2611-7001/, "أرقام المعاملات ليست هواتف");
});
const E = [
  { id:"a1", n:1, type:"درس", comm:"الفلبينية", st:"جارٍ", live:true, start:"2026-10-01", end:"2026-12-20", status:"", cf:[], issues:[] },
  { id:"a2", n:2, type:"درس", comm:"الفلبينية", st:"ينتهي قريباً", live:true, start:"2026-09-01", end:"2026-12-12", status:"", cf:[], issues:[{ t:"ناقص: المسجد" }] },
  { id:"a3", n:3, type:"محاضرة", comm:"الهندية", st:"جارٍ", live:true, start:"2026-11-05", end:"2027-03-01", status:"", cf:[], issues:[] },
  { id:"a4", n:4, type:"دورة", comm:"الهندية", st:"منتهٍ", live:true, start:"2026-08-01", end:"2026-11-15", status:"", cf:[], issues:[{ t:"ناقص: المحاضر" }] },
  { id:"a5", n:5, type:"درس", comm:"", st:"قادم", live:true, start:"2027-01-01", end:"2027-02-01", status:"ملغى", cf:[], issues:[] }];
E[0].cf.push({ o:E[2], k:"mosque" }); E[2].cf.push({ o:E[0], k:"mosque" });
test("الحسابات: التجديد والتعارض والتوزيع والنواقص", () => {
  assert.deepEqual(M.iaRenew(E, T0, 30).map(e => [e.id, e.left]), [["a2", 2], ["a1", 10]]);
  assert.equal(M.iaConflicts(E).length, 1, "التعارض يُعدّ مرة واحدة للزوج");
  const D = M.iaDist(E); assert.deepEqual(D.map(r => [r.comm, r.n]), [["الفلبينية", 2], ["الهندية", 1], ["بلا جالية", 1]]); assert.equal(D[0].pct, 50);
  assert.deepEqual(M.iaMissing(E).map(e => [e.id, e.miss]), [["a2", "المسجد"], ["a4", "المحاضر"]]);
});
test("ترتيب الخطباء: الأساسي والاحتياط والبديل، و«لم تُلقَ» لا تُحسب، وتصفية الشهر", () => {
  const K = { k1:{ pri:"خطيب أ", bak:"خطيب ب", mosque:"م1" }, k2:{ pri:"خطيب ب", mosque:"م2" } };
  const rows = [{ fri:"2026-11-06", kh_id:"k1", who:"pri" }, { fri:"2026-11-13", kh_id:"k1", who:"bak" }, { fri:"2026-11-13", kh_id:"k2", who:"pri" },
    { fri:"2026-11-20", kh_id:"k2", who:"none" }, { fri:"2026-11-27", kh_id:"k2", who:"other", name:"بديل ج" }, { fri:"2026-12-04", kh_id:"k1", who:"pri" }];
  const L = M.iaKhRank(rows, id => K[id], "2026-11-01", "2026-11-30");
  assert.deepEqual(L.map(x => [x.name, x.n, x.mos]), [["خطيب ب", 2, 2], ["بديل ج", 1, 1], ["خطيب أ", 1, 1]]);
  assert.equal(M.iaKhRank(rows, id => K[id]).find(x => x.name === "خطيب أ").n, 2);
});
test("التقرير الشهري والمقارنة", () => {
  const D = { E, permits:[{ issued_at:"2026-11-03T10:00:00Z" }, { issued_at:"2026-12-01" }], reqs:[{ created_at:"2026-11-20T08:00:00Z" }], tasks:[{ created_at:"2026-11-02", done_at:"2026-11-09" }], sermons:[{ fri:"2026-11-06", who:"pri" }, { fri:"2026-11-13", who:"none" }] };
  const nov = M.iaMonthStats(D, { y:2026, m:10 }), oct = M.iaMonthStats(D, { y:2026, m:9 });
  const g = (L, k) => L.find(x => x.k === k).n;
  assert.equal(g(nov, "act_run"), 4, "الملغى لا يُحسب"); assert.equal(g(nov, "act_new"), 1); assert.equal(g(nov, "pm_new"), 1); assert.equal(g(nov, "serm"), 1); assert.equal(g(nov, "tk_done"), 1);
  const C = M.iaCompare(nov, oct), a = C.find(x => x.k === "act_end");
  assert.deepEqual([a.a, a.b, a.d], [1, 0, 1]); assert.equal(a.pct, null, "لا نسبة تغير من صفر");
  assert.ok(!M.iaMonthStats({ ...D, sermons:null }, { y:2026, m:10 }).some(x => x.k === "serm"), "بلا سجل خطب لا يُختلق مؤشر");
});
test("CSV: BOM للعربية وحماية من حقن الصيغ", () => {
  const c = M.iaCSV([["a","الاسم"],["b","القيمة"]], [{ a:"=HYPERLINK(1)", b:'قال "نعم", ثم' }, { a:"-2+3", b:5 }]);
  assert.ok(c.startsWith("﻿")); assert.match(c, /'=HYPERLINK/); assert.match(c, /"قال ""نعم"", ثم"/); assert.match(c, /'-2\+3/);
});
test("بحث المعرفة: الأقسام والترتيب والمقتطف", () => {
  const files = [{ name:"03-خطوات-الإجراءات.txt", text:"# خطوات\n## إصدار التصريح\nبعد تسجيل الموافقة يُصدر التصريح من صفحة التصاريح.\n## تجديد الموافقة\nيُرفع طلب التجديد قبل انتهاء الموافقة بثلاثين يومًا." },
    { name:"02-قواعد-المهل-الاسترشادية.txt", text:"## الرد على طلب المنسق\nالمهلة ثلاثة أيام عمل من تاريخ الورود." }];
  const S = M.iaKbSections(files); assert.equal(S.length, 3);
  assert.equal(M.iaKbSearch(S, "كيف أصدر التصريح؟")[0].title, "إصدار التصريح");
  assert.equal(M.iaKbSearch(S, "مهلة الرد على طلب المنسق")[0].file, "02-قواعد-المهل-الاسترشادية.txt");
  assert.deepEqual(M.iaKbSearch(S, "رحلات الطيران"), []);
  assert.match(M.iaSnippet(S[1].text, "التجديد"), /طلب التجديد/);
});

test("v669: صيغة الأسئلة المقترحة بالفصحى تُفهم كالعامية", () => {
  for (const [q, i] of [["ما المطلوب مني اليوم؟", "today"], ["ما التعارضات؟", "conflicts"], ["ماذا وصل من وثيقة اليوم؟", "wq_today"], ["الكتب التي لم يُرد عليها", "wq_unanswered"], ["الموافقات التي تنتهي قريبًا", "wq_expiring"]]) assert.equal(R(q).intent, i, q);
});
