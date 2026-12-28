// مراجعة الجسر 3.0.0: لا تعديل ترويسات ولا تضمين، أضيق صلاحيات، طلبات موقّعة دائمًا (409 بلا مسار بلا توقيع)،
// تجهيز الكتب دون أي إرسال آلي، الاستئناف بعد إعادة تشغيل الخلفية، وفحص المرفقات بمحتواها (upload-check.js).
// يشغّل bridge/sw.js في سياق معزول مع chrome وfetch وهميين (لا متصفح). التجربة في Chromium حقيقي: tools/e2e/bridge3.e2e.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "..", "..");
const SRC = f => fs.readFileSync(path.join(ROOT, "bridge", f), "utf8");
const CODE = f => SRC(f).split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");
const SB = "https://nybuospfwbbtejvjivhd.supabase.co", INGEST = SB + "/functions/v1/watheqa-ingest";
const SYS = { tab: { id: 7 }, url: "https://injazkwt.com/#watheqa" }, WQS = id => ({ tab: { id }, url: "https://watheqa.awqaf.gov.kw/Inbox" });
const tick = () => new Promise(r => setImmediate(r));
const settle = async (n = 40) => { for (let i = 0; i < n; i++) { await tick(); await new Promise(r => setTimeout(r, 0)); } };
const crxMod = () => import(path.join(ROOT, "tools/bridge-crx.mjs"));
const b64 = b => Buffer.from(b).toString("base64");
const CT = (main, ct) => `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/${main}" ContentType="${ct}"/></Types>`;
async function ooxml({ macro = false } = {}) {
  const { zip } = await crxMod();
  const e = [{ name: "[Content_Types].xml", data: Buffer.from(CT("word/document.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml")) }, { name: "word/document.xml", data: Buffer.from("<w:document/>") }];
  if (macro) e.push({ name: "word/vbaProject.bin", data: Buffer.from("VBA") });
  return zip(e);
}
const PDF = Buffer.from("%PDF-1.7\n1 0 obj\n"), EXE = Buffer.from([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0]), HTML = Buffer.from("<html><script>alert(1)</script>"), OLE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);

function boot({ session = {}, fetchImpl, wq = {}, alive = () => true, sys = {} } = {}) {
  const L = { msg: [], upd: [], rem: [], alarm: [], start: [] }, sent = [], created = [], removed = [], fetches = [], alarms = [];
  let nextTab = 100; const store = JSON.parse(JSON.stringify(session));
  const ev = k => ({ addListener: f => L[k].push(f) });
  const chrome = {
    runtime: { onInstalled: ev("x"), onStartup: ev("start"), onMessage: ev("msg"), getPlatformInfo: () => Promise.resolve({}) },
    alarms: { get: async () => null, create: (n, o) => alarms.push({ n, ...o }), onAlarm: ev("alarm") },
    storage: { session: { get: async k => (k in store ? { [k]: JSON.parse(JSON.stringify(store[k])) } : {}), set: async o => { Object.assign(store, JSON.parse(JSON.stringify(o))); } } },
    tabs: { onRemoved: ev("rem"), onUpdated: ev("upd"),
      create: async o => { const t = { id: nextTab++, url: o.url }; created.push(t); return t; },
      get: async id => { if (alive(id)) return { id }; throw new Error("No tab"); },
      remove: async id => { removed.push(id); },
      sendMessage: async (id, m) => { if (sys[m.type] && id < 100) { sent.push({ id, ...m }); return sys[m.type](m, id); } if (id >= 100) { const h = wq[m.type]; if (m.type === "wq-ping") return { ok: true }; return h ? h(m) : undefined; } sent.push({ id, ...m }); } }
  };
  L.x = [];
  const ctx = { chrome, crypto: globalThis.crypto, console, Uint8Array, Date, JSON, String, Number, Math, Object, Array, Set, Map, Promise, Error, TypeError, RegExp, atob, btoa, encodeURIComponent,
    TextDecoder, DecompressionStream, Response, Blob,
    fetch: async (u, o) => { fetches.push({ u, o }); return fetchImpl(u, o, fetches); },
    setTimeout: (f, ms) => (ms >= 60000 ? 0 : setTimeout(f, 0)), clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {} };
  ctx.importScripts = (...fs_) => fs_.forEach(f => vm.runInContext(SRC(f), ctx));
  vm.createContext(ctx); vm.runInContext(SRC("sw.js"), ctx);
  const send = (msg, sender) => new Promise(res => { let got = false; const r = v => { got = true; res(v === undefined ? v : JSON.parse(JSON.stringify(v))); };
    const out = L.msg.map(f => f(msg, sender, r)); if (!out.includes(true)) setImmediate(() => { if (!got) res(undefined); }); });
  const loaded = (id, url) => L.upd.forEach(f => f(id, { status: "complete" }, { id, url }));
  const closed = id => L.rem.forEach(f => f(id));
  const alarm = () => L.alarm.forEach(f => f({ name: "wq-sched" })), startup = () => L.start.forEach(f => f());
  return { send, loaded, closed, sent, created, removed, fetches, store, ctx, alarms, alarm, startup };
}
const ok = (body, status = 200, hdr = {}) => ({ ok: status < 300, status, json: async () => body, headers: { get: k => hdr[String(k).toLowerCase()] ?? null }, arrayBuffer: async () => new ArrayBuffer(4) });
const bin = (buf, status = 200) => ({ ok: status < 300, status, headers: { get: () => "text/html" }, arrayBuffer: async () => Uint8Array.from(buf).buffer });
const syncJob = (o = {}) => ({ type: "wq-sync", job: { id: "s1", url: INGEST, token: "JWT", anon: "ANON", since: "", max: 300, ids: ["900"], ...o } });
const lastStatus = (b, t = "wq-status") => b.sent.filter(m => m.type === t).pop();
const UPCHK_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

