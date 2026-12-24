// v315 (engine-v2): محرك فهم المراسلات. نصوص مُعادة الصياغة بلا أسماء حقيقية ولا أرقام كتب حقيقية.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), cp = require("node:child_process"), os = require("node:os");
const ROOT = path.join(__dirname, "..", "..");
const E = require(path.join(ROOT, "src/modules/add316.js"));
const SRC = fs.readFileSync(path.join(ROOT, "src/modules/add316.js"), "utf8");
const TODAY = "2026-12-10";
/* مسار إجراءات حقيقي الشكل: الصف الأول صف الإنشاء من جهتنا */
const trail = (...rows) => "جديد مدير أول موظف ثان لعمل اللازم 2026/11/01 09:00 المنسق: فلان، هاتف 90000000 | " +
  rows.map(([who, note], i) => `قيد المعالجة ${who} موظف آخر لعمل اللازم 2026/11/${String(i + 2).padStart(2, "0")} 10:0${i} ${note}`).join(" | ");
const ext = (n, i) => [`جهة${i} خارجية`, n];
const tr = (...notes) => trail(...notes.map(ext));
const out = (no, x) => ({ id:"o" + no, no, doc_date:"01/11/2026", dir:"out", kind:"طلب", subj:"طلب تجديد دروس", to_whom:"مدير إدارة مساجد محافظة حولي", actions:"", body:"نرجو التكرم بالموافقة", ...x });
const rep = (id, no, x) => ({ id, no, doc_date:"05/11/2026", dir:"in", refs:[], body:"", att_text:"", ...x });
const run = (o, ...others) => E.rxAnalyze(o, { all:[o, ...others], today:TODAY });

test("أرقام الكتب: أي ترتيب وأي فاصل، ورفض ما ليس رقم وثيقة", () => {
  const k = s => E.rxMentions(s).map(x => x.key);
  assert.deepEqual(k("كتابكم رقم (9101 - 2611)"), ["2611-9101"]);
  assert.deepEqual(k("وثيقة رقم (9102 _ 2611) و رقم9103ــ2611 و(9104 2611) و9105/2611"), ["2611-9102", "2611-9103", "2611-9104", "2611-9105"]);
  assert.deepEqual(k("الخطة 2026-2027 والتاريخ 2026/11/03 والهاتف 90000000"), []);
  assert.equal(E.rxKey("9101-2611"), E.rxKey("2611-9101"));
});

test("لم يصل الرد: صف الإنشاء وملاحظات المنسق والتوجيه لا تُعدّ ردًا؛ ومدة الانتظار", () => {
  const R = run(out("2611-9001", { actions:tr("يرجى التوجيه إلى مدير الإدارة") }));
  assert.equal(R.status, "no_reply"); assert.equal(R.days, 39); assert.equal(R.overdue, true); assert.equal(R.confidence, "مرجّح");
  assert.equal(run(out("2611-9002", { doc_date:"05/12/2026" })).overdue, false);
});

test("قيد الدراسة: ملاحظة دراسة أو تنسيق لا قرار", () => {
  assert.equal(run(out("2611-9003", { actions:tr("الاتصال على إمام المسجد والجهة المنظمة للتنسيق") })).status, "under_study");
});

test("الموافقات الثلاث: كاملة ومشروطة وجزئية، بالاقتباس والبنود", () => {
  let R = run(out("2611-9004", { actions:tr("لا مانع من إقامة الدروس") }));
  assert.equal(R.status, "approved_full"); assert.equal(R.confidence, "مؤكد"); assert.match(R.evidence[0].quote, /لا مانع من إقامة الدروس/); assert.equal(R.evidence[0].source, "actions");
  R = run(out("2611-9005", { actions:tr("لا مانع من إقامة الدروس لمدة ستة أشهر مع ضرورة الالتزام بآداب المسجد") }));
  assert.equal(R.status, "approved_conditional"); assert.match(R.conditions[0], /مع ضرورة الالتزام بآداب المسجد/); assert.match(R.duration, /ستة أشهر/);
  R = run(out("2611-9006", { actions:tr("لا مانع من الدروس، عدا الدرس المقام بعد صلاة العشاء") }));
  assert.equal(R.status, "approved_partial"); assert.match(R.exceptions[0], /عدا الدرس المقام بعد صلاة العشاء/);
  R = run(out("2611-9007", { actions:tr("مسجد النور يوجد تعارض ولا يوجد مانع في مسجد الهدى") }));
  assert.equal(R.status, "approved_partial"); assert.ok(R.denied_items.some(d => /تعارض/.test(d)));
});

