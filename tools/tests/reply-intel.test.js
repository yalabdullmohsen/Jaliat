// v314 (reply-intel): حكم نتيجة الرد لكل كتاب صادر. الحالات مأخوذة من عيّنة الإنتاج (10/12/2026) بنصوص مختصرة مُعادة الصياغة،
// بلا أسماء ولا أرقام حقيقية. المصادر بالترتيب: الإجراءات، نص الرد، مرفق الرد، الكتب المضمّنة. التشابه وحده لا يُبنى عليه حكم.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", "..");
const P = require(path.join(ROOT, "src/modules/add314.js"));
const SRC = f => fs.readFileSync(path.join(ROOT, "src/modules", f), "utf8");
const TODAY = "2026-12-10";
/* مسار إجراءات بصيغة وثيقة: «الحالة من إلى التأشيرة التاريخ الملاحظة» */
const trail = (...notes) => notes.map((n, i) => `قيد المعالجة موظف${i} موظف${i + 1} لعمل اللازم 2026/11/0${i + 1} 10:1${i} ${n}`).join(" | ") + " | إلغاء تأكيد";
const trailOld = (...notes) => "الحالةمنإلىالتأشيرةالتاريخملاحظات المستندالقراءة " + notes.map((n, i) => `قيد المعالجة\n موظف${i}\n موظف${i + 1}\n لعمل اللازم\n 2026/08/0${i + 1} 09:0${i}\n ${n || "—"}`).join("\n ") + "\n إلغاء\n تأكيد";
const out = (no, extra) => ({ id:"o" + no, no, doc_date:"01/11/2026", dir:"out", kind:"طلب", actions:"", body:"نرجو التكرم بالموافقة والإيعاز", ...extra });
const rep = (id, no, extra) => ({ id, no, doc_date:"05/11/2026", dir:"in", kind:"رد", refs:[], body:"", att_text:"", ...extra });
const judge = (o, ...others) => P.wriOutcome(o, P.wriIndex([o, ...others]), TODAY);

test("الإجراءات: تقرأ الملاحظات بصيغتي وثيقة القديمة والجديدة وتهمل التوجيه والتأشيرات", () => {
  assert.deepEqual(P.wriNotes(trail("لا مانع من التجديد", "", "يرجى التوجيه إلى إدارة أخرى")), ["لا مانع من التجديد", "يرجى التوجيه إلى إدارة أخرى"]);
  assert.deepEqual(P.wriNotes(trailOld("", "لا يوجد تعارض", "")), ["لا يوجد تعارض"]);
  assert.deepEqual(P.wriNotes(""), []);
});

test("رقم الكتاب بأي ترتيب وبأي شرطة", () => {
  assert.equal(P.wriKey("2607-4725"), P.wriKey("4725-2607"));
  assert.ok(P.wriNos("كتابكم الوارد بوثيقة رقم4725 – 2607 بشأن").has(P.wriKey("2607-4725")));
  assert.ok(P.wriNos("رقم ( 4798 - 2611)").has(P.wriKey("2611-4798")));
  assert.equal(P.wriNos("بتاريخ 2026/10/30").size, 0);
});

test("لم يصل الرد: بلا ملاحظة حاسمة وبلا رد، مع عدد الأيام", () => {
  const r = judge(out("2610-0001", { actions:trail("", "يرجى التوجيه إلى مدير الإدارة") }));
  assert.equal(r.k, "none"); assert.equal(r.label, "لم يصل الرد (منذ 39 يومًا)"); assert.equal(r.cls, "warn");
  assert.equal(judge(out("2610-0002", { doc_date:"09/12/2026" })).label, "لم يصل الرد (منذ يوم)");
});

test("موافقة في الإجراءات فقط، بصيغ كان المنطق السابق يفوّتها", () => {
  for (const n of ["لا مانع من إقامة المحاضرة", "لا يمنع من التجديد لايوجد تعارض", "لايوجد تعارض وتم إبلاغ الإمام", "تم الرد على الكتاب من قبل بالموافقة",
    "يرجى ابلاغ المنسق بالموافقة على هذا الكتاب", "بفيدكم بالموافقة حيث لا يوجد تعارض", "تمت الموافقة على الدرس لعدم وجود تعارض", "لا مانع، علمًا بأن التصريح صالح ستة أشهر"]) {
    const r = judge(out("2610-0003", { actions:trail(n) })); assert.equal(r.k, "ok", n); assert.equal(r.src, "actions"); }
});

