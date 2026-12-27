// رحلة ملف التصريح: المنسق يضغط PDF في البوابة فيُطلب ملف تصريحه وحده بجلسته، و«قيد التجهيز» يفتح صفحة التصريح، والرفض برسالة. بيانات اصطناعية.
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), assert = require("node:assert/strict");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright"), ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
const D = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), ID = "11111111-1111-4111-8111-111111111111", SB = "https://nybuospfwbbtejvjivhd.supabase.co";
const ME = { ok: true, comm: "الإندونيسية", dept: "com_m", me: { name: "منسق تجريبي", role: "منسق", civil: "", phone: "" }, mosques: [], acts: [{ id: "a1", type: "درس ديني", mosque: "مسجد الاختبار", days: [1], time: "بعد صلاة المغرب", lect: "محاضر تجريبي", grp: "now" }], approvals: [], permits: [], requests: [], team: [], news: [], circulars: [], accounts: [] };
const PM = [{ id: ID, no: "JL-77-1", code: "AAAABBBB", act: "a1", kind: "درس ديني", place: "مسجد الاختبار، منطقة تجريبية", topic: "درس ديني", sheikh: "محاضر تجريبي", days: [1], time: "بعد صلاة المغرب", issued: D(0), until: D(170), status: "ساري" }];
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(), errs = []; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  for (const [w, dark] of [[390, 0], [1440, 1]]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport: { width: w, height: 844 }, locale: "ar-KW", colorScheme: dark ? "dark" : "light" }), p = await ctx.newPage(), sent = []; let mode = "ok", said = "";
    await ctx.addInitScript(d => { localStorage.setItem("pc-tg1", "1"); localStorage.setItem("pc-tg2", "1"); if (d) localStorage.setItem("pc-theme", "dark"); }, dark);
    p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => { errs.push("نافذة متصفح: " + d.message()); d.accept(); });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic/, rt => { const u = rt.request().url(), fn = (/\/rpc\/(\w+)/.exec(u) || [])[1], j = o => rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(o) });
      if (/functions\/v1\/permit-pdf/.test(u)) { sent.push(rt.request().postDataJSON()); return j(mode === "ok" ? { ok: true, url: SB + "/storage/v1/object/sign/permits/x.pdf?token=t", name: "Tasreeh.pdf" } : { ok: false, why: mode }); }
      if (/object\/sign\/permits/.test(u)) return rt.fulfill({ status: 200, contentType: "application/pdf", headers: { "content-disposition": 'attachment; filename="Tasreeh.pdf"' }, body: "%PDF-1.7\n" });
      return j(fn === "portal_me" ? ME : fn === "portal_me_permits" ? { ok: true, permits: PM, pending: [] } : fn === "verify_permit" ? { found: false } : fn && /comms|sermons|reclinks|awards|recreqs|_inbox|signups|accounts|calendar/.test(fn) ? [] : { ok: true }); });
    await p.goto(`${base}/portal.html#s=abcdef0123456789abcdef0123456789`); await p.waitForFunction(() => typeof draw === "function" && I && I.me); await p.evaluate(() => { document.getElementById("tg")?.remove(); tab = "permits"; draw(); });
    /* نافذة «صدر التصريح» تظهر أولًا كما يراها المنسق، ثم يغلقها */ await p.locator("#sh").waitFor({ timeout: 8000 }); await p.evaluate(() => closeSheet()); await p.locator("#sh").waitFor({ state: "detached", timeout: 4000 });
    const btn = p.locator("[data-ppdf]").first(); await btn.waitFor({ timeout: 8000 }); assert.ok((await btn.boundingBox()).height >= 36);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "تجاوز أفقي " + w); if (SHOTS) await p.waitForTimeout(1200); if (SHOTS) await p.screenshot({ path: `${SHOTS}/portal-permits-${w}.png` });
    const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 8000 }), btn.click()]); assert.equal(dl.suggestedFilename(), "Tasreeh.pdf"); assert.deepEqual(sent[0], { s: "abcdef0123456789abcdef0123456789", id: ID }, "الجلسة والمعرّف وحدهما");
    mode = "denied"; await btn.click(); await p.locator("#say").waitFor({ timeout: 4000 }); said = await p.locator("#say").innerText(); assert.ok(said, "رسالة عند الرفض"); assert.match(p.url(), /portal\.html/);
    mode = "pending"; await btn.click(); await p.waitForURL(/verify\.html#/, { timeout: 8000 }); await ctx.close();
  }
  await b.close(); srv.close(); assert.deepEqual(errs, []); console.log("permit-pdf PASS");
})().catch(e => { console.error(e); process.exit(1); });
