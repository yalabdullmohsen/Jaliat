// ENJ-ARC-05: الجلب الكامل على دفعات (sbAll) مع حد خادم للصفوف، ببيانات اصطناعية تتجاوز 1000 و5000 و10000 صف
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "../../src/modules/add213.js"), "utf8");

// خادم وهمي يحاكي PostgREST: حد أقصى للصفوف لكل طلب، count=exact، ترتيب، فلترة، وخطأ اختياري
function fakeSb(rows, { maxRows = 1000, failAt = -1, failTimes = 1, lieCount = null, mutateAt = -1 } = {}) {
  const calls = []; let fails = 0;
  return { calls, from(table) {
    const st = { table, count:false, ord:[], filt:[] };
    const q = {
      select(_c, opt){ st.count = !!(opt && opt.count === "exact"); return q; },
      order(c, o){ st.ord.push([c, o.ascending]); return q; },
      gte(c, v){ st.filt.push(r => r[c] >= v); return q; },
      async range(a, b){
        calls.push({ a, b, ord:st.ord.map(x => x[0]).join(",") });
        if (failAt >= 0 && calls.length - 1 >= failAt && fails < failTimes) { fails++; return { data:null, error:{ message:"boom" } }; }
        if (mutateAt >= 0 && calls.length - 1 === mutateAt) rows.unshift({ id:0, month:"2027-01", amount:20 });
        let L = rows.filter(r => st.filt.every(f => f(r)));
        L = [...L].sort((x, y) => { for (const [c, asc] of st.ord) { if (x[c] !== y[c]) return (x[c] > y[c] ? 1 : -1) * (asc ? 1 : -1); } return 0; });
        const end = Math.min(b, a + maxRows - 1);
        return { data:L.slice(a, end + 1), error:null, count:st.count ? (lieCount ?? L.length) : null };
      } };
    return q; } };
}
const load0 = sb => new Function("sb", "logErr", "toast", "RH", src + "; return { sbAll, rhGuard };")(sb, () => {}, () => {}, { complete:undefined });
const load = sb => { const m = load0(sb); const f = m.sbAll; m.sbAll = (t, o) => f(t, { delay:0, ...(o || {}) }); return m; };
const mk = n => Array.from({ length:n }, (_, i) => ({ id:i + 1, month:"2026-" + String(1 + (i % 12)).padStart(2, "0"), amount:20 }));

for (const n of [999, 1000, 1001, 5001, 10001]) {
  test(`يجلب ${n} صفًا كاملة رغم حد الخادم 1000`, async () => {
    const sb = fakeSb(mk(n)); const { sbAll } = load(sb);
    const r = await sbAll("reward_history", { order:[["month", false]] });
    assert.equal(r.data.length, n); assert.equal(r.count, n); assert.equal(r.complete, true);
    assert.equal(new Set(r.data.map(x => x.id)).size, n, "لا تكرار ولا فقد بين الدفعات");
    assert.equal(r.data.reduce((s, x) => s + x.amount, 0), n * 20, "الإجمالي المالي صحيح");
    assert.ok(sb.calls.every(c => c.ord.endsWith("id")), "ترتيب ثابت بمفتاح فريد في كل دفعة");
  });
}

test("يعمل مع حد خادم أصغر من حجم الدفعة (500)", async () => {
  const r = await load(fakeSb(mk(2284), { maxRows:500 })).sbAll("reward_history");
  assert.equal(r.data.length, 2284); assert.equal(r.complete, true);
});

test("العدد لا يطابق المجلوب = غير مكتمل", async () => {
  const r = await load(fakeSb(mk(1500), { lieCount:1600 })).sbAll("reward_history");
  assert.equal(r.complete, false);
});

test("فشل اتصال عابر في دفعة وسطى: إعادة المحاولة تكمل الجلب", async () => {
  const r = await load(fakeSb(mk(3000), { failAt:1, failTimes:2 })).sbAll("reward_history");
  assert.equal(r.complete, true); assert.equal(r.data.length, 3000);
});

test("فشل اتصال مستمر: complete=false مع الخطأ ولا إجمالي", async () => {
  const r = await load(fakeSb(mk(3000), { failAt:1, failTimes:99 })).sbAll("reward_history");
  assert.equal(r.complete, false); assert.ok(r.error);
});

