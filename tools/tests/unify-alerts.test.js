// v244: منظومة التنبيهات الموحدة (alertKey) والإغلاق الإداري — الدوال النقية في add244 وترحيل tx_admin_close
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add244.js"), css = rd("src/modules/add244.css"), sql = rd("docs/migrations/2026-12-10_tx_admin_close.sql");
const pure = js.slice(js.indexOf("/*AK-PURE*/"), js.indexOf("/*AK-PURE-END*/"));
const { akKey, akDedupe, akOthers, akMutedSt } = new Function(pure + "; return { akKey, akDedupe, akOthers, akMutedSt };")();
const body = sql.replace(/--[^\n]*/g, "");

test("المفتاح الموحد: الحالة نفسها من كل مصدر تعطي المفتاح نفسه", () => {
  const ctx = { permitAct: r => r === "P-1" ? "a1" : "", reqId: r => r === "ط-41" ? "r1" : "", wqId: r => r === "2612-5" ? "w5" : "", wqApproval: id => id === "w9" ? "2611-77" : "" };
  const same = (...ks) => { for (const k of ks) assert.equal(k, ks[0]); return ks[0]; };
  assert.equal(same(akKey({ kind:"task_overdue", ref:"7" }, "radar"), akKey({ k:"task", id:7 }, "inbox"), akKey({ open:"task:7", t:"مهمة" }, "home")), "task:7");
  assert.equal(same(akKey({ kind:"approval_no_permit", ref:"2611-77" }, "radar"), akKey({ kind:"approval_no_permit", ref:"2611-77" }, "oblig"),
    akKey({ k:"permit", id:"wqw9" }, "inbox", ctx), akKey({ ref:"ap:2611-77" }, "tx")), "approval:2611-77");
  assert.equal(same(akKey({ kind:"permit_expiring", ref:"a1" }, "radar"), akKey({ kind:"permit_expiry", ref:"P-1" }, "oblig", ctx), akKey({ open:"act:a1", t:"ينتهي التصريح P-1" }, "home")), "permit_end:a1");
  assert.equal(same(akKey({ kind:"coord_request", view:"inbox", ref:"r1" }, "radar"), akKey({ kind:"request_reply", view:"inbox", ref:"ط-41" }, "oblig", ctx),
    akKey({ k:"req", id:"r1" }, "inbox"), akKey({ open:"req:r1" }, "home"), akKey({ ref:"rq:r1" }, "tx")), "request:r1");
  assert.equal(same(akKey({ kind:"booking_urgent", ref:"41" }, "radar"), akKey({ k:"bk", id:41 }, "inbox"), akKey({ open:"bk:41" }, "home")), "booking:41");
  assert.equal(same(akKey({ kind:"finance_gap", ref:"2026-10" }, "radar"), akKey({ kind:"reward_month", ref:"2026-10" }, "oblig")), "month:2026-10");
  assert.equal(akKey({ kind:"wq_no_follow", ref:"2612-5" }, "oblig", ctx), akKey({ ref:"wq:w5" }, "tx"));
  assert.notEqual(akKey({ open:"act:a1", t:"يبدأ درس" }, "home"), "permit_end:a1", "بداية نشاط ليست انتهاء تصريح");
});

test("بلا تكرار، والمؤجل أو المغلق في الرادار لا يظهر في البقية", () => {
  const L = [{ k:"a" }, { k:"b" }, { k:"a" }, { k:"c" }];
  const r = akDedupe(L, x => x.k, k => k === "c");
  assert.deepEqual(r.list.map(x => x.k), ["a", "b"]); assert.equal(r.hidden, 1);
  assert.equal(akMutedSt({ st:"snoozed" }), true); assert.equal(akMutedSt({ st:"closed" }), true); assert.equal(akMutedSt({ st:"open" }), false); assert.equal(akMutedSt(null), false);
  assert.deepEqual(akOthers(new Set(["inbox", "radar", "oblig"]), "inbox"), ["radar", "oblig"], "الشاشة الحالية لا توسم نفسها، والترتيب ثابت");
});

