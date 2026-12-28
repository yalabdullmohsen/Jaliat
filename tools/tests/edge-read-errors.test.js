// دوال الخادم الحقيقية بمحوّل في الذاكرة (بلا شبكة): تعذّر قراءة من القاعدة يوقف العملية ويُقال، ولا يُعامل «لا يوجد».
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), { stripTypeScriptTypes } = require("node:module");
const load = (fn, args, env) => { const src = fs.readFileSync(path.join(__dirname, "../../supabase/functions", fn, "index.ts"), "utf8").replace(/^import .*;$/gm, "");
  const js = typeof stripTypeScriptTypes === "function" ? stripTypeScriptTypes(src) : require(process.env.ESBUILD_PATH || "esbuild").transformSync(src, { loader:"ts", target:"node20" }).code;
  let h; const a = { ...args, Deno:{ env:{ get:() => "fixture" }, serve:f => { h = f; } }, console:{ log(){}, error(){} }, ...env };
  new Function(...Object.keys(a), js)(...Object.values(a)); return h; };
/* قاعدة وهمية: rows صفوف الجدول، وfail جدول تتعذر قراءته، وnoWrite جدول تتعذر الكتابة فيه */
const db = ({ rows = {}, rpc = {}, fail, noWrite, log }) => ({
  rpc:async (n, p) => { log.push(["rpc", n]); return { data:typeof rpc[n] === "function" ? rpc[n](p) : rpc[n], error:null }; },
  storage:{ from:() => ({ upload:async () => { log.push(["upload"]); return { error:null }; } }) },
  from(t){ let L = rows[t] || [], one = false, w = null; const q = { select:() => q, order:() => q, limit:n => { L = L.slice(0, n); return q; }, update:r => { w = "update"; log.push(["update", t, r, q]); return q; }, delete:() => { w = "delete"; return q; },
    upsert:r => { w = "upsert"; log.push(["upsert", t, r.id]); return q; }, eq:(k, v) => { L = L.filter(r => r[k] === v); return q; }, in:(k, v) => { q.ids = v; L = L.filter(r => v.includes(r[k])); return q; }, maybeSingle:() => { one = true; return q; },
    then:(ok, no) => Promise.resolve(w ? { data:null, error:noWrite === t ? { code:"57014" } : null } : fail === t ? { data:null, error:{ code:"57014" } } : { data:one ? L[0] || null : L, error:null }).then(ok, no) }; return q; } });
const post = (h, headers, body) => h(new Request("https://fixture.invalid", { method:"POST", headers, body:JSON.stringify(body || {}) }));

