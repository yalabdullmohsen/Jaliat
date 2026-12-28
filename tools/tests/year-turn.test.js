/* تحويل السنة والشهر، وتطابق كشف المكافآت مع السجلات، وسلامة ما يُطبع ويُصدَّر. بيانات وهمية. */
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs");
const src = n => fs.readFileSync(`src/modules/add${n}.js`, "utf8"), base = fs.readFileSync("src/base/index.html", "utf8");
const line = (s, a) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i, s.indexOf("\n", i)); };
const dates = [line(base, "const isoOf ="), line(base, "const dOf ="), line(src(11), "const addDays =")].join("\n");
const pad = n => String(n).padStart(2, "0");
const pid = n => String(280000000000 + n);

test("الشهر السابق صحيح في كل يوم من 2026 و2027، ومنها 31 ديسمبر و1 يناير", () => {
  const f = new Function("pad", "TODAY", `${dates}\n${line(src(96), "const mPrev =")}\nreturn mPrev();`);
  for (const d = new Date(Date.UTC(2026, 0, 1)); d.getUTCFullYear() < 2028; d.setUTCDate(d.getUTCDate() + 1)) {
    const y = d.getUTCFullYear(), m = d.getUTCMonth(), want = m ? `${y}-${pad(m)}` : `${y - 1}-12`;
    assert.equal(f(pad, d.toISOString().slice(0, 10)), want, d.toISOString().slice(0, 10)); }
});

function sheet(kh, rows, y = 2027, m = 0){
  const s = src(9), cut = (a, b) => s.slice(s.indexOf(a), s.indexOf(b)), SR = { rows:new Map(rows.map(r => [r.fri + "|" + r.kh_id, r])) };
  const ctx = { pad, S:{ khatibs:new Map(kh) }, SR, SR_KWD:20, srMonth:() => [y, m], nkey:x => String(x || "").trim(), fmt:x => x, arCount:(n, w) => n + " " + w };
  return new Function(...Object.keys(ctx), `${dates}\n${line(s, "function fridays")}\n${line(s, "const srPendingReward")}\n${cut("function srPerson", "function srMissing")}\nreturn { srSheet, srIssues, fridays };`)(...Object.values(ctx)); }

test("79 مسجدًا في خمس جمع يناير 2027: الكشف يساوي السجلات خطبةً خطبةً", () => {
  const kh = Array.from({ length:79 }, (_, i) => ["k" + i, { mosque:"مسجد " + i, pri:"خطيب " + i, pid:pid(i), bak:"احتياط " + i, bid:pid(500 + i) }]);
  const F = sheet(kh, []).fridays(2027, 0); assert.deepEqual([F.length, F[0], F.at(-1)], [5, "2027-01-01", "2027-01-29"]);
  const rows = []; kh.forEach(([id, k], i) => F.forEach((fri, j) => { const who = (i + j) % 11 === 0 ? "none" : (i + j) % 7 === 0 ? "bak" : (i + j) % 13 === 0 ? "other" : "pri";
    rows.push({ fri, kh_id:id, who, src:(i + j) % 17 === 0 ? "held" : (i + j) % 19 === 0 ? "swap" : null, name:who === "pri" ? k.pri : who === "bak" ? k.bak : who === "other" ? "بديل " + i : "", pid:who === "pri" ? k.pid : who === "bak" ? k.bid : who === "other" ? pid(900 + i) : "" }); }));
  rows.push({ fri:"2026-12-25", kh_id:"k1", who:"pri", name:"خطيب 1", pid:pid(1) }, { fri:"2027-02-05", kh_id:"k1", who:"pri", name:"خطيب 1", pid:pid(1) });
  const due = rows.filter(r => r.fri.startsWith("2027-01") && r.who !== "none" && !r.src), by = new Map(); for (const r of due) by.set(r.pid, (by.get(r.pid) || 0) + 1);
  const L = sheet(kh, rows).srSheet(); assert.equal(L.length, by.size); for (const p of L) assert.deepEqual([p.n, p.sum], [by.get(p.pid), by.get(p.pid) * 20], p.name);
});