test("موافقة مشروطة: الشرط يظهر بنصه", () => {
  const r = judge(out("2610-0004", { actions:trail("لا مانع من إقامة الدروس لمدة ستة أشهر مع ضرورة الالتزام بآداب المسجد") }));
  assert.equal(r.k, "cond"); assert.match(r.label, /^موافقة مشروطة: مع ضرورة الالتزام بآداب المسجد/);
});

test("موافقة جزئية: استثناء أو تعارض في مسجد أو مسجد غير موجود، ولو جاءت بعدها موافقة عامة", () => {
  const cases = [["لا مانع من الدروس، عدا الدرس بعد صلاة العشاء", /عدا الدرس بعد صلاة العشاء/], ["مسجد النور يوجد تعارض ولايوجد مانع في مسجد الهدى", /مسجد النور يوجد تعارض/],
    ["وجود تعارض مع مسجد النور ولايوجد تعارض مع المساجد الأخرى", /وجود تعارض مع مسجد النور/], ["مسجد النور لا يوجد تعارض، مسجد الهدى يسمح الجمعة فقط", /يسمح الجمعة فقط/]];
  for (const [n, q] of cases) { const r = judge(out("2610-0005", { actions:trail(n) })); assert.equal(r.k, "part", n); assert.match(r.label, q); assert.equal(r.cls, "warn"); }
  const r = judge(out("2610-0006", { actions:trail("مسجد الأمل غير موجود ولايوجد تعارض مع بقية المساجد", "لا مانع لمدة سنة مع مراعاة الميثاق") }));
  assert.equal(r.k, "part"); assert.match(r.label, /مسجد الأمل غير موجود/);
});

test("اعتذار/رفض بسببه، وطلب استكمال، وطلب تعديل", () => {
  const no = [["نحيطكم علماً بتعذر تنفيذ الطلب حيث أن الأنشطة متوقفة", /بتعذر تنفيذ الطلب/], ["الخطب تخص سنة مالية سابقة ولا يوجد رصيد", /لا يوجد رصيد/], ["نرفض الدرس لوجود تعارض", /نرفض الدرس/],
    ["نعتذر عن تخصيص المسجد لوجود مساجد بنفس اللغة", /نعتذر عن تخصيص المسجد/]];
  for (const [n, q] of no) { const r = judge(out("2610-0007", { actions:trail(n) })); assert.equal(r.k, "no", n); assert.match(r.label, /^اعتذار\/رفض: /); assert.match(r.label, q); }
  /* الرفض يبقى ولو تلته تعليمات */
  assert.equal(judge(out("2610-0008", { actions:trail("نحيطكم بتعذر تنفيذ الطلب", "يرجى إعادة مخاطبة إدارة أخرى") })).k, "no");
  for (const n of ["يرجي ارفاق موافقه السيد الوكيل علي حجز المسرح", "يرجى مخاطبة السيد الوكيل بشأن الإفطار", "يرجى اخطار الإدارة بان يتم المخاطبات عن طريق ادارة أخرى"])
    assert.equal(judge(out("2610-0009", { actions:trail(n) })).k, "more", n);
  assert.equal(judge(out("2610-0010", { actions:trail("لايوجد مسجد بهذا الأسم في المنطقة") })).k, "edit");
});

test("رد مرتبط برقم فرعي أو بالرقم في نص الرد (بشرطة طويلة) أو في المرفق: ربط موثوق", () => {
  const o = out("2611-0011");
  let r = judge(o, rep("r1", "2611-0011-02", { body:"نفيدكم بأنه لا مانع من تجديد الدروس بشرط التنسيق مع إمام المسجد" }));
  assert.equal(r.k, "cond"); assert.equal(r.how, "sub"); assert.equal(r.reply.id, "r1"); assert.equal(r.src, "body");
  r = judge(out("2607-0012"), rep("r2", "2607-9000", { parent:"o2607-0012", parent_by:"match", body:"إلى كتابكم الوارد بوثيقة رقم0012 – 2607 … ليس لديها مانع بالموافقة مع ضرورة الالتزام بالتعليمات" }));
  assert.equal(r.how, "body"); assert.equal(r.k, "cond");
  /* نص الرد غلاف فقط والقرار في المرفق */
  r = judge(out("2605-0013"), rep("r3", "2605-9001", { refs:["0013-2605"], body:"مرفق لكم نسخة من الكتاب للتفضل بالاطلاع", att_text:"نحيطكم بأن الإدارة ليس لديهاامانع للسماح بتجديد الدروس مع ضرورة الاهتمام بآداب المسجد" }));
  assert.equal(r.k, "cond"); assert.equal(r.src, "att"); assert.equal(r.how, "ref");
  r = judge(out("2609-0014"), rep("r4", "2610-9002", { parent:"o2609-0014", parent_by:"match", body:"تمت الموافقة على حجز المسرح", att_text:"مرجع كتابكم 2609-0014" }));
  assert.equal(r.how, "att"); assert.equal(r.k, "ok");
});