test("permit-pdf: تعذّر قراءة التوقيع يوقف الدورة قبل حجز أي تصريح", async () => {
  const key = "k".repeat(40), run = async fail => { const log = []; let sig;
    const h = load("permit-pdf", { createClient:() => db({ log, fail, rows:{ app_secrets:[{ k:"permit_pdf_cron", v:key }], settings:[{ key:"permit_assets", value:{ sig:"data:image/png;base64,AAAA", stamp:"" } }] },
      rpc:{ permit_pdf_next:[{ id:"i", code:"c", key:"a".repeat(32), dept:"com_m" }], permit_pdf_done:true } }), PDFDocument:{}, fontkit:{}, qrcode:{}, makePaper:() => async (p, u, o) => { sig = o.sig; return new Uint8Array(1); } },
    { crypto:{ subtle:{ digest:async () => new Uint8Array(32).buffer } }, fetch:async () => new Response("x") });
    /* بصمات الأصول الثابتة لا تطابق ملفات وهمية، فتُستبدل بالبصمة الصفرية */
    return { h, log, sig:() => sig }; };
  const src = fs.readFileSync(path.join(__dirname, "../../supabase/functions/permit-pdf/index.ts"), "utf8"), i = src.indexOf('from("settings")'), j = src.indexOf('rpc("permit_pdf_next"'), k = src.indexOf("if (e0)");
  assert.ok(i > 0 && i < k && k < j, "القراءة ثم فحص خطئها ثم الحجز");
  const real = fs.readFileSync; fs.readFileSync = (f, e) => { const t = real(f, e); return String(f).endsWith("permit-pdf/index.ts") ? t.replace(/"[0-9a-f]{64}"/g, `"${"0".repeat(64)}"`) : t; };
  let bad, good; try { bad = await run("settings"); good = await run(null); } finally { fs.readFileSync = real; }
  const r = await post(bad.h, { "x-cron-key":key }); assert.equal(r.status, 502); assert.equal(bad.log.length, 0, "لا حجز ولا رفع");
  const g = await (await post(good.h, { "x-cron-key":key })).json(); assert.deepEqual([g.asked, g.made], [1, 1]); assert.ok(good.sig()?.length, "التوقيع وصل الورقة");
});
test("notify-push: تعذّر قراءة الأجهزة خطأ لا «لا مستلم»", async () => {
  const run = async fail => post(load("notify-push", { safeEq:async (a, b) => a === b, webpush:{ setVapidDetails(){}, sendNotification:async () => {} }, createClient:() => db({ log:[], fail, rows:{ app_secrets:[{ k:"hook", v:"h" }], push_subs:[{ user_id:"u", endpoint:"e" }] } }) }), { "x-hook":"h" }, { id:1, user_id:"u", title:"ع" });
  assert.equal((await run("push_subs")).status, 500); assert.deepEqual(await (await run(null)).json(), { sent:1 });
});
test("ipc-forward: لا يُعاد طلب سُلّم، ولا يُرسل شيء حين يتعذر السجل", async () => {
  const S = [1, 2, 3].map(id => ({ id, name:"اسم تجريبي", tel:"0" })), run = async (o, body = { manual:true, seekers:S }) => { const log = [], sent = [];
    const h = load("ipc-forward", { createClient:() => db({ log, ...o, rows:{ ipc_deliveries:[{ slug:"s", id:1, http:202 }] }, rpc:{ edge_token_check:true, ipc_conf:{ slug:"s", secret:"x", from_id:0 } } }) },
      { fetch:async (u, i) => { if (i.method === "POST") sent.push(JSON.parse(i.body).external_id); return new Response("{}", { status:i.method === "POST" ? 202 : 429 }); } });
    const r = await post(h, { "x-token":"t" }, body); return { r, sent, log }; };
  const g = await run({}); assert.deepEqual(g.sent, ["2", "3"]); assert.equal((await g.r.json()).results.find(x => x.id === 1).error, "already_sent");
  assert.deepEqual((await run({}, { seekers:S })).sent, [], "بلا اختيار يدوي (سكربت قديم) لا يخرج شيء");
  assert.deepEqual((await run({}, { manual:"true", seekers:S })).sent, []); assert.deepEqual((await run({}, { manual:true, seekers:[S[1], S[1]] })).sent, ["2"], "المكرر في الدفعة مرة واحدة");
  const f = await run({ fail:"ipc_deliveries" }); assert.equal(f.r.status, 500); assert.deepEqual(f.sent, []);
  const w = await run({ noWrite:"ipc_deliveries" }); assert.deepEqual(w.sent, ["2"], "تسليم لم يُسجَّل يوقف ما بعده"); assert.equal((await w.r.json()).results.find(x => x.id === 2).error, "log");
});
test("ipc-forward: كتابة واحدة لكل حالة لا لكل طلب، وكل طلب يأخذ حالته، وتعذّر الكتابة يُقال", async () => {
  const ids = Array.from({ length:41 }, (_, i) => i + 1), st = i => i % 3 ? "new" : "closed", run = async (noWrite, body = { refresh:true }) => { const log = []; let out = 0;
    const h = load("ipc-forward", { createClient:() => db({ log, noWrite, rows:{ ipc_deliveries:ids.map(id => ({ slug:"s", id, http:202 })) }, rpc:{ edge_token_check:true, ipc_conf:{ slug:"s", secret:"x", from_id:0 } } }) },
      { fetch:async (u, i) => { out++; assert.notEqual(i.method, "POST", "السحب لا يرسل شيئًا"); return new Response(JSON.stringify({ results:[...ids.map(i => ({ event_id:String(i), status:st(i), assigned:i % 3 === 0 })), { event_id:"x1", status:"new" }] })); } });
    const r = await (await post(h, { "x-token":"t" }, body)).json(); return { log:log.filter(x => x[0] === "update"), r, out }; };
  const g = await run(); assert.equal(g.log.length, 2); assert.deepEqual([g.r.synced, g.r.sync], [41, "ok"]);
  for (const [, , set, q] of g.log) for (const i of q.ids) assert.deepEqual([set.ipc_status, set.assigned], [st(i), i % 3 === 0]); assert.equal(g.log.flatMap(x => x[3].ids).length, 41);
  const w = await run("ipc_deliveries"); assert.deepEqual([w.r.synced, w.r.sync], [0, "log"]);
  const q = await run(null, {}); assert.deepEqual([q.out, q.log.length, q.r.ok, q.r.deliveries.length], [0, 0, true, 41], "بلا زر التحديث: المحفوظ وحده، لا اتصال ولا كتابة");
});
test("سكربت سهل: تعثّر القاعدة 503 بعد إعادة المحاولة، و401 للمفتاح غير المعتمد وحده (واقعة 28/12)", async () => {
  for (const fn of ["ipc-forward", "counter-ingest"]) { let n = 0; const run = (seq, H = { "x-token":"t" }) => { n = 0; const D = db({ log:[], rows:{ ipc_deliveries:[] }, rpc:{ ipc_conf:{ slug:"s", secret:"x", from_id:0 } } }), rpc0 = D.rpc;
      D.rpc = async (k, p) => k === "edge_token_check" ? seq[Math.min(n++, seq.length - 1)] : rpc0(k, p);
      return post(load(fn, { createClient:() => D }, { setTimeout:f => f(), fetch:async () => new Response("{}") }), H, {}); };
    const bad = { data:null, error:{ code:"57014" } };
    assert.equal((await run([bad])).status, 503, fn); assert.equal(n, 3); assert.equal((await run([bad, { data:true, error:null }])).status, 200, fn);
    assert.equal((await run([{ data:false, error:null }])).status, 401, fn); assert.equal((await run([bad], {})).status, 401, fn); }
});
