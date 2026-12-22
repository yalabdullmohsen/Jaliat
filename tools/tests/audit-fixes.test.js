// JL-AUDIT (1/12/2026): انحدارات من فحص السجلات وplpgsql_check
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "../..", f), "utf8");

test("إنهاء الجولة: لا إدراج مباشر في notifications (لا سياسة INSERT ⇒ 403)، بل staff_tour_done", () => {
  const s = R("src/modules/add50.js");
  assert.doesNotMatch(s, /from\("notifications"\)\.insert/);
  assert.match(s, /sb\.rpc\("staff_tour_done", \{ p_title:TOURS\[TR\.k\]\.title \}\)/);
  assert.match(R("app.js") + R("app-more.js"), /staff_tour_done/);
});

test("الترحيل: pa_link() نص لا يُسند إلى coord_links، وsermon_confirm بلا sermon_confirm.fri", () => {
  const m = R("docs/migrations/2026-12-01_audit_db_fixes.sql");
  assert.doesNotMatch(m, /coord_links\s*:=\s*pa_link/);
  assert.equal((m.match(/select \* into l from coord_links where token = pa_link\(a\);/g) || []).length, 2);
  assert.doesNotMatch(m, /sermon_confirm\.fri/);
  assert.match(m, /<<sc>>/);
  assert.doesNotMatch(m.split("function public.injaz_public_stats()")[1].split("$function$;")[0], /basma/);
  for (const f of ["permit_check_act", "pa_acc_nr", "pa_rec_ok", "permit_missing", "journey_typical"]) assert.match(m, new RegExp("revoke execute on function[\\s\\S]*public\\." + f + "\\("));
});

test("البوابة: إلغاء طلب التجديد يستدعي portal_me_renew_cancel بالجلسة ورقم الكتاب", () => {
  assert.match(R("portal.html"), /rpc\("portal_me_renew_cancel",\{p_s:S_,p_doc:D\.no\}\)/);
});

test("البوابة: فشل portal_sermon_window لا يعيد الطلب بلا توقف (طلب واحد ومهلة 30 ثانية)", async () => {
  const h = R("portal.html"), a = h.indexOf("let WINP=null"), b = h.indexOf("return WINP}", a) + "return WINP}".length;
  assert.ok(a > 0 && b > a);
  let n = 0, mode = "fail";
  const env = new Function("rpc", "ancSet", "console", "S_", "let WIN=null,WOFF=0;" + h.slice(a, b) + "; return { loadWin, get WIN(){ return WIN; } };")(
    () => { n++; return mode === "fail" ? Promise.reject(new Error("x")) : Promise.resolve({ ok:true, now:new Date().toISOString() }); }, () => {}, { warn(){} }, "tok");
  const r = await Promise.all([env.loadWin(), env.loadWin(), env.loadWin()]);
  assert.deepEqual(r, [null, null, null]); assert.equal(n, 1);
  for (let i = 0; i < 50; i++) assert.equal(await env.loadWin(), null);
  assert.equal(n, 1, "لا طلبات جديدة داخل مهلة الفشل");
  // المستدعون لا يعيدون الرسم إلا عند النجاح
  assert.match(h, /loadWin\(\)\.then\(w=>\{const h=w&&\$\("sm-hero"\)/);
  assert.match(h, /loadWin\(\)\.then\(w=>\{if\(w&&tab==="msg"/);
});