test("تغيّر البيانات أثناء الترقيم (إضافة صف): يُكتشف ويُعاد الجلب فيكتمل بلا تكرار ولا فقد", async () => {
  const rows = mk(2500); const r = await load(fakeSb(rows, { mutateAt:1 })).sbAll("reward_history", { order:[["month", false]] });
  assert.equal(r.complete, true); assert.equal(r.data.length, 2501); assert.equal(new Set(r.data.map(x => x.id)).size, 2501);
});

test("CI: لا حد ثابت أكبر من 1000 في الوحدات (يُقتطع صامتًا)، والجلب الكبير عبر sbAll", () => {
  const dir = path.join(__dirname, "../../src/modules"), bad = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) {
    const t = fs.readFileSync(path.join(dir, f), "utf8");
    for (const m of t.matchAll(/\.limit\((\d+)\)/g)) if (+m[1] > 1000) bad.push(f + ": limit(" + m[1] + ")");
  }
  const base = fs.readFileSync(path.join(__dirname, "../../src/base/index.html"), "utf8");
  for (const m of base.matchAll(/\.limit\((\d+)\)/g)) if (+m[1] > 1000) bad.push("index.html: limit(" + m[1] + ")");
  assert.deepEqual(bad, []);
});

test("max يحترم الحد المقصود ويُعلَّم الناقص", async () => {
  const r = await load(fakeSb(mk(800))).sbAll("permit_grants", { max:500 });
  assert.equal(r.data.length, 500); assert.equal(r.complete, false);
});

test("الفلترة والمفتاح البديل (cid)", async () => {
  const rows = Array.from({ length:1200 }, (_, i) => ({ cid:"c" + String(i).padStart(5, "0"), day:i }));
  const r = await load(fakeSb(rows)).sbAll("khatib_bank", { key:"cid", filter:q => q.gte("day", 200) });
  assert.equal(r.data.length, 1000); assert.equal(r.complete, true);
});

test("الحارس المالي يمنع الاعتماد والتصدير على بيانات ناقصة", () => {
  const msgs = [], RH = { complete:false };
  const g = new Function("sb", "logErr", "toast", "RH", src + "; return rhGuard;")({}, () => {}, m => msgs.push(m), RH);
  assert.equal(g(), false); assert.match(msgs[0], /لم تكتمل/);
  RH.complete = true; assert.equal(g(), true);
});