test("لا يصير المشروط أو الجزئي كاملًا أبدًا، ولو جاءت بعده موافقة عامة", () => {
  assert.equal(run(out("2611-9008", { actions:tr("لا مانع باستثناء مسجد الأمل", "لا مانع من التجديد") })).status, "approved_partial");
  assert.equal(run(out("2611-9009", { actions:tr("لا مانع بشرط التنسيق مع الإمام", "تمت الموافقة") })).status, "approved_conditional");
});

test("السلبي: عدم موافقة واعتذار، والسبب بنصه؛ والرفض يبقى ولو تلته تعليمات", () => {
  let R = run(out("2611-9010", { actions:tr("نفيدكم بعدم الموافقة لعدم توفر قاعة") }));
  assert.equal(R.status, "not_approved"); assert.match(R.reason, /بعدم الموافقة لعدم توفر قاعة/);
  R = run(out("2611-9011", { actions:tr("نعتذر عن الحجز لوجود فعالية في التاريخ نفسه", "يرجى إعادة مخاطبة إدارة أخرى") }));
  assert.equal(R.status, "apology"); assert.ok(R.next_actions.length);
});

test("طلبات الإجراء: استكمال وتعديل وإحالة وتأجيل وإلغاء", () => {
  let R = run(out("2611-9012", { actions:tr("يرجى إرفاق موافقة الجهة المالكة على حجز المسرح") }));
  assert.equal(R.status, "needs_completion"); assert.match(R.required_docs[0], /إرفاق موافقة الجهة المالكة/);
  assert.equal(run(out("2611-9013", { actions:tr("لا يوجد مسجد بهذا الاسم في المنطقة") })).status, "needs_modification");
  assert.equal(run(out("2611-9014", { actions:tr("ليس من اختصاص القسم يرجى توجيه الكتاب لقسم آخر") })).status, "referred");
  assert.equal(run(out("2611-9015", { actions:tr("يتم تأجيل النظر في الطلب إلى وقت لاحق") })).status, "postponed");
  R = run(out("2611-9016", { actions:tr("لا مانع من إقامة الدروس") }), rep("r16", "2611-9016-02", { doc_date:"20/11/2026", body:"نفيدكم بإلغاء الموافقة السابقة لأعمال صيانة المسجد" }));
  assert.equal(R.status, "cancelled"); assert.equal(R.tone, "bad");
});

test("ملاحظة من جهتنا ليست قرارًا: صاحبها منشئ الكتاب أو من قائمة موظفينا", () => {
  const a = "جديد مدير أول موظف ثان لعمل اللازم 2026/11/01 09:00 المنسق: فلان | قيد المعالجة مدير أول موظف ثالث 2026/11/03 10:00 يرجى إبلاغ المنسق بالموافقة على هذا الكتاب";
  const R = run(out("2611-9017", { actions:a }));
  assert.equal(R.status, "needs_review"); assert.match(R.ambiguity.join(" "), /من جهتنا/);
  const b = "جديد مدير أول موظف ثان لعمل اللازم 2026/11/01 09:00 — | قيد المعالجة رئيس قسمنا موظف ثالث 2026/11/03 10:00 تمت الموافقة";
  assert.equal(E.rxAnalyze(out("2611-9018", { actions:b }), { today:TODAY, ownNames:["رئيس قسمنا"] }).status, "needs_review");
  assert.equal(E.rxAnalyze(out("2611-9018", { actions:b }), { today:TODAY }).status, "approved_full");
});

