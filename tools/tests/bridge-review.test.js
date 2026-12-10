// مراجعة الجسر 2.9: الصلاحيات، مصدر الرسائل، منع التكرار، إعادة المحاولة، استعادة ما علِق، حماية المرفقات.
// يشغّل bridge/sw.js في سياق معزول مع chrome وfetch وهميين (لا متصفح).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "..", "..");
const SRC = f => fs.readFileSync(path.join(ROOT, "bridge", f), "utf8");
const SB = "https://nybuospfwbbtejvjivhd.supabase.co", INGEST = SB + "/functions/v1/watheqa-ingest";
const SYS = { tab: { id: 7 }, url: "https://injazkwt.com/#watheqa" }, WQS = id => ({ tab: { id }, url: "https://watheqa.awqaf.gov.kw/Inbox" });
const tick = () => new Promise(r => setImmediate(r));
const settle = async (n = 40) => { for (let i = 0; i < n; i++) { await tick(); await new Promise(r => setTimeout(r, 0)); } };

function boot({ session = {}, fetchImpl, wq = {} } = {}) {
  const L = { msg: [], upd: [], rem: [] }, sent = [], created = [], removed = [], fetches = [];
  let nextTab = 100; const store = JSON.parse(JSON.stringify(session));
  const ev = k => ({ addListener: f => L[k].push(f) });
  const chrome = {
    runtime: { onInstalled: ev("x"), onStartup: ev("x"), onMessage: ev("msg"), getPlatformInfo: () => Promise.resolve({}) },
    declarativeNetRequest: { updateSessionRules: () => Promise.resolve(), updateDynamicRules: () => Promise.resolve() },
    storage: { session: { get: async k => (k in store ? { [k]: JSON.parse(JSON.stringify(store[k])) } : {}), set: async o => { Object.assign(store, JSON.parse(JSON.stringify(o))); } } },
    tabs: { onRemoved: ev("rem"), onUpdated: ev("upd"),
      create: async o => { const t = { id: nextTab++, url: o.url }; created.push(t); return t; },
      remove: async id => { removed.push(id); },
      sendMessage: async (id, m) => { if (id >= 100) { const h = wq[m.type]; if (m.type === "wq-ping") return { ok: true }; return h ? h(m) : undefined; } sent.push({ id, ...m }); } }
  };
  L.x = [];
  const ctx = { chrome, crypto: globalThis.crypto, console, Uint8Array, Date, JSON, String, Math, Object, Array, Set, Map, Promise, Error, atob, btoa, encodeURIComponent,
    fetch: async (u, o) => { fetches.push({ u, o }); return fetchImpl(u, o, fetches); },
    setTimeout: (f, ms) => (ms >= 60000 ? 0 : setTimeout(f, 0)), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {} };
  vm.createContext(ctx); vm.runInContext(SRC("sw.js"), ctx);
  const send = (msg, sender) => new Promise(res => { let got = false; const r = v => { got = true; res(v === undefined ? v : JSON.parse(JSON.stringify(v))); };
    const out = L.msg.map(f => f(msg, sender, r)); if (!out.includes(true)) setImmediate(() => { if (!got) res(undefined); }); });
  const loaded = (id, url) => L.upd.forEach(f => f(id, { status: "complete" }, { id, url }));
  return { send, loaded, sent, created, removed, fetches, store };
}
const ok = (body, status = 200) => ({ ok: status < 300, status, json: async () => body, headers: { get: () => null }, arrayBuffer: async () => new ArrayBuffer(4) });
const syncJob = (o = {}) => ({ type: "wq-sync", job: { id: "s1", url: INGEST, token: "JWT", anon: "ANON", since: "", max: 300, att_ids: [], ...o } });

test("مصدر الرسائل: المزامنة والكتب والتسجيل من صفحات «إنجاز» فقط، والرمز لا يُرسل لغير watheqa-ingest في المشروع نفسه", async () => {
  const b = boot({ fetchImpl: () => ok({ ok: true, n: 0 }) });
  assert.equal(await b.send(syncJob(), WQS(5)), undefined);
  assert.equal(await b.send(syncJob(), { tab: { id: 8 }, url: "https://evil.example/" }), undefined);
  assert.equal(await b.send(syncJob({ url: "https://otherproj.supabase.co/functions/v1/watheqa-ingest" }), SYS), undefined);
  assert.equal(await b.send({ type: "wq-run", job: { id: "x", mode: "send" } }, WQS(5)), undefined);
  const reg = await new Promise(r => { b.send({ type: "jaliyat-register", hosts: [] }, { tab: { id: 9 }, url: "https://m365.cloud.microsoft/" }).then(r); });
  assert.deepEqual(reg, { ok: false });
  assert.equal(b.created.length, 0, "لم يُفتح أي لسان");
});

