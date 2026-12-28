// v246: إعدادات المهل المركزية — قيم احتياطية مطابقة للجدول، لا مهل رقمية ثابتة خارج slaGet، صياغة استرشادية، تصنيف موحد مطابق للخادم
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add246.js"), css = rd("src/modules/add246.css");
const mig = rd("docs/migrations/2026-12-10_sla_rules.sql"), mig2 = rd("docs/migrations/2026-12-10_tracking_epochs.sql");
const pure = js.slice(js.indexOf("/*SLA-PURE*/"), js.indexOf("/*SLA-PURE-END*/"));
const a241 = rd("src/modules/add241.js"), arPure = a241.slice(a241.indexOf("/* AR-COUNT-START */"), a241.indexOf("/* AR-COUNT-END */"));
const G = new Function(require("./kw-time.js") + arPure + pure + "; return { SLA_DEF, TRK_DEFAULTS, slaUse, slaGet, slaAdd, slaAddIn, slaLate, slaDueWord, slaSpan, slaClass, slaClassOf, slaClassLabel, slaKeepVisible, SLA_CLASSES };")();

/* بذور الجدول من ملف الترحيل: (key, sort, proc, label, start, opts, days, warn, owner, prio, esc, ...) */
function seeds(){ const out = {}; const re = /\('([a-z]+\.[a-z]+)', \d+, '[^']*', '[^']*', '(\w+)', '[^']*', (-?\d+), (null(?:::int)?|\d+), '[^']*', '[^']*', (null|\d+),/g; let m;
  while ((m = re.exec(mig))) out[m[1]] = { start: m[2], days: +m[3], warn: m[4].startsWith("null") ? null : +m[4], esc: m[5] === "null" ? null : +m[5] }; return out; }
