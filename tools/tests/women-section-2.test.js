// JL-WOMEN-2: البوابة ووثيقة والإشعارات والنسخة الاحتياطية لكل قسم، وخطب الجمعة لقسم الرجال وحده (قرار يوسف 2026-12-02).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");
const UP = rd("docs/migrations/2026-12-02_women_section_2.sql");
const DOWN = rd("docs/migrations/2026-12-02_women_section_2.down.sql");
const code = s => s.replace(/^--.*$/gm, "");

test("الهجرة آمنة: لا حذف صفوف ولا جداول ولا أعمدة ولا سياسات ولا دوال", () => {
  assert.doesNotMatch(code(UP), /\b(delete\s+from|truncate|drop\s+(table|column|policy|function))\b/i);
  assert.doesNotMatch(code(DOWN), /\b(delete\s+from|truncate|drop\s+(table|column))\b/i);
});

test("RLS: دوال البوابة تحت دور بلا BYPASSRLS، والقسم من حساب المنسق للمعاملة وحدها", () => {
  assert.match(UP, /create role jl_portal nologin inherit nobypassrls/);
  assert.match(UP, /dept = \(select public\.cur_dept\(\)\) and \(public\.dept_ok\(dept\) or current_user = ''jl_portal''\)/);
  assert.match(UP, /perform pg_catalog\.set_config\('app\.dept', a\.dept, true\);/);
  const pa = UP.split("create or replace function public.pa_acc(")[1].split("$b$ $x$")[0];
  assert.doesNotMatch(pa, /set search_path/i, "بلا SET في pa_acc وإلا أُلغي app.dept عند خروجها");
  assert.match(pa, /public\.portal_sessions s join public\.portal_accounts x/, "أسماء مؤهّلة بدل search_path");
});

test("خطب الجمعة لقسم الرجال وحده: سياسة مقيِّدة على جداول الخطب، ودوالها فارغة للقسم النسائي بلا رسالة خطأ", () => {
  assert.match(UP, /create policy jl_friday_men on public\.%I as restrictive for all using \(dept = ''com_m''\) with check \(dept = ''com_m''\)/);
  for (const t of ["khatibs", "sermons", "khatib_bank", "reward_history", "friday_topics", "sermon_recs"]) assert.ok(UP.includes(`'${t}'`));
  assert.match(UP, /if not public\.jl_is_men\(\) then return null; end if; return/);
  assert.match(UP, /if public\.jl_acc_dept\(\$1\) <> ''com_m'' then return %s;/);
});

test("الإشعارات: دورة لكل قسم، ومستلمو كل قسم وحده، وما يخص الخطب لقسم الرجال", () => {
  assert.match(UP, /foreach d in array %s loop perform set_config\(''app\.dept'', d, true\)/);
  assert.match(UP, /'portal_topic_push','portal_sermon_window_push','portal_sreport_remind'\) then 'array\[''com_m''\]'/);
  assert.match(UP, /and public\.jl_rcpt\(p\.dept\)/);
  assert.match(UP, /perform public\.jl_row_dept\(to_jsonb\(new\)\);/);
});

test("النسخة اليومية تحمل قسم كل صف، ووثيقة تنسب الكتاب الجديد لقسم المرسل", () => {
  assert.match(UP, /jsonb_build_object\(''id'',id,''data'',data,''dept'',dept\)/);
  const ing = rd("supabase/functions/watheqa-ingest/index.ts");
  // v18 (B17): الكتاب الجديد يُنسب لقسم المرسل داخل wq_docs_merge (p_dept)، لا بالكتابة المباشرة
  assert.match(ing, /sb\.rpc\("wq_docs_merge", \{ p_rows: rows, p_dept: who\.dept,/);
  assert.match(ing, /\{ via: "key", dept: "com_m" \}/);
});

test("الواجهة: لا خطب في القسم النسائي، والبوابة بقسم الرابط", () => {
  const w = rd("src/modules/add200.js"), p = rd("portal.html");
  assert.match(w, /const JL_FRI_VIEWS = new Set\(\["khatibs", "rewards", "fsched", "swaps", "sermrec"\]\);/);
  assert.match(w, /hookOn\("afterRender:chain", function\(v\)\{ jlFriNav\(\); \}, "add200:ar1"\);/);
  assert.match(rd("src/base/index.html"), /\$\{jlFri\(\) \? `<div class="kpi" style="--k:var\(--gold\)"><span>مساجد خطبة الجمعة/);
  assert.match(p, /rpc\("portal_comms",\{p_sec:SEC\}\)/);
  assert.match(p, /pin,sec:SEC\}\}/);
  assert.match(p, /if\(!NOFRI\(\)\)\{const sh=smHero\(\)/); // v344: بطاقة الخطبة في الرئيسية للقسم الرجالي فقط
  assert.match(p, /\.filter\(\(\[k\]\)=>k!=="serm"\|\|!NOFRI\(\)\)/);
  assert.match(rd("src/build.py"), /"add199\.js", "add200\.js"/);
  assert.ok((rd("app.js") + rd("app-more.js")).includes("jlFriNav"));
});