test("خطبة السابق لا تُكتب باسم الخطيب الجديد، ولو كان أحدهما بلا رقم مدني", () => {
  const fri = "2027-01-01", row = x => ({ fri, kh_id:"a", who:"pri", ...x }), one = (k, r) => sheet([["a", { mosque:"م", ...k }]], [row(r)]).srSheet()[0];
  let p = one({ pri:"الجديد", pid:"" }, { name:"السابق", pid:pid(1) }); assert.deepEqual([p.name, p.pid], ["السابق", pid(1)]);
  p = one({ pri:"الجديد", pid:pid(2) }, { name:"السابق", pid:"" }); assert.deepEqual([p.name, p.pid], ["السابق", ""]);
  p = one({ pri:"الاسم بعد التصحيح", pid:pid(3) }, { name:"الاسم قبله", pid:pid(3) }); assert.deepEqual([p.name, p.pid], ["الاسم بعد التصحيح", pid(3)]);
});

test("الكشف الرسمي كامل ولو كان في الشاشة بحث", () => {
  const s = src(38), RH = { q:"أحمد", rows:[["أحمد", "بنك أ"], ["خالد", "بنك أ"], ["سالم", "بنك ب"]].map(([name, bank], i) => ({ month:"2026-12", name, bank, cid:pid(i), iban:"" })) };
  const f = new Function("RH", "qhas", "BANK_ORD", s.slice(s.indexOf("function rhGroups"), s.indexOf("function rhPeriod")) + "return rhGroups;")(RH, (t, q) => t.includes(q), []);
  const n = G => G.reduce((x, g) => x + g[1].length, 0); assert.equal(n(f("2026-12")), 1); assert.equal(n(f("2026-12", true)), 3);
  assert.match(s, /rhGroups\(RH\.m, true\); const wb/); assert.match(line(s, "  if (D.rhprint"), /RH\.q = ""; render\(\);[^]*printSheet\(\)/);
});

test("التسجيلات تنتقل إلى الشهر الجديد مع أول تسجيل فيه، ولا تنتقل عن شهر اختاره الموظف", () => {
  const s = src(70), S = { srecs:[{ fri:"2026-12-25" }] };
  const roll = new Function("S", "jlSec", "srMonthDate70", "srMonthDept70", "srMonthKey70", line(s, "function srMonthRoll70") + "return srMonthRoll70;")(S, () => "com_m", () => "2027-01", () => true, r => r.fri.slice(0, 7));
  const m = { auto:true, choice:"2026-12" }; roll(m); assert.equal(m.choice, "2026-12"); S.srecs.push({ fri:"2027-01-01" }); roll(m); assert.equal(m.choice, "2027-01");
  const mine = { auto:false, choice:"2026-12" }; roll(mine); assert.equal(mine.choice, "2026-12");
});

/* ما يُعدّ مسجلًا في التنبيه والتقرير هو ما يدخل الكشف: لا المعلّق ولا المقترح */
const PEND = line(src(9), "const srPendingReward"), W = [["a", "pri", null], ["b", "none", null], ["c", "pri", "held"], ["d", "pri", "auto"]];
const rowsOf = fri => new Map(W.map(([id, who, s]) => [fri + "|" + id, { fri, kh_id:id, who, src:s, name:"خطيب " + id, amount:who === "none" ? 0 : 20 }]));

