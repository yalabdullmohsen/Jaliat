// v318 (notif-smart): ذكاء تنبيهات الجرس — الأولوية والتجميع ومنع الضجيج وتنبيهات وثيقة الدقيقة.
// الدوال النقية في add318 بين /*ALX-PURE*/ و/*ALX-PURE-END*/ بلا اعتماد على window أو S.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const js = fs.readFileSync(path.join(ROOT, "src/modules/add318.js"), "utf8");
const pure = js.slice(js.indexOf("/*ALX-PURE*/"), js.indexOf("/*ALX-PURE-END*/"));
const { alxCat, alxTier, alxWeight, alxDedupe, alxSort, alxReply } =
  new Function(pure + "; return { alxCat, alxTier, alxWeight, alxDedupe, alxSort, alxReply };")();
const ar = (n, u) => n + " " + u;   // بديل مبسّط عن arCount (يتجاهل خيار الوصف)

test("التصنيف: كل تنبيه يأخذ تصنيفه الموحّد من بوابته ونصه", () => {
  assert.equal(alxCat({ k:"warn", t:"3 موافقات تنتهي خلال 14 يومًا", go:"docs" }), "approval_expiring");
  assert.equal(alxCat({ k:"warn", t:"3 موافقات تنتهي خلال 14 يومًا ولها أنشطة سارية", go:"docs" }), "approval_expiring");
  assert.equal(alxCat({ k:"bad", t:"2 تعارض في الأنشطة الجارية", go:"acts" }), "conflict");
  assert.equal(alxCat({ k:"bad", t:"3 مساجد بتعارض متكرر", go:"acts" }), "conflict_repeat");
  assert.equal(alxCat({ k:"gold", t:"5 طلبات واردة جديدة", go:"inbox" }), "request_new");
  assert.equal(alxCat({ k:"gold", t:"مهمتان مفتوحتان عليك", go:"tasks" }), "tasks_mine");
  assert.equal(alxCat({ k:"ok", t:"6 أنشطة اليوم", go:"weekly" }), "acts_today");
  assert.equal(alxCat({ k:"ok", t:"حجزان اليوم", go:"halls" }), "booking_today");
  assert.equal(alxCat({ k:"warn", t:"حجز مبدئي يحتاج تأكيد هذا الأسبوع", go:"halls" }), "booking_tent");
});

test("الدرجة: عاجل/يحتاج إجراء/للعلم، وتجاوز الانتظار عاجل مهما كان لونه", () => {
  assert.equal(alxTier({ k:"bad" }), "urgent");
  assert.equal(alxTier({ k:"warn" }), "action");
  assert.equal(alxTier({ k:"gold" }), "action");
  assert.equal(alxTier({ k:"ok" }), "info");
  // تجاوز مدة الانتظار يُرفع للعاجل حتى لو جاء بلون أدنى
  assert.equal(alxTier({ k:"warn", t:"3 كتب صادرة تجاوز مدة الانتظار", go:"watheqa" }), "urgent");
});

test("الدمج: التنبيهان المتطابقان للموافقات المنتهية يصيران واحدًا ويبقى الأغنى", () => {
  const poor = { k:"warn", t:"3 موافقات تنتهي خلال 14 يومًا", go:"docs" };
  const rich = { k:"warn", t:"3 موافقات تنتهي خلال 14 يومًا ولها أنشطة سارية", s:"د-10، د-11", go:"docs" };
  const r = alxDedupe([poor, rich]);
  assert.equal(r.length, 1);
  assert.equal(r[0], rich, "يبقى التنبيه الأغنى شرحًا");
  // التعارض والتعارض المتكرر لا يُدمجان لأنهما تصنيفان مختلفان
  assert.equal(alxDedupe([{ k:"bad", t:"2 تعارض", go:"acts" }, { k:"bad", t:"3 مساجد بتعارض متكرر", go:"acts" }]).length, 2);
});

