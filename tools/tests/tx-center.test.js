// v225: مركز المعاملات الموحد — دوال الخادم في الترحيل (قراءة فقط، بصلاحيات المستدعي)، والوحدة add221 مسجّلة بعد add217 بنمط الأغلفة وبلا <style> حرفي
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add221.js"), css = rd("src/modules/add221.css"), sql = rd("docs/migrations/2026-12-10_tx_center.sql");
const body = sql.replace(/--[^\n]*/g, ""); /* الكود دون التعليقات */

test("الدوال بصلاحيات المستدعي، ومعها التراجع، ولا تغيّر أي جدول قائم ولا صلاحية", () => {
  assert.doesNotMatch(body, /security definer/i);
  for (const f of ["tx_rows", "tx_list", "tx_timeline"]) assert.match(body, new RegExp(`function public\\.${f}\\([^)]*\\)[\\s\\S]*?security invoker`), f);
  assert.match(sql, /التراجع/);
  for (const f of ["tx_timeline\\(text\\)", "tx_list\\(jsonb\\)", "tx_rows\\(text\\)", "tx_norm\\(text\\)", "tx_d\\(text\\)"]) assert.match(sql, new RegExp(`drop function if exists public\\.${f}`), f);
  assert.doesNotMatch(body, /\b(alter|drop|truncate)\s+table\b|\binsert\s+into\b|\bupdate\s+public\.|\bdelete\s+from\b|create\s+policy|alter\s+policy/i, "قراءة فقط");
  assert.match(body, /revoke all on function public\.tx_list\(jsonb\) from public, anon/);
  assert.match(body, /revoke all on function public\.tx_timeline\(text\) from public, anon/);
  assert.match(body, /if my_role\(\) is null then return/);
});

test("المعاملة من الروابط الموجودة فعلًا، والمقترح للعرض فقط، بلا أرقام مدنية", () => {
  for (const k of ["a.data->>'doc'", "p.act_id", "watheqa_id", "watheqa_no", "watheqa_docs", "'#wq:'", "permit_grants", "v.parent", "unnest(w.links)", "unnest(w.refs)", "q.data->>'doc'", "wq_track", "portal_profile_requests"]) assert.ok(body.includes(k), k);
  assert.ok(body.includes("'مؤكد'") && body.includes("'مقترح'"));
  assert.match(sql, /regexp_replace\(r\.party, '\\d\{8,\}', '•••', 'g'\)/, "حجب الأرقام الطويلة في الجهة");
  assert.match(sql, /regexp_replace\(r\.subj, '\\d\{8,\}', '•••', 'g'\)/, "حجب الأرقام الطويلة في الموضوع");
  assert.doesNotMatch(body, /\.civil|\.phone|iban/i, "لا رقم مدني ولا هاتف ولا آيبان في المخرجات");
  for (const s of ["إصدار التصريح", "تسجيل الأنشطة من الموافقة", "متابعة الرد على الكتاب", "البت في الطلب", "لا إجراء مطلوب"]) assert.ok(body.includes(`'${s}'`), s);
  assert.match(body, /tx_norm/); assert.match(body, /audit/);
  assert.match(sql, /الاختبار/, "نتائج تقليد الأدوار موثقة");
});