test("مواقع الجلب المالية والأساسية تستخدم sbAll لا limit ثابتًا", () => {
  const M = f => fs.readFileSync(path.join(__dirname, "../../src/modules", f), "utf8");
  assert.match(M("add215.js"), /sbAll\("reward_history"/); assert.match(M("add38.js"), /rhGuard\(\)/);
  assert.match(M("add9.js"), /sbAll\("sermons"\)/);
  assert.doesNotMatch(M("add38.js") + M("add215.js") + M("add9.js"), /from\("(reward_history|sermons)"\)\.select\([^)]*\)[^;]*\.limit\(/);
  assert.match(M("add22.js"), /LC_TABS\.map\(t => sbAll\(t\)\)/);
});

test("DATA-07: اعتماد الكشف عبر دالة الخادم reward_approve لا بالكتابة المباشرة في reward_history", () => {
  const t = fs.readFileSync(path.join(__dirname, "../../src/modules/add38.js"), "utf8");
  assert.match(t, /sb\.rpc\("reward_approve"/);
  assert.doesNotMatch(t, /from\("reward_history"\)\.(upsert|insert|update|delete)\(/);
  const mig = fs.readFileSync(path.join(__dirname, "../../docs/migrations/2026-12-09_reward_approvals.sql"), "utf8");
  for (const k of ["reward_approvals", "reward_history_lock", "reward_approve", "التراجع"]) assert.ok(mig.includes(k), k);
});

test("قرار المالك: لا حذف مباشر لسجل خطبة من الواجهة؛ طلب إلغاء بسبب يعتمده المدير", () => {
  const t = fs.readFileSync(path.join(__dirname, "../../src/modules/add214.js"), "utf8") + fs.readFileSync(path.join(__dirname, "../../src/modules/add9.js"), "utf8");
  assert.match(t, /sermon_correction_request/); assert.match(t, /sermon_correction_decide/);
  assert.match(t, /async function srSet/); assert.match(t, /async function srUnAuto/);
  assert.doesNotMatch(t, /from\("sermons"\)\.delete\(/);
  const b = fs.readFileSync(path.join(__dirname, "../../src/build.py"), "utf8"); assert.ok(b.indexOf("add214.js") > b.indexOf("add9.js"));
});

test("قرار المالك: الآيبان الكامل لا يُقرأ مباشرة؛ غير المخولين يرون آخر 4 أرقام، والتصدير المالي محروس", async () => {
  const dir = path.join(__dirname, "../../src/modules"), all = fs.readdirSync(dir).filter(f => f.endsWith(".js")).map(f => [f, fs.readFileSync(path.join(dir, f), "utf8")]);
  for (const [f, t] of all) {
    assert.doesNotMatch(t, /from\("(khatib_bank|reward_history)"\)\.(upsert|insert|update)\(/, f + ": كتابة مباشرة بدل bank_upsert/reward_approve");
    for (const m of t.matchAll(/sbAll\("(khatib_bank|reward_history)"(, \{[^}]*\})?\)/g)) if (f !== "add38.js") assert.match(m[0], /select:/, f + ": قراءة بلا أعمدة صريحة");
  }
  const s = fs.readFileSync(path.join(dir, "add215.js"), "utf8"), a38 = fs.readFileSync(path.join(dir, "add38.js"), "utf8"), ibReal = new Function(a38.match(/function ibanOk\(i\)[\s\S]*?return m === 1; }/)[0] + "; return ibanOk;")();
  const M = new Function("S", "sb", "toast", "sbAll", "ibanOk", "RH", "rhLoad", "vRewardHist", "rhPerson", "document", "const hookOn = () => {};" + s + "; return { ibMask, ibanOk, finExportGuard, canIbanView };")({ perms:[] }, {}, () => {}, async () => ({}), ibReal, {}, null, () => "", () => {}, { addEventListener(){} });
  assert.equal(M.ibMask({ iban_last4:"1234", iban_ok:true }), "•••• 1234"); assert.equal(M.ibMask({ iban_last4:"1234", iban_ok:false }), "×××× 1234");
  assert.equal(M.ibanOk("•••• 1234"), true); assert.equal(M.ibanOk("×××× 1234"), false); assert.equal(M.canIbanView(), false); assert.equal(await M.finExportGuard(), false);
  assert.match(fs.readFileSync(path.join(dir, "add38.js"), "utf8"), /!\(await finExportGuard\("/); assert.match(fs.readFileSync(path.join(dir, "add55.js"), "utf8"), /!\(await finExportGuard\("/);
});

test("v226: صلاحيات الآيبان والتصدير مستقلة، ولا تصدير بلا تسجيل مؤكد", async () => {
  const s = require("fs").readFileSync(require("path").join(__dirname, "../../src/modules/add215.js"), "utf8");
  const mk = (perms, calls, reply = {}) => new Function("S", "sb", "toast", "sbAll", "ibanOk", "RH", "rhLoad", "vRewardHist", "rhPerson", "document", "logErr", "const hookOn = () => {};" + s + "; return { finExportGuard, canIbanView };")({ perms }, { rpc:(f, a) => { calls.push([f, a]); return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply); } }, () => {}, async () => ({}), () => true, {}, null, () => "", () => {}, { addEventListener(){} }, () => {});
  const c1 = []; const a = mk(["iban_edit"], c1); assert.equal(a.canIbanView(), false); assert.equal(await a.finExportGuard("x"), false); assert.equal(c1.length, 0);
  const c2 = []; const b = mk(["fin_export"], c2); assert.equal(b.canIbanView(), false); assert.equal(await b.finExportGuard("reward_history_xls"), true); assert.deepEqual(c2[0], ["fin_export_log", { p_scope:"reward_history_xls", p_rows:0 }]);
  const c = mk(["iban_view"], []); assert.equal(c.canIbanView(), true); assert.equal(await c.finExportGuard(), false);
  for (const bad of [{ error:{ message:"x" } }, new Error("offline")]) assert.equal(await mk(["fin_export"], [], bad).finExportGuard("x"), false, "تعذّر التسجيل يمنع الملف");
});