test("الفرز: العاجل أولًا ثم يحتاج إجراء ثم للعلم، والأدق داخل الدرجة أولًا", () => {
  const L = [
    { k:"ok", t:"6 أنشطة اليوم", go:"weekly" },
    { k:"gold", t:"5 طلبات واردة جديدة", go:"inbox" },
    { k:"bad", t:"2 تعارض في الأنشطة", go:"acts" },
    { k:"warn", t:"3 موافقات تنتهي خلال 14 يومًا", go:"docs" },
  ];
  const sorted = alxSort(L);
  assert.deepEqual(sorted.map(alxTier), ["urgent", "action", "action", "info"]);
  // داخل «يحتاج إجراء»: الموافقات المنتهية (وزن 84) قبل الطلبات الواردة (وزن 80)
  assert.deepEqual(sorted.map(alxCat), ["conflict", "approval_expiring", "request_new", "acts_today"]);
});

test("منع الضجيج: ما أوقف الموظف نوعه (notif_prefs.off) لا يظهر", () => {
  const L = [
    { k:"gold", t:"5 طلبات واردة جديدة", go:"inbox" },
    { k:"warn", t:"موافقة تنتهي خلال 7 أيام", go:"docs" },
    { k:"ok", t:"6 أنشطة اليوم", go:"weekly" },
  ];
  const off = new Set(["doc_expiring"]);          // أوقف تنبيه الموافقات المنتهية
  const r = alxSort(L, off);
  assert.ok(!r.some(a => alxCat(a) === "approval_expiring"), "الموافقات المنتهية مكتومة");
  assert.equal(r.length, 2);
  // «أنشطة اليوم» بلا مفتاح تفضيل فلا يُكتم أبدًا
  assert.ok(alxSort(L, new Set(["acts_today"])).some(a => alxCat(a) === "acts_today"));
});

test("تنبيهات وثيقة الدقيقة: تجاوز الانتظار والرد الذي يحتاج إجراءً والمراجعة، وبلا تنبيه لما عولج", () => {
  const an = [
    { dir:"out", status:"no_reply", overdue:true },                    // تجاوز مدة الانتظار
    { dir:"out", status:"no_reply", overdue:false },                   // ما زال ضمن المهلة: لا تنبيه
    { dir:"out", status:"approved_conditional", registered:false },    // موافقة مشروطة تحتاج تسجيلًا
    { dir:"out", status:"approved_partial", registered:false },        // موافقة جزئية
    { dir:"out", status:"approved_full", registered:true },            // عولج: سُجّل، لا تنبيه
    { dir:"out", status:"needs_review", review:true, registered:false },// يحتاج مراجعة
    { dir:"in", status:"approved_conditional", registered:false },     // وارد لا صادر: يُتجاوز
  ];
  const out = alxReply(an, { canWrite:true, ar });
  const byCat = out.map(alxCat);
  assert.ok(byCat.includes("wq_overdue"), "كتاب تجاوز مدة الانتظار");
  assert.ok(byCat.includes("wq_reply_action"), "رد يحتاج إجراء");
  assert.ok(byCat.includes("wq_review"), "رد يحتاج مراجعة");
  assert.match(out.find(a => alxCat(a) === "wq_overdue").t, /^1 كتاب/);
  assert.match(out.find(a => alxCat(a) === "wq_reply_action").t, /^2 رد/, "المشروطة والجزئية فقط (عولجت الكاملة)");
  // عرض واقتراح فقط: الدرجات صحيحة، والعاجل للتجاوز
  assert.equal(alxTier(out.find(a => alxCat(a) === "wq_overdue")), "urgent");
  // بلا صلاحية كتابة: لا تنبيهات وثيقة إطلاقًا
  assert.deepEqual(alxReply(an, { canWrite:false, ar }), []);
});

test("الوحدة: طبقة أخيرة على alerts() بلا كتابة ولا اعتماد تلقائي ولا مساس بالصلاحيات/الإقلاع", () => {
  assert.match(js, /const _alerts318 = alerts;[\s\S]*?alerts = function/);
  assert.match(js, /rxOf/, "يقرأ محرك فهم المراسلات");
  assert.doesNotMatch(js, /sb\s*\.\s*(from|rpc|functions|storage)/, "لا كتابة ولا جلب من القاعدة");
  assert.doesNotMatch(js, /\.(insert|update|upsert|delete)\s*\(/, "لا كتابة في الجداول");
  assert.doesNotMatch(js, /docBy\[[^\]]*\]\s*=|S\.(canWrite|role|admin)\s*=/, "لا تعديل للصلاحيات");
  assert.doesNotMatch(js, /hookOn\(\s*["']boot|afterRender\s*=/, "لا مساس بتسلسل الإقلاع");
});