test("الملاحظة المكررة (نسخ القرار) تُحسب مرة واحدة، والملاحظة عن كتاب آخر لا تُحتسب", () => {
  const R = run(out("2611-9019", { actions:tr("لا مانع من التعديل إذ لا يوجد تعارض", "لا مانع من التعديل إذ لا يوجد تعارض") }));
  assert.equal(R.status, "approved_full"); assert.equal(R.evidence.filter(e => !e.internal).length, 1); assert.equal(R.evidence[0].copies, 1);
  const S = run(out("2611-9020", { actions:tr("لا مانع من إقامة الدروس وفق الكتاب رقم 2611-9555") }));
  assert.equal(S.status, "no_reply"); assert.match(S.ambiguity.join(" "), /كتاب آخر/);
});

test("الربط: «ردًا على كتابكم رقم» قوي، ورقم المرسل نفسه ليس ربطًا، والأقدم مرفوض، والتشابه اقتراح فقط", () => {
  const o = out("2611-9021");
  let R = run(o, rep("r21", "2611-7001", { body:"وإلى كتابكم الوارد إلينا وثيقة رقم (9021 2611) نحيطكم بأنه لا مانع من تجديد الدروس" }));
  assert.equal(R.status, "approved_full"); assert.deepEqual(R.linked_reply_ids, ["r21"]); assert.equal(R.links[0].how, "body_reply"); assert.equal(R.confidence, "مؤكد");
  R = run(o, rep("r22", "2611-7002", { body:"إلحاقًا بكتبنا السابق إرسالها إليكم عبر وثيقة أرقام 9021-2611 نرجو موافاتنا بالمطلوب" }));
  assert.deepEqual(R.linked_reply_ids, []); assert.match(R.ambiguity.join(" "), /ضمن كتبه هو/);
  R = run(out("2611-9022", { doc_date:"10/11/2026" }), rep("r23", "2611-7003", { doc_date:"01/11/2026", refs:["2611-9022"], body:"لا مانع" }));
  assert.equal(R.status, "no_reply");
  /* معاملتان متشابهتان لنفس الجهة ونفس اليوم: لا ربط حاسم */
  const a = out("2608-9031", { doc_date:"10/08/2026", to_whom:"مدير إدارة مساجد الفروانية" }), b = out("2608-9032", { doc_date:"10/08/2026", to_whom:"مدير إدارة مساجد الفروانية" });
  const x = rep("r31", "2608-7031", { doc_date:"11/08/2026", parent:a.id, parent_by:"match", body:"نعلمكم أنه لا مانع من تجديد الدروس في مساجد محافظة الفروانية حسب كتابهم بتاريخ 10/8/2026" });
  const y = rep("r32", "2608-7032", { doc_date:"11/08/2026", parent:b.id, parent_by:"match", body:"نعلمكم أنه لا مانع من تجديد درس ديني في مسجد بمنطقة الفروانية" });
  for (const w of [a, b]) { const r = E.rxAnalyze(w, { all:[a, b, x, y], today:TODAY }); assert.equal(r.status, "needs_review"); assert.deepEqual(r.linked_reply_ids, []); assert.equal(r.candidates.length, 1); }
});

test("الربط: جهة الرد غير الجهة المخاطَبة تُخفّض قوة الربط وتُذكر السبب", () => {
  const R = run(out("2611-9023"), rep("r24", "2611-7004", { body:"تهديكم إدارة مساجد محافظة الجهراء أطيب التحيات وإلى كتابكم رقم 9023-2611 نفيدكم بأنه لا مانع" }));
  assert.equal(R.links[0].strength, "medium"); assert.match(R.links[0].why, /غير الجهة المخاطَبة/); assert.equal(R.confidence, "مرجّح");
});