/* استدعاءات sla_*('key', ..., fb) في الترقيع: آخر وسيط هو القيمة الاحتياطية */
function sqlCalls(src){ const out = []; const re = /sla_(days|warn|esc|add|span)\('([a-z]+\.[a-z]+)',/g; let m;
  while ((m = re.exec(src))) { let i = re.lastIndex, d = 1, j = i; for (; j < src.length && d > 0; j++) { if (src[j] === "(") d++; else if (src[j] === ")") d--; }
    const args = src.slice(i, j - 1), fb = +args.split(",").pop().trim(); out.push({ fn: m[1], key: m[2], fb }); } return out; }

test("القيم الاحتياطية في الواجهة = بذور الجدول بقيمها الفعلية، ومعتمدة مبدئيًا كتشغيلية استرشادية", () => {
  const S = seeds(); assert.equal(Object.keys(S).length, 23);
  assert.deepEqual(Object.keys(S).sort(), Object.keys(G.SLA_DEF).sort());
  for (const [k, v] of Object.entries(S)) { const d = G.SLA_DEF[k];
    assert.equal(d.days, v.days, k + " days"); assert.equal(d.warn, v.warn, k + " warn"); assert.equal(d.esc, v.esc, k + " esc"); assert.equal(d.start, v.start, k + " start");
    assert.equal(d.kind, "تشغيلية استرشادية"); assert.match(d.approval, /معتمدة مبدئيًا من المالك 10\/12\/2026/); }
  /* قرارات المالك */
  assert.equal(G.SLA_DEF["act.letter"].days, 7); assert.equal(G.SLA_DEF["act.approval"].days, 21); assert.equal(G.SLA_DEF["act.exec"].days, 14);
  /* v246c: قرارات المالك 1:49 ص — المتابعة الأولية 14 يومًا من البداية، وتأكيد الاكتمال إجراء مستقل مرتبط بالانتهاء، ومتابعة دورية قابلة للضبط */
  assert.match(G.SLA_DEF["act.exec"].label, /المتابعة الأولية/); assert.equal(G.SLA_DEF["act.complete"].start, "act_end"); assert.equal(G.SLA_DEF["act.periodic"].days, 30);
  assert.deepEqual(G.SLA_DEF["act.exec"].opts.map(o => o.v), ["start", "end"]); assert.equal(G.SLA_DEF["booking.decide"].days, -1); assert.equal(G.SLA_DEF["rewards.approve"].days, 10);
});

test("الخادم: كل قيمة احتياطية في الدوال المرقّعة تطابق القاعدة نفسها", () => {
  const C = [...sqlCalls(mig), ...sqlCalls(mig2)]; assert.ok(C.length >= 30, "عدد الاستدعاءات " + C.length);
  for (const c of C) { const d = G.SLA_DEF[c.key]; assert.ok(d, c.key);
    const want = c.fn === "warn" ? d.warn : c.fn === "esc" ? d.esc : d.days; assert.equal(c.fb, want, `${c.fn}('${c.key}') = ${c.fb}`); }
  /* كل مقطع ترقيع له بديل (قابل للتراجع) والتراجع موثق */
  assert.match(mig, /التراجع/); assert.match(mig2, /التراجع/); assert.match(mig, /rev boolean := false/); assert.match(mig2, /rev boolean := false/);
  assert.doesNotMatch(mig + mig2, /^\s*drop table(?! if exists public\.(sla_rules|sla_rules_log|tracking_epochs))/mi, "لا حذف لجدول قائم");
  assert.match(mig, /sla_set[\s\S]*my_role\(\) is distinct from 'admin'/); assert.match(mig, /before update or delete on public\.sla_rules_log/);
});

test("لا مهلة رقمية ثابتة جديدة في وحدات المهل خارج slaGet", () => {
  const strip = s => s.replace(/\/\*SLA-DEFAULTS\*\/[\s\S]*?\/\*SLA-DEFAULTS-END\*\//, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/`[^`]*`/g, m => m.replace(/\$\{[^}]*\}/g, "${}"));
  const BAD = [/\b(days|warn|esc)\s*:\s*-?\d/, /\bpcDay\([^()]*,\s*-?\d+\s*\)/, /\b(left|age|l|lateDays|ag)\s*(<=|>=|<|>)\s*-?[1-9]/, /axLeft\([^)]*\)\s*(<=|>=|<|>)\s*-?[1-9]/,
    /interval\s*'\d+\s*days?'/, /\b(grace|wq_grace|rw_grace)\s*(int)?\s*:=\s*\d/];
  for (const f of ["add234.js", "add238.js", "add246.js"]) { const s = strip(rd("src/modules", f));
    for (const re of BAD) assert.doesNotMatch(s, re, `${f}: ${re}`); }
  /* الوحدات تقرأ من slaGet فعلًا */
  const a238 = rd("src/modules/add238.js"), a234 = rd("src/modules/add234.js");
  for (const k of ["req.reply", "act.letter", "act.approval", "act.exec", "sc.decide", "booking.decide", "rewards.sheet", "rewards.approve"]) assert.match(a238, new RegExp(`key: "${k.replace(".", "\\.")}"`), k);
  assert.match(a238, /slaWarn\("permit\.renew"\)/); assert.match(a238, /slaAdd\("permit\.issue"/);
  for (const k of ["act.renew", "note.close", "task.due", "permit.renew", "req.reply"]) assert.match(a234, new RegExp(`sla(Get|Warn)\\("${k.replace(".", "\\.")}"`), k);
});

test("slaGet: الجدول يغلب، وتاريخ السريان المستقبلي يُبقي الاحتياطية، وأيام العمل تتخطى الجمعة والسبت والاستثناءات", () => {
  G.slaUse(null, "2026-12-10"); assert.equal(G.slaGet("permit.issue").days, 3); assert.equal(G.slaAdd("permit.issue", "2026-12-10"), "2026-12-13");
  G.slaUse([{ key: "permit.issue", days: 3, day_kind: "work", holidays: ["2026-12-14"], effective_from: "2026-12-10", kind: "تشغيلية استرشادية" },
            { key: "wq.out", days: 20, effective_from: "2027-01-01" }], "2026-12-10");
  assert.equal(G.slaAdd("permit.issue", "2026-12-10"), "2026-12-16", "الخميس + 3 أيام عمل مع استثناء الاثنين");
  assert.equal(G.slaGet("wq.out").days, 14, "لم يحن السريان");
  assert.equal(G.slaAddIn({ days: -1, cal: "work", holidays: [] }, "2026-12-13"), "2026-12-10", "قبل الأحد بيوم عمل = الخميس");
  assert.throws(() => G.slaGet("zz.none"));
  G.slaUse(null, "2026-12-10");
});

test("الصياغة: «تجاوز المدة الاسترشادية» للتشغيلية، ولا «مخالفة» ولا «متأخر عن المهلة الرسمية»", () => {
  assert.equal(G.slaLate("req.reply", 6), "تجاوز المدة الاسترشادية بـ6 أيام"); assert.equal(G.slaLate("req.reply", 1), "تجاوز المدة الاسترشادية بيوم");
  assert.equal(G.slaDueWord("act.exec"), "المدة الاسترشادية حتى"); assert.equal(G.slaLate({ kind: "رسمية" }, 2), "تجاوز المهلة الرسمية بيومين");
  assert.equal(G.slaSpan(G.SLA_DEF["booking.decide"]), "قبل موعد الحجز بيوم، وتنبيه قبله بـ3 أيام");
  for (const f of ["add238.js", "add246.js", "add234.js"]) { const s = rd("src/modules", f).replace(/\/\*[\s\S]*?\*\//g, ""); assert.doesNotMatch(s, /مخالفة/, f); assert.doesNotMatch(s, /متأخر[ة]? عن المهلة الرسمية/, f); }
  assert.doesNotMatch(rd("src/modules/add238.js"), /`<b class="pc-late">متأخرة/);
});

test("التصنيف الموحد بسبع حالات: الأسبقية مطابقة لـ tx_class في الخادم", () => {
  assert.deepEqual(G.SLA_CLASSES.map(c => c[1]), ["متأخرة فعليًا", "تحتاج متابعة", "تحتاج مراجعة", "تاريخية", "مؤجلة", "مغلقة إداريًا", "مكتملة فعليًا"]);
  const T = "2026-12-10", c = o => G.slaClass(o, T);
  assert.equal(c({ open: true, admin: "close", due: "2026-12-01" }), "closed", "الإغلاق الإداري لا يعني الاكتمال");
  assert.equal(c({ open: false }), "done"); assert.equal(c({ open: true, snoozed: true, due: "2026-12-01" }), "snoozed");
  assert.equal(c({ open: true, review: true, at: "2026-11-23", since: "2026-12-01" }), "review");
  assert.equal(c({ open: true, at: "2026-11-23", since: "2026-12-01", due: "2026-11-26" }), "hist");
  assert.equal(c({ open: true, at: "2026-12-02", since: "2026-12-01", due: "2026-12-05" }), "late"); assert.equal(c({ open: true, due: "2026-12-20" }), "follow");
  assert.equal(G.slaClassOf("open"), "follow"); assert.equal(G.slaClassLabel("hist"), "تاريخية");
  /* الخادم: الترتيب نفسه في tx_class */
  const sql = mig2.slice(mig2.indexOf("function public.tx_class"), mig2.indexOf("revoke all on function public.trk_list"));
  const order = [...sql.matchAll(/then '(\w+)'/g)].map(m => m[1]); assert.deepEqual(order, ["closed", "done", "snoozed", "review", "hist", "late"]); assert.match(sql, /else 'follow'/);
  /* المالي لا يختفي بالإغلاق أو التأجيل */
  assert.ok(G.slaKeepVisible({ kind: "finance_gap", st: "snoozed" })); assert.ok(!G.slaKeepVisible({ kind: "task_overdue", st: "snoozed" }));
  assert.match(rd("src/modules/add218.js"), /slaKeepVisible\(r\)/); assert.match(mig2, /r\.src = ''approval''/); assert.match(mig2, /إغلاق الموافقات \(التزام حرج\) للمدير فقط/);
  /* تصريح قائم لنشاط ملغى: تنبيه مراجعة بشرية، لا إلغاء تلقائي ولا تعديل للنشاط */
  const rule = mig2.slice(mig2.indexOf("select ''permit_cancelled_act''"), mig2.indexOf("-- 8) فجوات المكافآت'))"));
  assert.match(rule, /not coalesce\(p\.revoked, false\)/); assert.match(rule, /''ملغى''/); assert.doesNotMatch(rule, /\bupdate\b|\bdelete\b|revoked = true/i);
  assert.match(js, /RD_OPEN\.permit_cancelled_act = "permit"/);
});

test("حدود بدء التتبع: مستقلة لكل نوع بدليل، ولا حد عام", () => {
  const D = G.TRK_DEFAULTS; assert.deepEqual(Object.keys(D).sort(), ["activities", "approvals", "bookings", "correspondence", "obligations", "permits", "rewards"]);
  const dates = new Set(Object.values(D).map(x => x[1])); assert.ok(dates.size >= 4, "حدود مختلفة لا حد عام");
  for (const [k, [, since, ev]] of Object.entries(D)) { assert.match(since, /^\d{4}-\d{2}-\d{2}$/); assert.ok(ev.length > 8, k);
    assert.match(mig2, new RegExp(`\\('${k}', '[^']+', date '${since}'`), k + " مطابق للبذور"); }
  assert.equal(D.permits[1], "2026-10-20"); assert.equal(D.approvals[1], "2026-12-01");
  assert.match(mig2, /epoch_set[\s\S]*my_role\(\) is distinct from 'admin'[\s\S]*sla_rules_log/);
});

test("الشاشة: عرض للجميع وتعديل للمدير عبر sla_set بسبب، بلا <style> ولا اعتماد آلي", () => {
  assert.doesNotMatch(js, /<style/i); assert.match(js, /sb\.rpc\("sla_set"/); assert.match(js, /sb\.rpc\("epoch_set"/);
  assert.match(js, /slaCanEdit = \(\) => !!S\.admin/); assert.match(js, /سبب التعديل/);
  assert.doesNotMatch(js, /\.insert\(|\.update\(|\.upsert\(|\.delete\(|functions\.invoke/);
  assert.match(js, /لا يُرفض ولا يُلغى ولا يُعتمد أي شيء آليًا/);
  assert.match(css, /@media \(max-width:900px\)/); assert.match(css, /var\(--primary\)/);
});