test("الأغلفة على دوال الرسم فقط، ومكشوف window.alertKey، وبلا <style> حرفي ولا كتابة مباشرة", () => {
  assert.match(js, /hookOn\("vHome", h =>/); for (const f of ["vOblig"]) assert.match(js, new RegExp(`const _${f}244 = ${f};|function ${f}\\(\\)\\s*\\{[^\\n]*${f}Base\\.apply`), f); assert.match(js, /function axNext\(c\)\{ const o = axNext0\.apply/); /* الغلاف إما التقاط كلاسيكي أو دالة مسماة فوق ${f}Base (D-02) */
  assert.match(js, /hookOn\("afterRender:(chain|pre)", function\(v\)\{[\s\S]*?"add244:ar1(:pre)?"\)/, "afterRender عبر سجل hooks (ARC-02)");
  assert.match(rd("src/modules/add238.js"), /akTags\(ak, "radar"\)/, "rd2Card: وسم المصادر الأخرى صار داخل التعريف الواحد في add238 (D-02)");
  assert.match(js, /Object\.assign\(window, \{ alertKey/);
  assert.match(js, /rpcList\(TX\.fn \|\| "tx_list_cls"/); /* v249 */ assert.match(js, /TX\.fn = "tx_list"/, "رجوع إلى tx_list إن لم يُطبّق الترحيل");
  assert.match(js, /"tx_admin_close" : "tx_admin_reopen"/); assert.match(js, /why\.length < 5/);
  assert.match(js, /procState/); assert.match(js, /procFromRadar/);
  assert.doesNotMatch(js, /<style|createElement\("style"\)/i);
  assert.doesNotMatch(js, /sb\.from\([^)]*\)\.(insert|update|upsert|delete)/, "لا كتابة مباشرة في الجداول");
  assert.doesNotMatch(js, /radar_snooze|radar_close|permit_issue|pIssue/, "لا تأجيل ولا إغلاق للرادار ولا إصدار تصاريح من الوحدة");
  assert.match(css, /var\(--gold-soft\)/); assert.match(css, /@media \(max-width:760px\)/); assert.doesNotMatch(css, /#[0-9a-f]{3,6}\b/i, "ألوان الهوية بالمتغيرات");
});

test("الترحيل: جدول إلحاقي، دالتا كتابة بفحص صريح، tx_list بلا حذف، والتراجع موثق", () => {
  assert.match(body, /create table if not exists public\.tx_admin_close/);
  assert.match(body, /check \(length\(btrim\(reason\)\) >= 5\)/);
  assert.match(body, /enable row level security/); assert.match(body, /for select to authenticated/);
  assert.doesNotMatch(body, /for (insert|update|delete|all) to/i, "لا سياسة كتابة: الإلحاق عبر الدالتين فقط");
  assert.match(body, /revoke all on public\.tx_admin_close from anon, public, authenticated/);
  assert.match(body, /function public\.tx_admin_close\(p_ref text, p_reason text\)[\s\S]*?security definer[\s\S]*?my_role\(\) not in \('admin', 'editor'\)[\s\S]*?dept_ok\(d\)/);
  assert.match(body, /function public\.tx_admin_reopen\(p_ref text, p_reason text\)[\s\S]*?security definer[\s\S]*?my_role\(\) is distinct from 'admin'/);
  assert.match(body, /function public\.tx_list_cls\(p_filter jsonb[^)]*\)[\s\S]*?security invoker/);
  assert.match(body, /create or replace function public\.tx_list\(p_filter jsonb/); assert.doesNotMatch(body, /drop function/i, "بلا حذف دوال في التطبيق");
  assert.match(body, /permit_epoch/, "الحد نفسه في الرادار والالتزامات");
  assert.doesNotMatch(body, /\bupdate\s+public\.|\bdelete\s+from\b|insert\s+into\s+(?!tx_admin_close)/i, "لا يغيّر أي سجل أصلي");
  assert.match(sql, /التراجع/); assert.match(sql, /drop function if exists public\.tx_list_cls\(jsonb\)/); assert.match(sql, /الاختبار/);
});
