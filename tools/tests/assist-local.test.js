// v234: «المساعد» العائم المحلي — محرك قواعد حتمي بلا أي إرسال خارجي
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const js = fs.readFileSync(path.join(ROOT, "src/modules/add234.js"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "src/modules/add234.css"), "utf8");

const pure = js.slice(js.indexOf("/*AX-PURE*/"), js.indexOf("/*AX-PURE-END*/"));
const pad = n => String(n).padStart(2, "0");
const env = `const isoOf = d => \`\${d.getFullYear()}-\${pad(d.getMonth()+1)}-\${pad(d.getDate())}\`;
const dOf = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
const fmt = s => { const [y,m,d] = s.split("-"); return \`\${d}/\${m}/\${y}\`; };
const norm = s => String(s||"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/ـ/g,"").replace(/\\s+/g," ").trim();
const DAYS = ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];`;
const g = new Function("pad", env + pure + "; return { axParse, axRange, axInRange, axMonths, axDelta };")(pad);
const TITLES = { home:"الرئيسية", acts:"الأنشطة", permits:"تصاريح الدروس", tasks:"المهام والإنجاز", khatibs:"خطباء الجاليات", cal:"التقويم", inbox:"طلبات المنسقين" };
const ctx = { comms:["الجالية الفلبينية", "الجالية الهندية", "الفلبين الشمالية"], govs:["العاصمة","حولي","الفروانية"], types:["درس ديني","دورة علمية","محاضرة دينية"], titles:TITLES, today:"2026-12-10" };

test("لا أي إرسال خارجي ولا كتابة في القاعدة من الوحدة", () => {
  for (const re of [/sb\.functions/, /aiCall\(/, /fetch\(/, /XMLHttpRequest/, /sb\.from\(/, /sb\.rpc\(/, /\.insert\(|\.update\(|\.upsert\(|\.delete\(/, /sendBeacon|WebSocket/])
    assert.doesNotMatch(js, re, String(re));
  assert.doesNotMatch(js, /<style/i);
  assert.match(js, /مسودة — تحتاج مراجعة/);
  assert.match(js, /المصدر:/);
  /* غلاف vActs دُمج في add219 (D-02): يُتحقق منه هناك */
  assert.match(fs.readFileSync(path.join(ROOT, "src/modules/add219.js"), "utf8"), /\$\{f\.axf \? axChip\(/, "فلتر المساعد في vActs");
  assert.match(fs.readFileSync(path.join(ROOT, "src/modules/add219.js"), "utf8"), /axInRange\(e, f\.axf, f\.axt\)/, "مدى المساعد في filterActs"); assert.match(js, /hookOn\("afterRender:(chain|pre)", function\(v?\)\{[\s\S]*?"add234:ar1(:pre)?"\)/, "afterRender عبر سجل hooks (ARC-02)");
  assert.match(css, /@media \(max-width:900px\)/);
});

test("الفترات: الأسبوع يبدأ الأحد، والشهر القادم والسابق", () => {
  assert.deepEqual((({ from, to }) => [from, to])(g.axRange("أنشطة الأسبوع القادم", "2026-12-10")), ["2026-12-13", "2026-12-19"]);
  assert.deepEqual((({ from, to }) => [from, to])(g.axRange("هذا الاسبوع", "2026-12-10")), ["2026-12-06", "2026-12-12"]);
  assert.deepEqual((({ from, to }) => [from, to])(g.axRange("الشهر القادم", "2026-12-10")), ["2027-01-01", "2027-01-31"]);
  assert.equal(g.axRange("بكرة", "2026-12-31").from, "2027-01-01");
  assert.equal(g.axRange("الجالية الهندية", "2026-12-10"), null);
  const M = g.axMonths("2026-01-15"); assert.deepEqual(M.prev, ["2025-12-01", "2025-12-31"]); assert.deepEqual(M.cur, ["2026-01-01", "2026-01-31"]);
});

test("أمر: أنشطة الأسبوع القادم للجالية الفلبينية", () => {
  const p = g.axParse("أنشطة الأسبوع القادم للجالية الفلبينية", ctx);
  assert.equal(p.view, "acts"); assert.equal(p.f.comm, "الجالية الفلبينية");
  assert.equal(p.f.axf, "2026-12-13"); assert.equal(p.f.axt, "2026-12-19");
  assert.equal(p.f.st, undefined, "«القادم» في الفترة لا يصبح فلتر حالة");
});

test("أوامر أخرى: التصاريح المنتهية، التعارض، النوع والمحافظة واليوم، وغير المفهوم", () => {
  const a = g.axParse("التصاريح المنتهية", ctx); assert.equal(a.view, "permits"); assert.equal(a.f.axps, "منتهي"); assert.equal(a.f.ptab, "all");
  const b = g.axParse("الأنشطة فيها تعارض", ctx); assert.equal(b.view, "acts"); assert.equal(b.f.st, "cf");
  const c = g.axParse("دروس حولي يوم الجمعة", ctx); assert.equal(c.f.gov, "حولي"); assert.equal(c.f.type, "درس ديني"); assert.equal(c.f.day, "5");
  const d = g.axParse("الهندية", ctx); assert.equal(d.view, "acts"); assert.equal(d.f.comm, "الجالية الهندية");
  const e = g.axParse("مهام هذا الشهر", ctx); assert.equal(e.view, "tasks"); assert.equal(e.f.tkm, "2026-12");
  const x = g.axParse("كيف حالك", ctx); assert.equal(x.view, ""); assert.ok(x.miss.length);
});

test("النشاط داخل الفترة: يوم من أيامه داخل السريان", () => {
  const e = { live:true, start:"2026-12-01", end:"2026-12-31", days:[5] };
  assert.equal(g.axInRange(e, "2026-12-13", "2026-12-19"), true);  // الجمعة 18
  assert.equal(g.axInRange({ ...e, days:[0] }, "2026-12-14", "2026-12-19"), false);
  assert.equal(g.axInRange({ ...e, live:false }, "2026-12-13", "2026-12-19"), false);
  assert.equal(g.axInRange({ ...e, end:"2026-12-10" }, "2026-12-13", "2026-12-19"), false);
});

test("المقارنة: الفرق والنسبة بلا قسمة على صفر", () => {
  assert.equal(g.axDelta(5, 5), "دون تغيير");
  assert.equal(g.axDelta(6, 4), "بزيادة 2، بنسبة 50%");
  assert.equal(g.axDelta(1, 4), "بنقص 3، بنسبة 75%");
  assert.match(g.axDelta(3, 0), /لا نسبة/);
});

test("الذكاء الخارجي موقوف (قرار 10/12/2026): لا نداء لدالة ai من أي وحدة، ولا زر ينتظرها", () => {
  const D = path.join(ROOT, "src/modules"), all = fs.readdirSync(D).filter(f => f.endsWith(".js")).map(f => fs.readFileSync(path.join(D, f), "utf8")).join("\n") + fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8");
  assert.doesNotMatch(all, /functions\.invoke\(\s*["'`]ai["'`]|functions\/v1\/ai\b|\baiCall\(|data-ai(?:wq|lt|req|tr|qa|brief)\b/);
});
