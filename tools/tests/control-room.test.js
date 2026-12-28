// v233: غرفة التحكم للمدير — دالة قراءة فقط للمدير، والوحدة add233 تغلّف healthOpen من add216 دون كسرها
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "../..");
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const js = rd("src/modules/add233.js"), css = rd("src/modules/add233.css"), sql = rd("docs/migrations/2026-12-10_control_room.sql");

test("control_room للمدير فقط، قراءة فقط، بلا تعديل مهام ولا حذف، ومعها التراجع", () => {
  assert.match(sql, /security definer/);
  assert.match(sql, /my_role\(\), ''\) <> 'admin' then raise exception/);
  assert.match(sql, /revoke all on function public\.control_room\(\) from public, anon/);
  assert.match(sql, /التراجع/); assert.match(sql, /drop function if exists public\.control_room\(\)/);
  const body = sql.slice(sql.indexOf("create or replace function public.control_room"));
  assert.doesNotMatch(body, /\b(insert|update|delete|truncate|alter|cron\.schedule|cron\.unschedule|cron\.alter_job)\b/i, "قراءة فقط");
  for (const k of ["'trends'", "'incidents'", "'backup'", "'integrations'", "'sizes'", "'cleanup'", "ops_run_daily", "job_run_details", "health_events", "ops_cleanup_log",
    "'counter-ingest'", "'ipc-forward'", "'watheqa-sync'"]) assert.ok(body.includes(k), k);
  assert.doesNotMatch(body, /civil|phone|iban|to_whom|subj|requested_by|\bname\b/i, "لا بيانات شخصية في المخرجات");
  assert.match(sql, /cr_err_norm/, "رسائل الأخطاء مقنّعة");
});

test("الوحدة بالأغلفة وبلا <style> حرفي، والتنسيق بمتغيرات الهوية ومتجاوب", () => {
  assert.match(js, /async function healthOpen\(\)\{ await healthOpen0\(\)/);
  assert.match(js, /hookOn\("palAll", A0 => \{[\s\S]*?\}, "add233:_palAll233"\)/);   /* ARC-02 (B14): السجل بدل الغلاف */
  assert.match(js, /sb\.rpc\("control_room"\)/);
  assert.doesNotMatch(js, /<style/i);
  assert.match(css, /var\(--primary\)/); assert.match(css, /var\(--gold\)/); assert.match(css, /@media \(max-width:760px\)/);
  assert.doesNotMatch(css, /#[0-9a-f]{3,6}\b/i, "لا ألوان ثابتة");
});

const arSrc = rd("src/modules/add241.js"); /* v241: صياغة العدد المركزية */
const g = new Function("esc", "hcT", "fmt", arSrc.slice(arSrc.indexOf("/* AR-COUNT-START */"), arSrc.indexOf("/* AR-COUNT-END */")) + js.slice(js.indexOf("const CR_JOBS"), js.indexOf("function crRender")) + "; return { crSpark, crIncidents, crIntegState, crBackupState, crJobStats, crBytes, crAge, crJob };")(
  s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" })[c]), t => String(t || "—"), d => String(d).split("-").reverse().join("/"));

test("الحوادث: المفتوحة أولًا ثم الأحدث، وتدمج المهام وأحداث الصحة", () => {
  const L = g.crIncidents({ cron:[{ job:"jaliyat-daily-backup", hits:5, last_seen:"2026-12-08T00:00:00Z", open:false, cause:"انتهاء المهلة" }, { job:"sermon-watch", hits:2, last_seen:"2026-12-01T00:00:00Z", open:true }],
    health:[{ source:"backup", hits:1, last_seen:"2026-12-09T00:00:00Z", open:false, severity:"حرج" }] });
  assert.deepEqual(L.map(i => i.src), ["مراقبة الخطب", "backup", "النسخة الاحتياطية اليومية"]);
  assert.equal(L[2].hits, 5); assert.equal(L[2].cause, "انتهاء المهلة");
});

test("حالة التكاملات والنسخ الاحتياطي", () => {
  const now = Date.parse("2026-12-10T00:00:00Z"), h = n => new Date(now - n * 36e5).toISOString();
  assert.equal(g.crIntegState({ key:"ipc-forward", last:h(2), fail_7d:0 }, now).s, "ok");
  assert.equal(g.crIntegState({ key:"ipc-forward", last:h(2), fail_7d:3 }, now).s, "warn");
  assert.equal(g.crIntegState({ key:"watheqa-sync", last:h(60) }, now).s, "warn");
  for (const key of ["ipc-forward", "counter-ingest"]) assert.equal(g.crIntegState({ key, last:h(24 * 30) }, now).s, "ok", "يُحدَّث يدويًا: طول المدة ليس عطلًا");
  assert.equal(g.crIntegState({ key:"watheqa-sync", last:h(1), stale:1 }, now).s, "bad");
  assert.equal(g.crIntegState({ key:"watheqa-sync", last:h(24 * 9) }, now).s, "bad");
  assert.equal(g.crIntegState({ key:"counter-ingest", last:null }, now).s, "idle");
  assert.equal(g.crBackupState({ last_ok:h(10) }, now), "ok");
  assert.equal(g.crBackupState({ last_ok:h(30) }, now), "warn");
  assert.equal(g.crBackupState({ last_ok:h(10), job_last_fail:h(1) }, now), "warn");
  assert.equal(g.crBackupState({}, now), "bad");
});

test("رسم الاتجاه SVG وإحصاءات المهمة", () => {
  const days = Array.from({ length:14 }, (_, i) => ({ d:`2026-11-${String(27 + i).padStart(2, "0")}`, ok:i === 13 ? 0 : 24, f:i === 5 ? 2 : 0, ms:i === 13 ? null : 40 + i }));
  const s = g.crSpark(days);
  assert.match(s, /^<svg class="cr-sp"/); assert.equal((s.match(/class="cr-f"/g) || []).length, 1);
  assert.equal((s.match(/class="cr-z"/g) || []).length, 1, "يوم بلا تشغيل يظهر خطًا رماديًا");
  assert.match(s, /<polyline class="cr-ms"/);
  const st = g.crJobStats(days); assert.equal(st.f, 2); assert.equal(st.ok, 312); assert.equal(st.rate, 99);
  assert.equal(g.crJobStats([]).rate, null);
  assert.equal(g.crBytes(5 * 1024 * 1024), "5.0 م.ب"); assert.equal(g.crJob("x-unknown"), "x-unknown");
});

test("app.js مبني من المصدر ويحوي غرفة التحكم", () => {
  const app = (rd("app.js") + rd("app-more.js"));
  assert.ok(app.includes("غرفة التحكم") && app.includes("healthOpen0"));
  assert.ok(JSON.parse(rd("src/modules/chlog_ar.json"))["v233: admin control room with 14-day job trends, grouped incidents, backup, integrations and table sizes"]);
});