test("wq-fetch: من صفحة وثيقة فقط، ولروابط موقّعة في مشروع «إنجاز» فقط", async () => {
  const b = boot({ fetchImpl: () => ok({}) });
  assert.equal(await b.send({ type: "wq-fetch", url: SB + "/storage/v1/object/sign/requests/a.pdf?token=t" }, SYS), undefined);
  assert.equal(await b.send({ type: "wq-fetch", url: "https://otherproj.supabase.co/storage/v1/object/sign/x" }, WQS(101)), undefined);
  assert.equal(await b.send({ type: "wq-fetch", url: SB + "/rest/v1/profiles" }, WQS(101)), undefined);
  const r = await b.send({ type: "wq-fetch", url: SB + "/storage/v1/object/sign/requests/a.pdf?token=t" }, WQS(101));
  assert.equal(r.ok, true); assert.equal(b.fetches[0].o.credentials, "omit");
});

test("المزامنة: واحدة في كل مرة، إعادة عند 503 برقم فريد جديد، والمرفق غير المسموح لا يُرفع، والرمز يُمحى بعد الانتهاء", async () => {
  let ing = 0;
  const b = boot({
    fetchImpl: (u) => { if (u === INGEST) return ++ing === 1 ? ok({}, 503) : ok({ ok: true, n: 2 }); return ok({}); },
    wq: { "wq-read": () => ({ ok: true, docs: [
      { id: "11", att_files: [{ path: "11/1.pdf", name: "كشف.pdf", type: "text/html", b64: btoa("%PDF-1"), size: 6 }, { path: "11/2.html", name: "x.html", type: "text/html", b64: btoa("<script>") }] },
      { id: "12", att_files: [{ path: "../12/1.pdf", name: "a", b64: btoa("x") }] }] }) }
  });
  assert.deepEqual(await b.send(syncJob(), SYS), { ok: true });
  assert.deepEqual(await b.send(syncJob({ id: "s2" }), SYS), { ok: false, busy: true });
  assert.equal(b.created.length, 1);
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Inbox"); await settle(200);
  const ups = b.fetches.filter(f => f.u.startsWith(SB + "/storage/"));
  assert.equal(ups.length, 1, "مرفق واحد مسموح فقط"); assert.equal(ups[0].u, SB + "/storage/v1/object/wq-att/11/1.pdf");
  assert.equal(ups[0].o.headers["Content-Type"], "application/pdf", "النوع من الامتداد لا من الخادم");
  const posts = b.fetches.filter(f => f.u === INGEST);
  assert.equal(posts.length, 2); assert.notEqual(posts[0].o.headers["x-nonce"], posts[1].o.headers["x-nonce"]);
  const body = JSON.parse(posts[1].o.body); assert.ok(body.docs.every(d => !("att_files" in d))); assert.equal(body.docs[0].att[0].type, "application/pdf");
  const end = b.sent.filter(m => m.type === "wq-sync-status").pop();
  assert.equal(end.state, "done"); assert.equal(end.n, 2); assert.equal(end.att, 1); assert.equal(end.att_skipped, 2);
  assert.ok(b.removed.includes(100)); assert.deepEqual(b.store.pend, {});
  assert.deepEqual(await b.send(syncJob({ id: "s3" }), SYS), { ok: true }, "بعد الانتهاء تُقبل مزامنة جديدة");
});

test("المزامنة: انتهاء جلسة «إنجاز» (401) برسالة واضحة، وانقطاع الشبكة بعد 3 محاولات", async () => {
  const b = boot({ fetchImpl: () => ok({}, 401), wq: { "wq-read": () => ({ ok: true, docs: [{ id: "1" }] }) } });
  await b.send(syncJob(), SYS); b.loaded(100, "https://watheqa.awqaf.gov.kw/Inbox"); await settle(100);
  assert.match(b.sent.pop().error, /انتهت جلستك في «إنجاز»/);
  const c = boot({ fetchImpl: () => { throw new TypeError("Failed to fetch"); }, wq: { "wq-read": () => ({ ok: true, docs: [{ id: "1" }] }) } });
  await c.send(syncJob(), SYS); c.loaded(100, "https://watheqa.awqaf.gov.kw/Inbox"); await settle(200);
  assert.equal(c.fetches.length, 3); const e = c.sent.pop(); assert.equal(e.state, "failed"); assert.match(e.error, /3 محاولات/);
  const d = boot({ fetchImpl: () => ok({}), wq: { "wq-read": () => ({ ok: true, docs: [] }) } });
  await d.send(syncJob(), SYS); d.loaded(100, "https://watheqa.awqaf.gov.kw/Account/Login"); await settle();
  assert.equal(d.sent.pop().error, "login", "انتهاء جلسة وثيقة");
});

test("الكتب: لا يُنفَّذ الكتاب نفسه مرتين (جارٍ، أو أُرسل في هذه الجلسة)", async () => {
  let page = "fill";
  const b = boot({ fetchImpl: () => ok({}), wq: { "wq-fill": () => ({ ok: true, submitted: true, who: "م" }), "wq-verify": () => ({ ok: true, ref: "كتاب 55" }) } });
  const job = { type: "wq-run", job: { id: "L1", mode: "send", subj: "s" } };
  assert.deepEqual(await b.send(job, SYS), { ok: true });
  assert.deepEqual(await b.send(job, SYS), { ok: true, dup: "running" });
  assert.equal(b.created.length, 1);
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/Compose"); await settle();
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/View?id=55"); await settle();
  assert.equal(b.sent.filter(m => m.type === "wq-status").pop().state, "sent");
  assert.deepEqual(await b.send(job, SYS), { ok: true, dup: "done" }); await settle();
  assert.equal(b.created.length, 1, "لا لسان جديد ولا كتاب مكرر");
  const again = b.sent.pop(); assert.equal(again.state, "sent"); assert.equal(again.ref, "كتاب 55"); assert.equal(again.dup, true);
  void page;
});