test("الربط بالتشابه وحده: «رد محتمل… بحاجة لمراجعة» ولا يُحكم بنصه", () => {
  const r = judge(out("2601-0015"), rep("r5", "2601-9003", { parent:"o2601-0015", parent_by:"match", body:"نعتذر لعدم إمكانية حجز القاعة" }));
  assert.equal(r.k, "weak"); assert.equal(r.review, true); assert.equal(r.reply, null); assert.equal(r.cand.id, "r5");
});

test("عدة ردود: الأحدث الحاسم يغلب، والتحويل لجهة أخرى ليس حكمًا", () => {
  const o = out("2611-0016");
  const r = judge(o, rep("r6", "2611-0016-02", { body:"يرجى التكرم بالموافقة على حجز المسرح للنشاط" }), rep("r7", "2611-0016-03", { doc_date:"08/11/2026", body:"نحيطكم علماً بأن تاريخ الحجز متاح، ويرجى التنبيه على الجهة بضرورة الالتزام بشروط الحجز" }));
  assert.equal(r.k, "cond"); assert.equal(r.reply.id, "r7");
  assert.equal(judge(out("2611-0017"), rep("r8", "2611-0017-02", { body:"يرجى التكرم بالموافقة على الطلب" })).k, "unclear");
});

test("رد موثوق بلا عبارة حكم: «وصل رد غير واضح»؛ وتعارض الإجراءات مع نص الرد: غير واضح", () => {
  assert.equal(judge(out("2611-0018"), rep("r9", "2611-0018-02", { body:"ردًا على كتاب الإدارة بشأن تجديد الدروس وفقًا للجدول الآتي" })).label, "وصل رد غير واضح: بحاجة لمراجعة");
  const r = judge(out("2611-0019", { actions:trail("لا مانع من التجديد") }), rep("r10", "2611-0019-02", { body:"نفيدكم بعدم موافقة الإدارة على طلبكم" }));
  assert.equal(r.k, "unclear"); assert.match(r.why, /الإجراءات/);
});

test("رد الإدارة يكمّل موافقة الإجراءات بشرطها؛ والقرار من كتاب مضمّن عند غياب الحكم", () => {
  let r = judge(out("2611-0020", { actions:trail("لا مانع") }), rep("r11", "2611-0020-02", { body:"لا مانع من إقامة الدروس على أن لا تزيد المدة عن نصف ساعة" }));
  assert.equal(r.k, "cond"); assert.match(r.label, /على أن لا تزيد/);
  const inner = rep("r13", "2611-9100", { body:"نعتذر عن الطلب لعدم جاهزية القاعة" });
  r = judge(out("2611-0021"), rep("r12", "2611-0021-02", { body:"نرفق لكم الكتاب المشار إليه", links:["r13"] }), inner);
  assert.equal(r.k, "no"); assert.equal(r.src, "linked");
});

test("رد أقدم من كتابنا لا يُعدّ ردًا عليه ولو ذكر رقمه", () => {
  const r = judge(out("2611-0022", { doc_date:"10/11/2026" }), rep("r14", "2611-9200", { doc_date:"01/11/2026", body:"بالإشارة إلى 2611-0022 لا مانع" }));
  assert.equal(r.k, "none");
});

test("الواجهة: العرض من wqStateView، ومسار الموافقات لا يكسب اعتمادًا جديدًا (تخفيف فقط)", () => {
  const s = SRC("add314.js"), a17 = SRC("add17.js"), a39 = SRC("add39.js");
  assert.match(a17, /function wqStateView\(w, reply\)\{ return wqState\(w, reply\); \}/);
  assert.match(a17, /\[st, sc, r\] = wqStateView\(w, reply\)/);
  assert.match(a39, /v:wqStateView\(w, reply\)/);
  assert.doesNotMatch(a39, /wqRes\(r\) === "ok" \? "تمت الموافقة"/, "شارة كتب القاعات من الحكم الموحّد");
  /* wqState: لا يحوّل أي حالة إلى ok؛ يخفّف ok إلى «بحاجة لمراجعة» فقط */
  assert.match(s, /wqState = function\(w, reply\)\{ const r = _wqState314\.apply\(this, arguments\); if \(r\[1\] !== "ok"/);
  assert.doesNotMatch(s.split("/*WRI-PURE-END*/")[1], /sb\.(?:from|rpc)\(/, "لا كتابة ولا استدعاء خادم");
  assert.doesNotMatch(s, /upsert/);
});