test("مصدر الرسائل: المزامنة والكتب والتسجيل من صفحات «إنجاز» فقط، والرمز لا يُرسل لغير watheqa-ingest في المشروع نفسه", async () => {
  const b = boot({ fetchImpl: () => ok({ ok: true, n: 0 }) });
  assert.equal(await b.send(syncJob(), WQS(5)), undefined);
  assert.equal(await b.send(syncJob(), { tab: { id: 8 }, url: "https://evil.example/" }), undefined);
  assert.equal(await b.send(syncJob({ url: "https://otherproj.supabase.co/functions/v1/watheqa-ingest" }), SYS), undefined);
  assert.equal(await b.send({ type: "wq-run", job: { id: "x", mode: "send" } }, WQS(5)), undefined);
  assert.deepEqual(await b.send({ type: "jaliyat-register" }, { tab: { id: 9 }, url: "https://m365.cloud.microsoft/" }), { ok: false });
  assert.deepEqual(await b.send({ type: "jaliyat-register" }, SYS), { ok: true });
  assert.equal(b.created.length, 0, "لم يُفتح أي لسان");
});

test("(1)(2) لا تعديل ترويسات ولا تضمين: لا declarativeNetRequest ولا Copilot ولا واتساب، وأضيق صلاحيات", () => {
  const m = JSON.parse(SRC("manifest.json"));
  assert.equal(m.version, "4.0.0"); assert.match(SRC("page.js"), /copilotBridgeV = "4\.0\.0"/);
  assert.deepEqual(m.permissions, ["storage", "alarms"], "storage.session لحالة العمل الجاري فقط، وalarms للجدولة الذاتية (3.0.1)");
  assert.deepEqual(m.host_permissions, ["https://watheqa.awqaf.gov.kw/*", SB + "/*"]);
  assert.equal(m.optional_permissions, undefined); assert.equal(m.optional_host_permissions, undefined);
  const scripts = m.content_scripts.flatMap(c => c.matches).sort();
  assert.deepEqual(scripts, ["https://injazkwt.com/*", "https://watheqa.awqaf.gov.kw/*", "https://yalabdullmohsen.github.io/Jaliat/*"]);
  assert.ok(m.content_scripts.every(c => !c.all_frames), "لا حقن داخل إطارات");
  assert.ok(!fs.existsSync(path.join(ROOT, "bridge/copilot.js")), "copilot.js محذوف");
  assert.equal(m.content_security_policy.extension_pages, "script-src 'self'; object-src 'self'");
  for (const f of ["sw.js", "page.js", "wq.js", "sched.js"]) {
    const s = CODE(f);
    assert.doesNotMatch(s, /declarativeNetRequest|modifyHeaders|updateSessionRules|updateDynamicRules|webRequest|x-frame-options|content-security-policy|sec-fetch|cross-origin-(?:opener|embedder)/i, f + " بلا تعديل ترويسات");
    assert.doesNotMatch(s, /microsoft|whatsapp|m365|office\.com|bing\.com|live\.com/i, f + " بلا خدمات Microsoft أو واتساب");
    assert.doesNotMatch(s, /\beval\(|new Function|setTimeout\(\s*["'`]|chrome\.storage\.(?:local|sync)|localStorage|password|cookie/i, f);
    assert.doesNotMatch(s, /[A-Za-z]:\\\\|\/Users\/|\/home\/|process\.platform|navigator\.platform/, f + " بلا مسارات أو سلوك خاص بنظام");
  }
  assert.match(CODE("sw.js"), /^importScripts\("upload-check\.js", "sched\.js"\);/m, "الاستيراد الوحيد: فحص المرفقات وحساب الموعد المحليان");
  assert.equal(SRC("upload-check.js"), fs.readFileSync(path.join(ROOT, "upload-check.js"), "utf8"), "نسخة مطابقة لـ upload-check.js في الجذر");
  assert.match(SRC("sw.js"), /pendSet\("sync:" \+ tab\.id, \{ from, id: job\.id \}\)/, "لا رمز في storage.session");
  assert.match(SRC("sw.js"), /s\.job\.token = ""/);
  // الحالة تصل «إنجاز» بنوعها الصحيح (حتى 2.9 كان m.type يطغى على النوع بعد النشر فلا تصل الحالة)
  assert.match(CODE("page.js"), /window\.postMessage\(\{ \.\.\.m, type: "jaliyat-wq-status" \}/); assert.match(CODE("page.js"), /window\.postMessage\(\{ \.\.\.m, type: "jaliyat-wq-sync-status" \}/);
});

test("(6) wq-fetch: من صفحة وثيقة فقط، ولروابط موقّعة في «إنجاز» فقط، ويُفحص المرفق بمحتواه", async () => {
  const files = { "a.pdf": PDF, "evil.pdf": EXE, "page.pdf": HTML, "m.docx": await ooxml({ macro: true }), "ok.docx": await ooxml(), "old.doc": OLE };
  const b = boot({ fetchImpl: u => bin(files[new URL(u).pathname.split("/").pop()] || PDF) });
  const U = n => SB + "/storage/v1/object/sign/requests/" + n + "?token=t";
  assert.equal(await b.send({ type: "wq-fetch", url: U("a.pdf"), name: "a.pdf" }, SYS), undefined);
  assert.equal(await b.send({ type: "wq-fetch", url: "https://otherproj.supabase.co/storage/v1/object/sign/x", name: "a.pdf" }, WQS(101)), undefined);
  assert.equal(await b.send({ type: "wq-fetch", url: SB + "/rest/v1/profiles", name: "a.pdf" }, WQS(101)), undefined);
  const r = await b.send({ type: "wq-fetch", url: U("a.pdf"), name: "a.pdf" }, WQS(101));
  assert.equal(r.ok, true); assert.equal(r.type, "application/pdf", "النوع من المحتوى لا من ترويسة الخادم (text/html)"); assert.equal(b.fetches[0].o.credentials, "omit");
  assert.deepEqual(await b.send({ type: "wq-fetch", url: U("evil.pdf"), name: "evil.pdf" }, WQS(101)), { ok: false, why: "mismatch" }, "تنفيذي بامتداد pdf");
  assert.deepEqual(await b.send({ type: "wq-fetch", url: U("page.pdf"), name: "page.pdf" }, WQS(101)), { ok: false, why: "mismatch" }, "HTML بامتداد pdf");
  assert.deepEqual(await b.send({ type: "wq-fetch", url: U("m.docx"), name: "m.docx" }, WQS(101)), { ok: false, why: "macro" }, "vbaProject.bin داخل docx");
  assert.deepEqual(await b.send({ type: "wq-fetch", url: U("old.doc"), name: "old.doc" }, WQS(101)), { ok: false, why: "type" }, "Office القديم (OLE) غير مسموح");
  assert.equal((await b.send({ type: "wq-fetch", url: U("ok.docx"), name: "ok.docx" }, WQS(101))).ok, true, "docx سليم");
});

test("(6) 3.0.1 المزامنة: الكتب بلا مرفقات، ثم الطابور: يُرفع المجتاز للفحص فقط، وكل فشل يُبلَّغ temp_fail بسببه، و«بلا مرفقات» بعد فتح الصفحة فقط", async () => {
  let ing = 0, claims = 0; const reports = [];
  const att = { "11": { ok: true, files: [{ path: "11/1.pdf", name: "كشف.pdf", type: "text/html", b64: b64(PDF) }, { path: "11/2.docx", name: "سليم.docx", b64: b64(await ooxml()) }] },
    "12": { ok: true, files: [{ path: "12/1.pdf", name: "برنامج.pdf", b64: b64(EXE) }] }, "13": { ok: true, none: true }, "14": { ok: false, no_access: true },
    "15": { ok: true, files: [{ path: "15/1.pdf", name: "a.pdf", b64: b64(PDF) }] }, "16": { ok: true, files: [{ path: "11/1.pdf", name: "ليس له", b64: b64(PDF) }] },
    "17": { ok: true, files: [{ path: "17/1.docx", name: "ماكرو.docx", b64: b64(await ooxml({ macro: true })) }] }, "18": { ok: true, files: [{ path: "18/1.pdf", b64: b64(PDF) }], failed: 1 }, "19": { ok: true, files: [{ path: "19/1.pdf", b64: b64(PDF) }] } };
  const b = boot({
    fetchImpl: (u, o) => {
      if (u === INGEST) return ++ing === 1 ? ok({}, 503) : ok({ ok: true, n: 2 });
      if (u.endsWith("/rpc/wq_att_claim")) return ok(++claims === 1 ? Object.keys(att).map(doc_id => ({ doc_id })) : []);
      if (u.endsWith("/rpc/wq_att_report")) { const x = JSON.parse(o.body); reports.push(x); return ok(x.p_outcome === "no_access" ? "no_access" : x.p_outcome); }
      if (u.includes("/wq-att/15/")) return ok({}, 500);
      if (u.includes("/wq-att/19/")) return ok({ statusCode: "403", error: "Unauthorized" }, 400);
      return ok({});
    },
    wq: { "wq-read": m => ({ ok: true, docs: [{ id: "11", noatt: m.job.noatt, att_files: [{ path: "11/9.pdf", b64: b64(PDF) }] }] }), "wq-att": m => att[m.id] }
  });
  assert.deepEqual(await b.send(syncJob(), SYS), { ok: true });
  assert.deepEqual(await b.send(syncJob({ id: "s2" }), SYS), { ok: true, joined: true });
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Inbox"); await settle(400);
  const posts = b.fetches.filter(f => f.u === INGEST);
  assert.equal(posts.length, 2); assert.notEqual(posts[0].o.headers["x-nonce"], posts[1].o.headers["x-nonce"]);
  const body = JSON.parse(posts[1].o.body); assert.ok(body.docs.every(d => !("att_files" in d) && !("att" in d)), "الكتب تُرسل بلا ملفات"); assert.equal(body.docs[0].noatt, true, "القراءة بلا مرفقات");
  const ups = b.fetches.filter(f => f.u.startsWith(SB + "/storage/")).map(f => f.u.split("/wq-att/")[1]);
  assert.deepEqual([...ups].sort(), ["11/1.pdf", "11/2.docx", "15/1.pdf", "15/1.pdf", "18/1.pdf", "19/1.pdf"], "لا رفع قبل الطابور، ولا رفع لملف لم يجتز الفحص أو بمسار كتاب آخر");
  assert.ok(b.fetches.findIndex(f => f.u.startsWith(SB + "/storage/")) > b.fetches.findIndex(f => f.u === INGEST), "الرفع بعد حكم الدمج");
  const by = Object.fromEntries(reports.map(r => [r.p_doc, r]));
  assert.equal(by["11"].p_outcome, "complete"); assert.deepEqual(by["11"].p_files.map(f => [f.path, f.type]), [["11/1.pdf", "application/pdf"], ["11/2.docx", UPCHK_DOCX]]);
  assert.deepEqual([by["12"].p_outcome, by["12"].p_error_code], ["temp_fail", "att_mismatch"]);
  assert.equal(by["13"].p_outcome, "none_verified"); assert.equal(by["14"].p_outcome, "no_access");
  assert.deepEqual([by["15"].p_outcome, by["15"].p_error_code], ["temp_fail", "upload_500"], "فشل الرفع مسجّل بحالته");
  assert.equal(by["19"].p_error_code, "upload_403", "سبب التخزين الفعلي من جسم الرد");
  assert.deepEqual([by["16"].p_outcome, by["16"].p_error_code], ["temp_fail", "att_path"]);
  assert.deepEqual([by["17"].p_outcome, by["17"].p_error_code], ["temp_fail", "att_macro"]);
  assert.deepEqual([by["18"].p_outcome, by["18"].p_error_code], ["temp_fail", "att_download"], "رابط تعذّر تنزيله: لا «مكتمل» ناقص");
  assert.ok(reports.every(r => r.p_outcome === "complete" || !r.p_files.length));
  const end = lastStatus(b, "wq-sync-status");
  assert.equal(end.state, "done"); assert.equal(end.att, 1); assert.equal(end.att_none, 1); assert.equal(end.att_failed, 7);
  assert.match(end.att_rejected, /يحوي ماكرو: 1/); assert.match(end.att_rejected, /محتواه لا يطابق امتداده: 1/); assert.match(end.att_rejected, /upload_500: 1/);
  assert.ok(b.removed.includes(100)); assert.deepEqual(b.store.pend, {});
  assert.equal(b.store.hr.n, 9, "حد المرفقات في الساعة يُحتسب");
});

test("(3) 409: إعادة واحدة بطابع مصحَّح بوقت الخادم ورقم فريد جديد؛ لا طلب بلا x-ts/x-nonce أبدًا", async () => {
  const later = Date.now() + 10 * 60000; let ing = 0;
  const b = boot({ fetchImpl: u => u === INGEST ? (++ing === 1 ? ok({ ok: false, error: "replay", now: later }, 409) : ok({ ok: true, n: 1 })) : ok({}),
    wq: { "wq-read": () => ({ ok: true, docs: [{ id: "1" }] }) } });
  await b.send(syncJob(), SYS); b.loaded(100, "https://watheqa.awqaf.gov.kw/Inbox"); await settle(150);
  const p = b.fetches.filter(f => f.u === INGEST);
  assert.equal(p.length, 2); assert.ok(p.every(x => /^\d{13}$/.test(x.o.headers["x-ts"]) && /^[0-9a-f]{48}$/.test(x.o.headers["x-nonce"])), "كل طلب موقّع");
  assert.notEqual(p[0].o.headers["x-nonce"], p[1].o.headers["x-nonce"]);
  assert.ok(Math.abs(+p[1].o.headers["x-ts"] - later) < 5000, "الطابع الثاني بوقت الخادم");
  assert.equal(lastStatus(b, "wq-sync-status").state, "done");
  // وقت الخادم من ترويسة Date إن غاب الحقل، ورفض ثانٍ = توقف وإبلاغ (طلبان فقط، كلاهما موقّع)
  const c = boot({ fetchImpl: u => u === INGEST ? ok({ ok: false, error: "replay" }, 409, { date: new Date(Date.now() - 3600e3).toUTCString() }) : ok({}),
    wq: { "wq-read": () => ({ ok: true, docs: [{ id: "1" }] }) } });
  await c.send(syncJob(), SYS); c.loaded(100, "https://watheqa.awqaf.gov.kw/Inbox"); await settle(150);
  const q = c.fetches.filter(f => f.u === INGEST);
  assert.equal(q.length, 2); assert.ok(q.every(x => x.o.headers["x-ts"] && x.o.headers["x-nonce"]));
  assert.ok(Math.abs(+q[1].o.headers["x-ts"] - (Date.now() - 3600e3)) < 5000);
  const e = lastStatus(c, "wq-sync-status"); assert.equal(e.state, "failed"); assert.match(e.error, /ساعة هذا الجهاز/);
  assert.doesNotMatch(CODE("sw.js"), /delete h\[|delete .*x-ts|delete .*x-nonce/, "لا حذف للتوقيع في أي مسار");
});

test("المزامنة: انتهاء جلسة «إنجاز» (401) برسالة واضحة، وانقطاع الشبكة بعد 3 محاولات، وجلسة وثيقة منتهية", async () => {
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

test("(4) الكتب: الجسر يعبّئ فقط ولا يرسل؛ لا «حُفظ» أو «أُرسل» إلا بعد ضغطة الموظف نفسه ثم التحقق", async () => {
  const seen = [];
  const b = boot({ fetchImpl: () => ok({}), wq: { "wq-fill": m => { seen.push(m.type); return { ok: true, ready: true, who: "م" }; }, "wq-verify": m => { seen.push(m.type + ":" + m.job.mode); return { ok: true, ref: "كتاب 55" }; } } });
  const job = { type: "wq-run", job: { id: "L1", mode: "send", subj: "s" } };
  assert.deepEqual(await b.send(job, SYS), { ok: true });
  assert.deepEqual(await b.send(job, SYS), { ok: true, dup: "running" });
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/Compose"); await settle();
  const ready = lastStatus(b); assert.equal(ready.state, "working"); assert.equal(ready.ready, true); assert.match(ready.step, /اضغط بنفسك/);
  assert.deepEqual(seen, ["wq-fill"], "الإضافة لم تطلب أي حفظ أو إرسال");
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/Compose"); await settle();
  assert.equal(lastStatus(b).state, "working", "إعادة تحميل النموذج لا تعني الحفظ");
  // ضغطة غير بشرية لا تُقبل: الرسالة من صفحة غير وثيقة
  await b.send({ type: "wq-human", action: "send" }, SYS);
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/View?id=55"); await settle();
  const f = lastStatus(b); assert.equal(f.state, "failed"); assert.match(f.error, /دون ضغطة/);
  // مع ضغطة الموظف (يبلّغ بها wq.js من حدث isTrusted)
  const c = boot({ fetchImpl: () => ok({}), wq: { "wq-fill": () => ({ ok: true, ready: true }), "wq-verify": m => ({ ok: true, ref: m.job.mode === "draft" ? "مسودة 9" : "كتاب 55" }) } });
  await c.send({ type: "wq-run", job: { id: "L2", mode: "send", subj: "s" } }, SYS);
  c.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/Compose"); await settle();
  await c.send({ type: "wq-human", action: "draft" }, WQS(100));
  c.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/Drafts"); await settle();
  const d = lastStatus(c); assert.equal(d.state, "drafted", "الحالة بحسب ما ضغطه الموظف فعلًا"); assert.equal(d.ref, "مسودة 9");
  // لا ذاكرة منع تكرار في الإضافة: منع التكرار على الخادم (wq_claim والفهرس الفريد B15)
  assert.doesNotMatch(CODE("sw.js"), /doneGet|doneSet|"done"\]/);
});

test("(4) الكتب: إغلاق النافذة قبل الحفظ، وفشل التحقق بعد الضغط يُعلَّم «قد يكون حُفظ»", async () => {
  const b = boot({ fetchImpl: () => ok({}), wq: { "wq-fill": () => ({ ok: true, ready: true }) } });
  await b.send({ type: "wq-run", job: { id: "L3", mode: "draft", draftFor: "5", subj: "s" } }, SYS);
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/Compose?draftFor=5"); await settle();
  b.closed(100); const m = lastStatus(b); assert.equal(m.state, "failed"); assert.equal(m.maybe, false); assert.match(m.error, /قبل الحفظ/);
  const c = boot({ fetchImpl: () => ok({}), wq: { "wq-fill": () => ({ ok: true, ready: true }), "wq-verify": () => ({ ok: false, error: "لم أجد" }) } });
  await c.send({ type: "wq-run", job: { id: "L4", mode: "send" } }, SYS);
  c.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/Compose"); await settle();
  await c.send({ type: "wq-human", action: "send" }, WQS(100));
  c.loaded(100, "https://watheqa.awqaf.gov.kw/Documents/Sent"); await settle();
  const e = lastStatus(c); assert.equal(e.state, "failed"); assert.equal(e.maybe, true); assert.match(e.error, /تحقّق في وثيقة/);
});

test("الاستئناف: كتاب ينتظر ضغطة الموظف ولسانه مفتوح يُستأنف بعد إعادة تشغيل الخلفية؛ المزامنة اليتيمة تُغلق", async () => {
  const b = boot({ fetchImpl: () => ok({}), alive: id => id === 121,
    wq: { "wq-verify": () => ({ ok: true, ref: "كتاب 7" }) },
    session: { pend: { "sync:120": { from: 7, id: "s9" }, "run:121": { from: 7, job: { id: "L9", mode: "send", subj: "s" }, phase: "await", action: "" }, "run:122": { from: 7, job: { id: "L8" }, phase: "await", action: "send" } } } });
  await settle();
  const s = b.sent.find(m => m.type === "wq-sync-status"); assert.equal(s.id, "s9"); assert.equal(s.state, "failed");
  const dead = b.sent.find(m => m.type === "wq-status" && m.id === "L8"); assert.equal(dead.state, "failed"); assert.equal(dead.maybe, true);
  assert.deepEqual(b.removed, [120]); assert.ok(b.store.pend["run:121"], "L9 مستأنف");
  await b.send({ type: "wq-human", action: "send" }, { tab: { id: 121 }, url: "https://watheqa.awqaf.gov.kw/Documents/Compose" });
  b.loaded(121, "https://watheqa.awqaf.gov.kw/Documents/View?id=7"); await settle();
  const r = lastStatus(b); assert.equal(r.id, "L9"); assert.equal(r.state, "sent"); assert.equal(r.ref, "كتاب 7");
});

test("(4) wq.js: لا نقر آلي على حفظ أو إرسال أو اعتماد، والمرفقات عبر الفحص دائمًا، والضغطة البشرية isTrusted فقط", () => {
  const W = SRC("wq.js"), C = CODE("wq.js");
  const run = C.slice(C.indexOf("async function run(job)"), C.indexOf("async function verify("));
  assert.doesNotMatch(run, /\.click\(|requestSubmit|\.submit\(|dispatchEvent/, "run() لا يضغط ولا يرسل");
  assert.doesNotMatch(C, /requestSubmit|\.submit\(\)|form\.submit|KeyboardEvent|"Enter"/);
  assert.equal((C.match(/\.click\(\)/g) || []).length, 1, "نقرة واحدة فقط عبر pick() المحروسة");
  assert.match(C, /const pick = el => \{ if \(isFinal\(el\)\) fail\(/);
  assert.match(C, /if \(!e\.isTrusted\) return;/);
  const gf = C.slice(C.indexOf("async function getFile(a)"), C.indexOf("async function attach("));
  assert.doesNotMatch(gf, /fetch\(/, "المرفق الصادر لا يُنزَّل مباشرة بلا فحص"); assert.match(gf, /type: "wq-fetch", url: a\.url, name:/);
  assert.match(W, /html = clean\(html\);/); assert.match(W, /n\.startsWith\("on"\)/);
  // الحارس نفسه: زر إرسال أو حفظ (بالنوع أو النص) مرفوض، وعناصر التعبئة مقبولة
  const src = C.split("\n").filter(l => /^\s*const (FINAL|isFinal) =/.test(l)).join("\n");
  const ctx = {}; vm.createContext(ctx); vm.runInContext(src + "\nthis.f = isFinal;", ctx);
  const el = (o = {}) => ({ type: o.type, form: o.form, innerText: o.text || "", querySelector: () => o.inner || null, getAttribute: () => null });
  assert.equal(ctx.f(el({ type: "submit", form: {}, text: "x" })), true);
  assert.equal(ctx.f(el({ text: "إرسال" })), true); assert.equal(ctx.f(el({ text: "حفظ المسودّة" })), true); assert.equal(ctx.f(el({ text: "اعتماد" })), true);
  assert.equal(ctx.f(el({ text: "مدير إدارة مساجد حولي", inner: { type: "submit" } })), true, "عنصر يحوي زر إرسال");
  assert.equal(ctx.f(el({ text: "مدير إدارة مساجد حولي" })), false); assert.equal(ctx.f(el({ type: "button", form: {}, text: "للحفظ" })), false, "تأشيرة «للحفظ» ليست زر حفظ");
});

test("م1: لا تُرسل الكتب (jaliyat-wq-run) إلا لجسر 3.0 فأعلى — 2.5..2.9 تعدّ «قديمة»", () => {
  const src = require("node:fs").readFileSync(require("node:path").join(__dirname, "../../src/modules/add68.js"), "utf8");
  const m = /const wqBridge = \(\) => \{([^\n]*)\};/.exec(src); assert.ok(m, "wqBridge");
  const fn = new Function("document", "return (() => {" + m[1] + "})();");
  const doc = v => ({ documentElement: { dataset: { copilotBridge: "ready", copilotBridgeV: v } } });
  for (const v of ["2.5", "2.8.0", "2.9.0"]) assert.equal(fn(doc(v)), "old", v);
  for (const v of ["3.0.0", "3.1"]) assert.equal(fn(doc(v)), "ok", v);
  assert.equal((src.match(/jaliyat-wq-run/g) || []).length, 1, "مسار إرسال واحد فقط");
  assert.ok(/wqBridge\(\) !== "ok"/.test(src), "wqTick محكوم بـ wqBridge");
});

// ===================== 3.0.1: الجدولة الذاتية، الاستدراك، الإيقاف عند انتهاء الجلسة، فتح وثيقة من الخلفية =====================
const SCHED = (o = {}) => ({ enabled: true, work_every_min: 15, off_every_min: 60, work_days: [0, 1, 2, 3, 4], work_from: "07:00", work_to: "14:30", tz: "Asia/Kuwait", lease_min: 3, att_batch: 5, att_max_per_hour: 60, ...o });
const DEV = "abcdef0123456789abcdef01";
const AUTHR = (o = {}) => ({ token: "JWT.header.payload.signature", anon: "ANON", dev: DEV, since: "", last: new Date(Date.now() - 3 * 36e5).toISOString(), sched: SCHED(), ...o });
function schedEnv({ auth = AUTHR(), rpc = {}, wq = {}, session = {} } = {}) {
  const calls = [];
  const R = { wq_sync_now: () => ok({ id: 61, status: "pending" }), wq_sync_claim_me: b => ok({ id: 61, status: "running", claim_device: b.p_device, claim_token: "11111111-2222-3333-4444-555555555555" }),
    wq_att_claim: () => ok([]), wq_sync_fail_me: () => ok({}), wq_sync_renew: () => ok({}), ...rpc };
  const b = boot({ session: { tabs: [7], ...session }, sys: { "auth-req": () => auth },
    fetchImpl: (u, o) => { const m = /\/rpc\/(\w+)$/.exec(u); if (m) { calls.push([m[1], JSON.parse(o.body)]); return (R[m[1]] || (() => ok({})))(JSON.parse(o.body)); } if (u === INGEST) { calls.push(["ingest", JSON.parse(o.body)]); return ok({ ok: true, n: 1 }); } return ok({}); },
    wq: { "wq-read": () => ({ ok: true, docs: [{ id: "159001", subj: "s" }] }), ...wq } });
  return { b, calls };
}

test("3.0.1 sched.js: الموعد من الجدولة بتوقيت الكويت، معطّلة ما لم تكن enabled، ونسخة add312 مطابقة", () => {
  const W = require(path.join(ROOT, "bridge/sched.js")), P = require(path.join(ROOT, "src/modules/add312.js")).plan;
  const at = s => Date.parse(s), sun10 = at("2026-12-13T07:00:00Z") /* الأحد 10:00 ص */, fri = at("2026-12-11T09:00:00Z") /* الجمعة */;
  const cases = [
    [null, "", sun10], [{ ...SCHED(), enabled: false }, "", sun10], [SCHED(), "", sun10],
    [SCHED(), new Date(sun10 - 10 * 60000).toISOString(), sun10], [SCHED(), new Date(sun10 - 20 * 60000).toISOString(), sun10],
    [SCHED(), new Date(fri - 30 * 60000).toISOString(), fri], [SCHED(), new Date(fri - 61 * 60000).toISOString(), fri],
    [SCHED(), "2026-12-13T11:20:00Z" /* 14:20 */, at("2026-12-13T11:40:00Z")], [SCHED({ work_every_min: 1 }), new Date(sun10 - 4 * 60000).toISOString(), sun10]];
  const out = cases.map(([s, l, n]) => W.plan(s, l, n));
  assert.deepEqual(out.map(x => [x.enabled, x.due]), [[false, false], [false, false], [true, true], [true, false], [true, true], [true, false], [true, true], [true, false], [true, false]]);
  assert.equal(out[3].next, sun10 + 5 * 60000, "في الدوام كل 15 دقيقة");
  assert.equal(out[7].next, at("2026-12-13T12:20:00Z"), "بعد نهاية الدوام 14:30 تسري فترة خارج الدوام (60)");
  assert.equal(out[8].next, sun10 + 60000, "الحد الأدنى 5 دقائق");
  assert.deepEqual(cases.map(([s, l, n]) => P(s, l, n)), out, "add312 تحسب الموعد نفسه");
});

test("3.0.1 الجدولة: عند حلول الموعد wq_sync_now ثم الالتقاط بعقد B15 بمعرّف الجهاز، ثم المزامنة برقم الطلب وتجديد العقد", async () => {
  const { b, calls } = schedEnv(); await settle(5);
  assert.deepEqual(b.alarms, [{ n: "wq-sched", periodInMinutes: 1 }]);
  b.alarm(); await settle(100);
  assert.deepEqual(calls.slice(0, 2).map(c => c[0]), ["wq_sync_now", "wq_sync_claim_me"]); assert.deepEqual(calls[1][1], { p_id: 61, p_device: DEV });
  assert.equal(b.created.length, 1); assert.match(b.created[0].url, /\/Inbox$/);
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Inbox"); await settle(200);
  const ing = calls.find(c => c[0] === "ingest"); assert.equal(ing[1].request_id, 61, "الدورة مرتبطة بالطلب");
  assert.ok(calls.some(c => c[0] === "wq_att_claim"), "الطابور بعد الدمج");
  assert.equal(lastStatus(b, "wq-sync-status").state, "done"); assert.ok(!calls.some(c => c[0] === "wq_sync_fail_me"));
  assert.ok(!JSON.stringify(b.store).includes("JWT."), "لا رمز في التخزين");
});

test("3.0.1 الجدولة: معطّلة أو لم يحن الموعد أو التقطها جهاز آخر أو لا صفحة «إنجاز» = لا شيء", async () => {
  for (const auth of [AUTHR({ sched: SCHED({ enabled: false }) }), AUTHR({ last: new Date().toISOString() }), null, { token: "x" }]) {
    const { b, calls } = schedEnv({ auth }); b.alarm(); await settle(60);
    assert.equal(calls.length, 0, JSON.stringify(auth)); assert.equal(b.created.length, 0);
  }
  const { b, calls } = schedEnv({ rpc: { wq_sync_claim_me: () => ok(null) } }); b.alarm(); await settle(60);
  assert.deepEqual(calls.map(c => c[0]), ["wq_sync_now", "wq_sync_claim_me"]); assert.equal(b.created.length, 0, "جهاز آخر يزامن");
});

test("3.0.1 الإيقاف: 401 من «إنجاز» يوقف الجدولة على الجهاز حتى دخول جديد؛ صفحة دخول وثيقة كذلك مع wq_sync_fail_me('login')", async () => {
  const { b, calls } = schedEnv({ rpc: { wq_sync_now: () => ok({}, 401) } });
  b.alarm(); await settle(60);
  assert.ok(b.store.br.stop_enjaz > 0); const st = lastStatus(b, "wq-sync-status"); assert.equal(st.login, "enjaz");
  calls.length = 0; b.alarm(); await settle(60);
  assert.equal(calls.length, 0, "لا إعادة قبل دخول جديد"); assert.equal(b.sent.filter(m => m.type === "auth-req").pop().state, "login", "الحالة تصل «إنجاز»");
  await b.send({ type: "wq-signed-in" }, WQS(5)); assert.ok(b.store.br.stop_enjaz > 0, "من غير «إنجاز» لا يُقبل");
  await b.send({ type: "wq-signed-in" }, SYS); await settle(5); assert.equal(b.store.br.stop_enjaz, 0);
  b.alarm(); await settle(60); assert.ok(calls.some(c => c[0] === "wq_sync_now"), "استؤنفت بعد الدخول");

  const e = schedEnv(); e.b.alarm(); await settle(80);
  e.b.loaded(100, "https://watheqa.awqaf.gov.kw/Account/Login?ReturnUrl=%2FInbox"); await settle(80);
  const f = e.calls.find(c => c[0] === "wq_sync_fail_me"); assert.deepEqual(f[1], { p_id: 61, p_error: "login", p_token: "11111111-2222-3333-4444-555555555555" });
  assert.ok(e.b.store.br.stop_wq > 0); assert.equal(lastStatus(e.b, "wq-sync-status").login, "wq");
  await e.b.send({ type: "wq-session-ok" }, { tab: { id: 130 }, url: "https://watheqa.awqaf.gov.kw/Account/Login" }); await settle(5); assert.ok(e.b.store.br.stop_wq > 0, "صفحة الدخول ليست دخولًا");
  await e.b.send({ type: "wq-session-ok" }, WQS(130)); await settle(5); assert.equal(e.b.store.br.stop_wq, 0);
});

test("3.0.1 الاستدراك: تشغيل المتصفح (onStartup) يزامن مرة واحدة إن فات موعد، وفشل الدورة المجدولة يُبلَّغ للطلب", async () => {
  const { b, calls } = schedEnv({ wq: { "wq-read": () => ({ ok: false, error: "تعذّرت" }) } });
  b.startup(); b.startup(); await settle(80);
  assert.equal(calls.filter(c => c[0] === "wq_sync_now").length, 1, "مزامنة واحدة");
  b.loaded(100, "https://watheqa.awqaf.gov.kw/Inbox"); await settle(80);
  const f = calls.find(c => c[0] === "wq_sync_fail_me"); assert.equal(f[1].p_id, 61); assert.match(f[1].p_error, /تعذّرت/);
  assert.match(SRC("sw.js"), /self\.addEventListener\("online", \(\) => \{ schedTick\("online"\); \}\)/, "الاستدراك عند عودة الشبكة");
});

test("3.0.1 فتح وثيقة من الخلفية: من «إنجاز» فقط وبمسار داخل وثيقة فقط", async () => {
  const b = boot({ fetchImpl: () => ok({}) });
  assert.deepEqual(await b.send({ type: "wq-open", path: "/Documents/View?id=159001" }, SYS), { ok: true });
  assert.equal(b.created[0].url, "https://watheqa.awqaf.gov.kw/Documents/View?id=159001");
  for (const path_ of ["//evil.example/x", "https://evil.example/", "/x\"><script>", "javascript:alert(1)"]) assert.equal(await b.send({ type: "wq-open", path: path_ }, SYS), undefined, path_);
  assert.equal(await b.send({ type: "wq-open", path: "/Inbox" }, WQS(5)), undefined);
  assert.equal(b.created.length, 1);
});

test("3.0.2 daily_at: مرة يوميًا 7:00 ص الأحد–الخميس فقط، وتعويض في اليوم نفسه، ولا شيء الجمعة والسبت، ونسخة add312 مطابقة", () => {
  const W = require(path.join(ROOT, "bridge/sched.js")), P = require(path.join(ROOT, "src/modules/add312.js")).plan, at = x => Date.parse(x);
  const S = { enabled: true, tz: "Asia/Kuwait", daily_at: "07:00", work_days: [0, 1, 2, 3, 4] };
  const cases = [
    [S, "2026-12-12T09:00:00Z", at("2026-12-13T03:59:00Z")], // الأحد 6:59 ص: لم يحن
    [S, "2026-12-12T09:00:00Z", at("2026-12-13T04:00:00Z")], // الأحد 7:00 ص: يحين
    [S, "2026-12-13T04:01:00Z", at("2026-12-13T09:00:00Z")], // الأحد 12 م بعد مزامنة اليوم: لا
    [S, "2026-12-10T04:01:00Z", at("2026-12-13T10:00:00Z")], // الأحد 1 م والجهاز كان نائمًا 7: تعويض
    [S, "2026-12-10T04:01:00Z", at("2026-12-11T06:00:00Z")], // الجمعة 9 ص: لا
    [S, "2026-12-10T04:01:00Z", at("2026-12-12T06:00:00Z")], // السبت: لا
    [S, "", at("2026-12-11T06:00:00Z")]];                     // بلا آخر مزامنة يوم الجمعة: لا
  const out = cases.map(([s, l, n]) => W.plan(s, l, n));
  assert.deepEqual(out.map(x => x.due), [false, true, false, true, false, false, false]);
  assert.equal(out[0].next, at("2026-12-13T04:00:00Z"));
  assert.equal(out[2].next, at("2026-12-14T04:00:00Z"), "التالي الإثنين 7:00 ص");
  assert.equal(out[4].next, at("2026-12-13T04:00:00Z"), "من الجمعة إلى الأحد 7:00 ص");
  assert.deepEqual(cases.map(([s, l, n]) => P(s, l, n)), out, "add312 تحسب الموعد نفسه");
});
test("3.2.0: الرد الفرعي تُفتح مرفقاته من رابط كتابنا، والكتاب العادي كما كان", async () => {
  const sw = SRC("sw.js"), fn = sw.slice(sw.indexOf("async function subParents"), sw.indexOf("const HOUR = () =>"));
  const rows = [{ id:"844611", no:"2612-5372-02", parent:"162403" }, { id:"150001", no:"2612-1111", parent:"150000" }, { id:"9", no:"2612-2222-02", parent:"m-x" }];
  let url = ""; const run = new Function("SB", "fetch", fn + "; return subParents;")("https://x", async u => { url = u; return { ok:true, json:async () => rows }; });
  assert.deepEqual(await run({ token:"t" }, ["844611", "150001", "9"]), { 844611:"162403" }); assert.match(url, /watheqa_docs\?select=id,no,parent/);
  const fail = new Function("SB", "fetch", fn + "; return subParents;")("https://x", async () => { throw new Error("net"); }); assert.deepEqual(await fail({}, ["1"]), {});
  assert.match(SRC("wq.js"), /id=\$\{encodeURIComponent\(parent \|\| id\)\}\$\{parent \? "&archive="/);
});
test("3.2.1: الأحدث حركة أولًا من كل الصناديق، وحد الردود الفرعية يتسع لها كلها", () => {
  const wq = SRC("wq.js"), pick = n => wq.split("\n").find(l => l.trim().startsWith(`const ${n} = `));
  const newest = new Function(pick("lastOf") + pick("newest") + "return newest;")(), d = (id, t) => ({ id, row:["", "", "", "", "", "", "", t, ""] });
  const own = Array.from({ length:200 }, (_, i) => d("o" + i, "2026/12/10 08:00")), mgr = [d("m1", "2026/12/17 12:02"), d("m2", "2026/12/28 08:45")];
  assert.deepEqual(newest([...own, ...mgr], "2026-12-08T00:00", 5).slice(0, 2).map(x => x.id), ["m2", "m1"]); assert.equal(newest(mgr, "2026-12-20T00:00", 5).length, 1);
  assert.doesNotMatch(wq, /subs\.length < \d/, "لا حد للردود الفرعية: كانت 154 والحد 80");
});
test("4.0: الرد الفرعي يُجرَّب بكل الإنابات، والشبكة تُعاد مرة، وما لم يُفتح يعود بسببه", async () => {
  const wq = SRC("wq.js"), src = wq.slice(wq.indexOf("  async function readSub"), wq.indexOf("  // ===== v2.7 (JL-ATT)")); class Stop extends Error {}
  const mk = f => new Function("readView", "Stop", src + "return readSub;")(f, Stop), calls = [];
  const a = await mk(async d => { calls.push(d.viewAs); return d.viewAs === "9" ? { ...d, body:"نص" } : d; })({ id:"1", viewAs:"" }, ["8", "9"]); assert.equal(a.g.body, "نص"); assert.deepEqual(calls, ["", "8", "9"]);
  let n = 0; const b = await mk(async d => { if (!n++) throw new Error("net"); return { ...d, body:"نص" }; })({ id:"1", viewAs:"8" }, []); assert.ok(b.g); assert.equal(n, 2);
  assert.deepEqual(await mk(async d => d)({ id:"1" }, ["8"]), { g:null, why:"no_access" }); await assert.rejects(mk(async () => { throw new Stop("login"); })({ id:"1" }, []));
});

test("(4.0) الدفعات: كل دفعة غير الأخيرة تحمل more، ومن يطلب بعد بدء الإرسال يُرفض «busy» لا «تمت»، وفشل الثانية لا يُعلن نجاحًا", async () => {
  const docs = Array.from({ length: 310 }, (_, i) => ({ id: String(i + 1) })), run = async failAt => { let n = 0, late = null, b = null;
    b = boot({ fetchImpl: u => { if (u === INGEST) { if (++n === 2) late = b.send(syncJob({ id: "77" }), SYS); return n === failAt ? ok({ ok: false, error: "رفض" }, 400) : ok({ ok: true, n: 150 }); } return ok([]); }, wq: { "wq-read": () => ({ ok: true, docs }) } });
    await b.send(syncJob(), SYS); b.loaded(100, "https://watheqa.awqaf.gov.kw/Inbox"); await settle(200);
    return { posts: b.fetches.filter(f => f.u === INGEST).map(f => JSON.parse(f.o.body)), late: await late, end: lastStatus(b, "wq-sync-status") }; };
  const a = await run(0);
  assert.deepEqual(a.posts.map(p => [p.docs.length, p.more]), [[150, true], [150, true], [10, false]]);
  assert.deepEqual(a.late, { ok: false, busy: true }); assert.equal(a.end.state, "done"); assert.equal(a.end.read, 310);
  const f = await run(2); assert.equal(f.posts.length, 2); assert.ok(f.posts.every(p => p.more === true), "لا دفعة أخيرة فلا إغلاق للطلب"); assert.equal(f.end.state, "failed");
  const srv = fs.readFileSync(path.join(ROOT, "supabase/functions/watheqa-ingest/index.ts"), "utf8");
  assert.match(srv, /if \(parsed\.more !== true\) await sb\.from\("settings"\)\.upsert\(\{ key: "watheqa_sync"/);
});
test("4.0: كتاب ينتظر رجوعه رسميًا يُقرأ مهما قدم تاريخه وبالإنابات، ومعه ردوده، وما لا يُفتح لا يُرسل فارغًا", async () => {
  const wq = SRC("wq.js"), src = wq.slice(wq.indexOf("  async function read(job) {"), wq.indexOf("  // ===== 3.0.1: مرفقات كتاب واحد")), asked = [];
  const readSub = async (d, as) => { asked.push([d.id, as.join()]); return d.id === "900" ? { g: { id: "900", body: "نص", actions: "رجع", viewAs: "8", subs: [{ id: "901", parent: "900" }] } } : d.id === "901" ? { g: { ...d, body: "رد" } } : { g: null, why: "no_access" }; };
  const read = new Function("say", "secretaries", "readInbox", "newest", "readView", "readSub", "Stop", "ATT_BUDGET", "let NOATT;" + src + "return read;")(() => {}, async () => ["8"], async () => [{ id: "1" }], () => [{ id: "1" }], async d => ({ ...d, body: "x" }), readSub, class extends Error {}, {});
  const r = await read({ since: "2026-12-26T00:00", ids: ["900", "902", "1", "x"] });
  assert.equal(r.ok, true, r.error); assert.deepEqual(r.docs.map(d => d.id).sort(), ["1", "900", "901"]); assert.deepEqual(asked.map(a => a[0]), ["900", "902", "901"]); assert.deepEqual(r.miss.map(m => [m.id, m.why]), [["902", "no_access"]], "المتعذر يُذكر"); assert.ok(!("viewAs" in r.docs.find(d => d.id === "900")));
  const page = SRC("page.js"), sw = SRC("sw.js"); assert.equal((page.match(/ids: Array\.isArray\(/g) || []).length, 2, "المزامنة اليدوية والمجدولة"); assert.match(sw, /ids: s\.job\.ids \|\| \[\]/); assert.match(sw, /ids: a\.ids \|\| \[\]/);
});