test("الكتب: فشل بعد الضغط على الإرسال يُعلَّم «قد يكون حُفظ»", async () => {
  const b = boot({ fetchImpl: () => ok({}), wq: { "wq-fill": () => ({ ok: true, submitted: true }), "wq-verify": () => ({ ok: false, error: "لم أجد" }) } });
  await b.send({ type: "wq-run", job: { id: "L2", mode: "send" } }, SYS);
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/Compose"); await settle();
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/Sent"); await settle();
  const m = b.sent.pop(); assert.equal(m.state, "failed"); assert.equal(m.maybe, true); assert.match(m.error, /تحقّق في وثيقة/);
});

test("الاستعادة: ما علِق قبل إعادة تشغيل الإضافة يُبلَّغ بالفشل وتُغلق ألسنة المزامنة اليتيمة فقط", async () => {
  const b = boot({ fetchImpl: () => ok({}), session: { pend: { "sync:120": { from: 7, id: "s9" }, "run:121": { from: 7, id: "L9" } } } });
  await settle();
  const s = b.sent.find(m => m.type === "wq-sync-status"), r = b.sent.find(m => m.type === "wq-status");
  assert.equal(s.id, "s9"); assert.equal(s.state, "failed"); assert.equal(r.id, "L9"); assert.equal(r.maybe, true);
  assert.deepEqual(b.removed, [120]); assert.deepEqual(b.store.pend, {});
});

test("الصلاحيات والإعداد: أضيق نطاق، لا eval، CSP صريحة، لا تخزين لرموز أو كلمات مرور، لا مسارات خاصة بنظام", () => {
  const m = JSON.parse(SRC("manifest.json"));
  assert.equal(m.version, "2.9.0"); assert.match(SRC("page.js"), /copilotBridgeV = "2\.9"/);
  assert.ok(!m.host_permissions.some(h => /\*\.supabase\.co|\*\.whatsapp\.(?:com|net)|<all_urls>|^\*:\/\//.test(h)), "لا نطاقات عامة لـ Supabase أو واتساب");
  assert.ok(m.host_permissions.includes(SB + "/*") && m.host_permissions.includes("https://injazkwt.com/*"));
  assert.deepEqual(m.permissions.sort(), ["declarativeNetRequest", "storage"]);
  assert.equal(m.content_security_policy.extension_pages, "script-src 'self'; object-src 'self'");
  for (const f of ["sw.js", "page.js", "wq.js", "copilot.js"]) {
    const s = SRC(f).split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");
    assert.doesNotMatch(s, /\beval\(|new Function|setTimeout\(\s*["'`]|importScripts|chrome\.storage\.(?:local|sync)|localStorage|password|cookie/i, f);
    assert.doesNotMatch(s, /[A-Za-z]:\\\\|\/Users\/|\/home\/|process\.platform|navigator\.platform/, f + " بلا مسارات أو سلوك خاص بنظام");
  }
  // الرمز لا يُحفظ في storage.session: ما يُخزَّن هو from وid فقط
  assert.match(SRC("sw.js"), /pendSet\("sync:" \+ tab\.id, \{ from, id: job\.id \}\)/);
  assert.match(SRC("sw.js"), /s\.job\.token = ""/);
});

test("حماية المحتوى: نص الكتاب يُنظَّف قبل innerHTML، وتوقيع الملفات يُعرف، وCopilot لا يعمل إلا داخل «إنجاز»", () => {
  const W = SRC("wq.js");
  assert.match(W, /html = clean\(html\);/); assert.match(W, /n\.startsWith\("on"\)/); assert.match(W, /script,iframe,frame,object,embed/);
  const src = W.split("\n").filter(l => /^\s*const sniff =|^\s*: b\[0\] === 0xff/.test(l)).join("\n");
  const ctx = {}; vm.createContext(ctx); vm.runInContext(src + "\nthis.f = sniff;", ctx);
  assert.equal(ctx.f(Uint8Array.from([0x25, 0x50, 0x44, 0x46])), "pdf"); assert.equal(ctx.f(Uint8Array.from([0x89, 0x50, 0x4e, 0x47])), "png");
  assert.equal(ctx.f(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), "jpg"); assert.equal(ctx.f(Uint8Array.from([0x4d, 0x5a, 0, 0])), "", "ملف تنفيذي لا يُقبل");
  const C = SRC("copilot.js");
  assert.match(C, /if \(location\.ancestorOrigins && !\[\.\.\.location\.ancestorOrigins\]\.some\(o => ORIGINS\.includes\(o\)\)\) return;/);
  assert.match(C, /e\.source !== window\.parent/);
});