test("الردود المتعددة، والمرفق المقروء آليًا، والرد الإداري بلا قرار", () => {
  const o = out("2611-9024");
  let R = run(o, rep("r25", "2611-9024-02", { body:"يرجى التكرم بالموافقة على حجز المسرح للنشاط" }), rep("r26", "2611-9024-03", { doc_date:"08/11/2026", body:"نحيطكم بأن تاريخ الحجز متاح، ويرجى التنبيه على الجهة بضرورة الالتزام بشروط الحجز" }));
  assert.equal(R.status, "approved_conditional"); assert.deepEqual(R.linked_reply_ids, ["r25", "r26"]);
  R = run(out("2611-9025"), rep("r27", "2611-9025-02", { body:"مرفق لكم نسخة من الكتاب", att_text:"«رد.pdf» نحيطكم بأن الإدارة ليس لديها مانع بشرط التنسيق مع الإمام" }));
  assert.equal(R.status, "approved_conditional"); assert.equal(R.evidence[0].source, "reply_att"); assert.equal(R.evidence[0].att, "رد.pdf"); assert.equal(R.confidence, "مرجّح");
  R = run(out("2611-9026"), rep("r28", "2611-9026-02", { body:"ردًا على كتاب الإدارة بشأن تجديد الدروس وفقًا للجدول الآتي" }));
  assert.equal(R.status, "reply_no_decision"); assert.equal(R.review, true); assert.equal(R.admin, true);
});

test("التعارض: الإجراءات تقول موافقة والرد يقول عدم موافقة؛ وإعادة النظر الصريحة تنسخ", () => {
  let R = run(out("2611-9027", { actions:tr("لا مانع من التجديد") }), rep("r29", "2611-9027-02", { doc_date:"20/11/2026", body:"نفيدكم بعدم موافقة الإدارة على طلبكم" }));
  assert.equal(R.status, "conflicting"); assert.equal(R.confidence, "ضعيف"); assert.ok(R.conflicts.length);
  R = run(out("2611-9028", { actions:tr("نعتذر عن الطلب لعدم جاهزية القاعة") }), rep("r30", "2611-9028-02", { doc_date:"25/11/2026", body:"بعد إعادة النظر في طلبكم نفيدكم بالموافقة على حجز القاعة" }));
  assert.equal(R.status, "approved_full");
});

test("كتاب المتابعة منا: قراره يعود على الكتاب الأصلي", () => {
  const o = out("2611-9029"), f = out("2611-9030", { doc_date:"20/11/2026", subj:"متابعة طلب تجديد دروس (كتابنا رقم 2611-9029)", actions:tr("تم الموافقة") });
  const R = E.rxAnalyze(o, { all:[o, f], today:TODAY });
  assert.equal(R.status, "approved_full"); assert.equal(R.evidence[0].source, "followup"); assert.equal(R.confidence, "مرجّح"); assert.equal(R.links[0].role, "followup");
});

test("الثقة نوعية بقواعد معلنة، ولكل حكم دليل بمصدره ورقمه", () => {
  for (const k of ["مؤكد", "مرجّح", "ضعيف"]) assert.ok(E.RX_CONF_RULES[k].length > 20);
  const R = run(out("2611-9031"), rep("r33", "2611-9031-02", { body:"نفيدكم بأنه لا مانع من إقامة الدروس" }));
  assert.equal(R.evidence[0].doc_no, "2611-9031-02"); assert.equal(R.evidence[0].doc_date, "05/11/2026"); assert.ok(R.evidence[0].why);
  for (const s of E.RX_STATUSES) assert.ok(E.RX_LBL[s], s);
});