test("الوحدة add221 بعد add217 في البناء، بالأغلفة، وبلا <style> حرفي", () => {
  const b = rd("src/build.py");
  assert.match(b, /def _auto\(ext\)/); /* v227: add218+ تُضم تلقائيًا بعد add217 */
  assert.match(js, /pageOn\("exec", \{ draw:[\s\S]*?pageOn\("txc", \{ draw:/, "سجل الصفحات");
  assert.match(js, /hookOn\("palAll", A0? => \{[\s\S]*?\}, "add221:_palAll221"/, "palAll عبر السجل (ARC-02)");
  assert.match(js, /hookOn\("afterRender:(chain|pre)", function\(v\)\{[\s\S]*?"add221:ar1(:pre)?"\)/, "afterRender عبر سجل hooks (ARC-02)");
  assert.doesNotMatch(js, /<style|createElement\("style"\)/i);
  assert.match(rd("src/modules/add244.js"), /"tx_list"/); /* v402: الجلب في add244 */ assert.match(js, /sb\.rpc\("tx_timeline", \{ p_ref/);
  assert.match(js, /TITLES\.txc/); assert.match(js, /data-nav="txc"/);
  assert.doesNotMatch(js, /sb\.from\([^)]*\)\.(insert|update|upsert|delete)/, "الواجهة لا تكتب شيئًا");
  assert.match(css, /@media \(max-width:760px\)/); assert.match(css, /data-m="detail"/);
  assert.doesNotMatch(css, /#[0-9a-f]{3,6}\b/i, "الألوان من متغيرات الهوية فقط");
});

test("أدوات العرض: الرقم المرجعي والتواريخ والتصفية", () => {
  const S = { canWrite:true }, esc = s => String(s), fmt = s => { const [y, m, d] = s.split("-"); return `${d}/${m}/${y}`; }, t12 = t => t;
  const g = new Function("S", "esc", "fmt", "t12", js.slice(js.indexOf("const TX_SRC"), js.indexOf("/* بعد خطأ الخادم لا إعادة")) + "; return { txTone, txFilterOn, txPayload, txWhen, txTx, txNo };")(S, esc, fmt, t12);
  assert.equal(g.txTone({ late:2, open:true }), "bad"); assert.equal(g.txTone({ late:0, open:true }), "warn"); assert.equal(g.txTone({ late:0, open:false, status:"سارية" }), "ok");
  assert.equal(g.txFilterOn({ src:"", status:"", late:false, owner:"", q:"  " }), false);
  assert.deepEqual(g.txPayload({ src:"wq", status:"", late:true, owner:"me", q:" الهنديه " }), { src:"wq", owner:"me", late:true, q:"الهنديه" });
  assert.equal(g.txWhen("2026-11-25T09:40"), "25/11/2026 · 09:40"); assert.equal(g.txWhen("2026-11-25"), "25/11/2026");
  assert.equal(g.txTx("أقرب تصريح ينتهي 2026-12-18"), "أقرب تصريح ينتهي 18/12/2026");
  assert.match(g.txNo("2611-7001"), /dir="ltr"/); assert.match(g.txNo("ط-41"), /dir="rtl"/);
});

test("app.js مبني من المصدر، وسجل التحديثات بالعربية، وأداة الصور تقلّد الدالتين", () => {
  assert.ok((rd("app.js") + rd("app-more.js")).includes("مركز المعاملات"));
  const ar = JSON.parse(rd("src/modules/chlog_ar.json")); const k = Object.keys(ar).find(x => x.startsWith("v225:"));
  assert.ok(k && /[\u0600-\u06FF]/.test(ar[k]));
  const fake = rd("tools/e2e/fake.js"), seed = rd("tools/e2e/seed.js");
  assert.match(fake, /tx_list: a =>/); assert.match(fake, /tx_timeline: a =>/); assert.match(seed, /__DB\.tx = \[/);
  assert.doesNotMatch(seed, /\b\d{12}\b/, "لا أرقام مدنية في البيانات الاصطناعية");
});

test("بعد خطأ الخادم لا يُعاد الجلب تلقائيًا قبل دقيقة", () => {
  const src = js.slice(js.indexOf("function txEnsure(){"), js.indexOf("async function txTimeline")); let n = 0;
  const run = TX => { n = 0; new Function("TX", "txLoad", "S", src + "; try { txEnsure(); } catch (e) {}")(TX, () => { n++; return Promise.resolve(); }, {}); return n; };
  assert.equal(run({ err:"خطأ", errAt:Date.now() }), 0); assert.equal(run({ err:"خطأ", errAt:Date.now() - 61e3 }), 1); assert.equal(run({}), 1); assert.equal(run({ busy:true }), 0);
});