test("«خطب في الكشف بلا تسجيل» لا تعدّ ما لم تُلقَ ولا المعلّق ولا المقترح", () => {
  const s = src(365), i = s.indexOf("function vRewards()"), f = "2027-01-01", kh = W.map(([id]) => [id, { mosque:"مسجد " + id, pri:"الأساسي " + id }]);
  const ctx = { vRewardsApr:() => "", SR:{ loaded:true, rows:rowsOf(f) }, srMonth:() => [2027, 0], fridays:() => [f], SERM_SINCE:"2027-01-01", TODAY:"2027-01-02", RM:{ ym:"2027-01", L:[], at:Date.now() }, rmLoad(){}, nkey:x => x, khList:() => kh, esc:x => x, fmt:x => x };
  const h = new Function(...Object.keys(ctx), `${PEND}\n${s.slice(i)}\nreturn vRewards();`)(...Object.values(ctx));
  assert.match(h, /chip warn">1</); assert.match(h, /خطيب a/); assert.doesNotMatch(h, /مسجد [bcd]/);
});

test("التقرير الشهري يحتسب المؤكد وحده، عددًا ومبلغًا", () => {
  const s = src(11), i = s.indexOf("function reportHTML(ym)"), S = { E:[], docs:[], att:[], reqs:[], byId:new Map() };
  const ctx = { pad, S, SR:{ rows:rowsOf("2027-01-01") }, esc:x => String(x), secOrg:() => "", jlFri:() => true, GOVS:[], fmt:x => x };
  const h = new Function(...Object.keys(ctx), `${dates}\n${PEND}\n${s.slice(i, s.indexOf("function reportDownload"))}\nreturn reportHTML("2027-01");`)(...Object.values(ctx));
  const cells = t => [...h.slice(h.indexOf(t)).split("</table>")[0].matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map(m => m[1]);
  assert.equal(cells("<h2>ملخص الشهر").at(-1), "1"); assert.deepEqual(cells("<h2>خطب الجمعة</h2>"), ["1", "0", "0", "1", "20.000"]);
});

test("تذكير جمعة 1/1/2027: يعدّ ما ينتظر الموظف وحده، ويدل على زر موجود", () => {
  const s = line(src(15), "  if (TODAY > SERM_SINCE"), run = (SR, TODAY = "2027-01-02", td = 6) => { const P = [];
    new Function("P", "td", "pad", "TODAY", "SERM_SINCE", "SR", "S", "fmt", `${dates}\n${PEND}\n${s}`)(P, td, pad, TODAY, "2027-01-01", SR, { khatibs:new Map([...W, ["e"]].map(([id]) => [id, {}])) }, x => x); return P; };
  const P = run({ loaded:true, ok:true, rows:rowsOf("2027-01-01") }); assert.match(P[0].t, /2027-01-01 \(2 غير مسجلة\)/);   /* المقترح d، وe بلا سجل */
  assert.doesNotMatch(P[0].s, /تعبئة تلقائية/); for (const b of ["مراجعة الشهر", "تأكيد المحدَّد"]) { assert.ok(P[0].s.includes(b)); assert.ok((src(9) + src(452)).includes(b)); }
  assert.equal(run({ loaded:true, ok:false, rows:new Map() }).length, 0, "قراءة لم تكتمل لا تُعدّ نقصًا");
});
test("فحص الخطب بلا تسجيل: فشله يُقال ويُعاد، ويتجدد بعد دقيقة", async () => { const s = src(365), i = s.indexOf("const RM ="), f = "2027-01-01"; let now = 1e6, calls = 0, err = { message:"x" }, renders = 0;
  const q = { select:() => q, eq:() => q, gte:() => q, lte:() => q, limit:async () => { calls++; return err ? { error:err } : { data:[] }; } };
  const ctx = { vRewardsApr:() => "", SR:{ loaded:true, rows:new Map([[f + "|k1", { who:"pri", name:"خطيب" }]]) }, srMonth:() => [2027, 0], fridays:() => [f], SERM_SINCE:"2027-01-01", TODAY:"2027-01-02", sb:{ from:() => q }, logErr(){}, S:{ view:"rewards" }, $:() => ({ hidden:true }), render:() => renders++, srPendingReward:() => false, nkey:x => x, khList:() => [["k1", { mosque:"مسجد" }]], esc:x => x, fmt:x => x, Date:{ now:() => now } };
  const v = new Function(...Object.keys(ctx), s.slice(i) + "\nreturn vRewards;")(...Object.values(ctx)), tick = () => new Promise(r => setImmediate(r));
  assert.equal(v(), ""); await tick(); assert.equal(renders, 1); assert.match(v(), /تعذّر فحص/); assert.equal(calls, 1, "لا إعادة قبل دقيقة"); err = null; now += 61e3; v(); await tick(); assert.equal(calls, 2); assert.match(v(), /خطب في الكشف بلا تسجيل/); });