test("نقاء المحرك: لا يغيّر مدخلاته ولا يستدعي الخادم ولا يكتب", () => {
  const o = Object.freeze(out("2611-9032", { actions:tr("لا مانع"), refs:Object.freeze([]) })), r = Object.freeze(rep("r34", "2611-9032-02", { body:"لا مانع بشرط التنسيق", refs:Object.freeze([]) }));
  assert.doesNotThrow(() => E.rxAnalyze(o, { all:Object.freeze([o, r]), today:TODAY }));
  const pure = SRC.split("/*RX-PURE*/")[1].split("/*RX-PURE-END*/")[0];
  assert.doesNotMatch(pure, /\bsb\.|fetch\(|upsert|localStorage|\.rpc\(|(?<!\w)S\.|document\.|window\./);
  assert.doesNotMatch(SRC, /sb\.(?:from|rpc)\(|upsert|insert\(|update\(/, "لا كتابة ولا استدعاء خادم في الوحدة كلها");
});

test("مسار الموافقات: rxGuard يخفّف فقط ولا يضيف اعتمادًا (كل الحالات × كل المدخلات)", () => {
  const states = [["موافقة", "ok", null], ["بانتظار رد", "", null], ["بحاجة لمراجعة", "warn", null], ["مرفوض", "bad", null]];
  for (const s of E.RX_STATUSES) for (const review of [false, true]) for (const st of states) {
    const g = E.rxGuard(st, { status:s, label:E.RX_LBL[s], review });
    if (st[1] !== "ok") assert.deepEqual(g, st, `لا يغيّر غير ok: ${s}`);
    else { assert.ok(g === st || (g[1] === "warn" && /^بحاجة لمراجعة/.test(g[0])), `${s}`); }
    assert.ok(!(g[1] === "ok" && st[1] !== "ok"), "لا يرفع إلى ok أبدًا"); }
  assert.deepEqual(E.rxGuard(["موافقة", "ok", 1], { status:"approved_partial", label:"موافقة جزئية", review:false })[1], "warn");
  assert.deepEqual(E.rxGuard(["موافقة", "ok", 1], { status:"approved_full", label:"موافقة", review:false })[1], "ok");
  /* الدالة المدمجة في الواجهة تطابق الطبقات بترتيبها: الأساس، ثم «نتيجة الرد»، ثم الاتجاه، ثم rxGuard. ولا ترفع أي حالة إلى ok */
  const a62 = fs.readFileSync(path.join(__dirname, "../../src/modules/add62.js"), "utf8"), D = require("../../src/modules/add315.js"), src = a62.slice(a62.indexOf("function wqState(w, reply){"), a62.indexOf("function wqDocBox("));
  let n = 0;
  for (const dir of ["out", "in", "", null]) for (const st of states) for (const act_ok of [false, true]) for (const k of ["ok", "part", "no", "unclear", "edit", "more", "none", "cond", "weak"]) for (const s of E.RX_STATUSES) for (const review of [false, true]) for (const rev of [new Set(), new Set(["7"])]) {
    const w = { id:"7", dir, act_ok }, wqDir = x => x.dir || "out", R = { status:s, label:E.RX_LBL[s], review }, wriOf = () => ({ k, label:"س" });
    const f = new Function("wqStateBase", "wqDir", "wriOf", "wqDirGuardState", "S", "rxGuard", "rxOf", src + "; return wqState;")(() => st, wqDir, wriOf, D.wqDirGuardState, { wqDirRev:rev }, E.rxGuard, () => R);
    let r = st; if (wqDir(w) === "out" && !r[2] && w.act_ok) r = ["تمت الموافقة (بالإجراءات)", "ok", null];
    const base = r; if (r[1] === "ok" && w.dir === "out" && ["part", "no", "unclear", "edit", "more"].includes(k)) r = ["بحاجة لمراجعة: س", "warn", r[2]];
    r = D.wqDirGuardState(r, w, rev); if (w.dir === "out") r = E.rxGuard(r, R);
    const got = f(w, null); assert.deepEqual(got, r); assert.ok(!(got[1] === "ok" && base[1] !== "ok"), "لا يرفع إلى ok أبدًا"); n++; }
  assert.ok(n > 5000, "عدد الحالات " + n);
});

test("سكربت التقييم يقرأ المخطط ويطبع الجدول والمقاييس", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "rx-eval-")), o = out("2611-9033", { actions:tr("لا مانع بشرط التنسيق مع الإمام") }), o2 = out("2611-9034");
  fs.writeFileSync(path.join(d, "docs.json"), JSON.stringify([o, o2]));
  fs.writeFileSync(path.join(d, "truth.json"), JSON.stringify([{ id:o.id, direction:"out", linked_reply_ids:[], status:"approved_conditional", conditions:["التنسيق مع الإمام"], exceptions:[], approved_items:[], denied_items:[], evidence:[] },
    { id:o2.id, direction:"out", linked_reply_ids:[], status:"approved_full", conditions:[], exceptions:[], approved_items:[], denied_items:[], evidence:[] }]));
  const r = cp.spawnSync(process.execPath, [path.join(ROOT, "tools/eval/reply-eval.mjs"), "--truth", path.join(d, "truth.json"), "--docs", path.join(d, "docs.json"), "--today", TODAY, "--out", path.join(d, "rep.json")], { encoding:"utf8" });
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /approved_conditional/); assert.match(r.stdout, /الموافقات الخاطئة/);
  const rep = JSON.parse(fs.readFileSync(path.join(d, "rep.json"), "utf8"));
  assert.equal(rep.strict_accuracy, 0.5); assert.equal(rep.conditions_recall, 1); assert.equal(rep.false_approvals, 0); fs.rmSync(d, { recursive:true });
});

/* ===== إصلاحات التقييم المستقل (holdout) — نصوص معاد صياغتها بلا بيانات حقيقية ===== */

test("عودة الكتاب إلى منشئه بلا قرار = رد بلا قرار؛ والتوجيه الخارجي فقط = لم يصل الرد", () => {
  /* الإجراءات تعود إلى منشئ الكتاب (مدير أول) بعد تداوله، بلا ملاحظة قرار */
  const back = trail(["موظف ثان", ""], ["مدير أول", ""], ["رئيس القسم", ""]);
  const R = run(out("2611-9101", { actions:back }));
  assert.equal(R.status, "reply_no_decision"); assert.match(R.ambiguity.join(" "), /عاد الكتاب/);
  /* تداول خارجي/هابط فقط دون عودة إلى المنشئ = لم يصل الرد */
  assert.equal(run(out("2611-9102", { actions:tr("", "") })).status, "no_reply");
});

test("الكتاب الوارد علينا هو نفسه القرار: يُصنّف نصه", () => {
  const inDoc = { id:"in1", no:"2611-9103", doc_date:"05/11/2026", dir:"in", refs:[], att_text:"",
    body:"نعلمكم أنه لا مانع لدينا من تجديد الدروس، علمًا بأن التصريح صالح لمدة ستة أشهر ويعتبر ملغيًا إذا لم يُبدأ العمل به خلال شهرين" };
  const R = E.rxAnalyze(inDoc, { all:[inDoc], today:TODAY });
  assert.equal(R.status, "approved_conditional"); assert.ok(R.conditions.length || R.duration);
  const part = { id:"in2", no:"2611-9104", doc_date:"05/11/2026", dir:"in", refs:[], att_text:"",
    body:"لا مانع لدينا من إقامة النشاط، مع استثناء مسجد الوفاء لوجود حلقات تابعة للوزارة فيه" };
  assert.equal(E.rxAnalyze(part, { all:[part], today:TODAY }).status, "approved_partial");
});

test("الموافقة مع متطلب إجرائي أو تعديل في التفاصيل = مشروطة لا كاملة (القاعدة الذهبية)", () => {
  /* موافقة + تعبئة مرفقات = مشروطة */
  assert.equal(run(out("2611-9105", { actions:tr("تمت الموافقة على الحجز، برجاء تعبئة المرفقات وإرسالها") })).status, "approved_conditional");
  /* موافقة + تعديل اسم المسجد = مشروطة (لا كاملة) */
  const R = run(out("2611-9106", { actions:tr("لا يوجد تعارض وتعديل اسم المسجد إلى مسجد الرحمة") }));
  assert.equal(R.status, "approved_conditional");
  /* موافقة + استثناء توقيتي (الدرس في وقته) = مشروطة لا جزئية */
  assert.equal(run(out("2611-9107", { actions:tr("لا مانع من الدروس، جميعها بعد صلاة المغرب عدا الدرس الأخير في وقته المذكور") })).status, "approved_conditional");
});

test("ملاحظة إجرائية/سلبية من موظفينا تُحتسب قرارًا، بخلاف ملاحظة الموافقة منهم", () => {
  /* ملاحظة استكمال كتبها منشئ الكتاب نفسه: إجراء القسم على الكتاب، تُحتسب */
  const a = trail(["مدير أول", "يرجى إرفاق موافقة الجهة المالكة على حجز المسرح"]);
  assert.equal(run(out("2611-9108", { actions:a })).status, "needs_completion");
  /* ملاحظة اعتذار من منشئ الكتاب: تُحتسب */
  const b = trail(["مدير أول", "نعتذر عن إقامة النشاط في الوقت الحالي نظرًا للظروف الراهنة"]);
  assert.equal(run(out("2611-9109", { actions:b })).status, "apology");
  /* ملاحظة موافقة من منشئ الكتاب تبقى بحاجة لمراجعة (لا تُعتمد موافقةً) */
  const c = trail(["مدير أول", "تمت الموافقة على الطلب"]);
  assert.equal(run(out("2611-9110", { actions:c })).status, "needs_review");
});

test("الإحالة: تحويل/إحالة إلى جهة أو قسم مختص إحالةٌ، أما التحويل للتنفيذ فليس إحالة", () => {
  assert.equal(run(out("2611-9111", { actions:tr("برجاء إحالة الموضوع إلى إدارة التطوير الإداري للاختصاص") })).status, "referred");
  assert.equal(run(out("2611-9112", { actions:tr("يرجى إعادة تحويل المخاطبة للموظف المختص") })).status, "referred");
  /* تحويل الكتاب لموظف للصرف/التنفيذ: ليس إحالة لجهة أخرى */
  assert.notEqual(run(out("2611-9113", { actions:tr("يرجى تحويل الكتاب للمهندس للصرف") })).status, "referred");
});

test("إشعار الإلغاء الصادر منا، ودراسة الطلب بصيغها المختلفة", () => {
  assert.equal(run(out("2611-9114", { body:"نحيطكم علمًا بأنه تم إلغاء الزيارة المرتقبة" })).status, "cancelled");
  assert.equal(run(out("2611-9115", { actions:tr("برجاء التواصل مع الإمام والمؤذن والتنسيق معهم بمدى إمكانية الموافقة") })).status, "under_study");
  assert.equal(run(out("2611-9116", { actions:tr("طلب شراء رقم 100") })).status, "under_study");
  assert.equal(run(out("2611-9117", { actions:tr("تم عمل تقرير مدى الحاجة") })).status, "under_study");
});

test("العرض من wqStateView وحده في القائمة وكتب القاعات", () => {
  const m = f => fs.readFileSync(path.join(__dirname, "../../src/modules", f), "utf8");
  assert.match(SRC, /function wqStateView\(w, reply\)\{ if \(w\?\.dir !== "out"\) return wqState\(w, reply\);/);
  assert.match(m("add17.js"), /\[st, sc, r\] = wqStateView\(w, reply\)/);
  assert.match(m("add39.js"), /v:wqStateView\(w, reply\)/);
  assert.doesNotMatch(m("add39.js"), /wqRes\(r\) === "ok" \? "تمت الموافقة"/, "شارة كتب القاعات من الحكم الموحّد");
});
