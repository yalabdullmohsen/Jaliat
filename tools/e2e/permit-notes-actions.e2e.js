// اختبار أزرار التصاريح والملاحظات في Chromium ببيانات اصطناعية فقط.
const assert = require("node:assert/strict");
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json", ".woff2": "font/woff2" };
const WIDTHS = (process.env.WIDTHS || "1440,390").split(",").map(Number);
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
      r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], ext = new Set();
  for (const w of WIDTHS) {
    const ctx = await b.newContext({ bypassCSP:true, viewport: { width: w, height: w > 600 ? 900 : 844 }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar", timezoneId: "Asia/Kuwait" });
    /* لا شبكة خارجية: المكتبات الخارجية فارغة، والخطوط لا تُطلب؛ seed.js وfake.js يقدّمان sb */
    await ctx.route(u => !u.href.startsWith(base), rt => { const u = rt.request().url(); if (!/supabase|jsdelivr|fonts\.g|gstatic/.test(u)) ext.add(u.split("?")[0]);
      return /\.css(\?|$)|fonts\.googleapis/.test(u) ? rt.fulfill({ status: 200, contentType: "text/css", body: "" }) : rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }); });
    await ctx.route("**/vendor/supabase-js@2.45.4/supabase.js", rt => rt.fulfill({status:200,contentType:"text/javascript",body:""}));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); localStorage.setItem("start91:u1", "1"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); let cur = "boot";
    p.on("pageerror", e => errs.push(`${w}/${cur}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|RangeError|Assignment to constant/.test(m.text())) errs.push(`${w}/${cur}: ${m.text().slice(0, 200)}`); });
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof TITLES === "object" && typeof go === "function", null, { timeout: 15000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => document.getElementById("tg")?.remove());
    await p.evaluate(() => {
      S.me = window.__DB.profiles.find(x=>x.id==="u1"); S.admin=true; S.owner=true; S.canWrite=true; for(const key of ["acts","khatibs","notes","mosques","docs","comms","coords"]) S.got.add(key);
      const row = {id:"test-permit",no:"JL-TEST",issued_at:new Date().toISOString(),until:addDays(TODAY,10),code:"AAAABBBB",data:{sheikh:"محاضر تجريبي",mosque:"مسجد الاختبار",date:TODAY}};
      S.permits=[row,{...row,id:"test-ext",no:"JL-EXT",data:{...row.data,ext_path:"permits/test/document.pdf"}}];
      document.querySelector("#login").hidden=true; document.querySelector("#app").hidden=false; S.f.ptab="all"; go("permits");
    });
    await p.waitForTimeout(300);
    const open=p.getByRole("button",{name:"عرض التصريح JL-TEST",exact:true});
    assert.ok((await open.boundingBox()).height >= 44);
    if (w < 600) await open.click(); else { await open.focus(); await p.keyboard.press("Enter"); }
    await p.waitForSelector("#permit-paper",{timeout:5000});
    assert.equal(await p.evaluate(()=>S.form.id),"test-permit");
    await p.locator("#drawer [data-close]").first().click();
    await p.evaluate(() => { window.open=()=>null; window.__DB.signed="https://test.supabase.co/storage/v1/object/sign/requests/"; });
    await p.getByRole("button",{name:"عرض التصريح JL-EXT",exact:true}).click({timeout:5000});
    await p.getByRole("button",{name:"عرض ملف التصريح",exact:true}).click({timeout:5000});
    const file=p.getByRole("link",{name:"افتح ملف التصريح الآن",exact:true});
    await file.waitFor({timeout:5000});
    assert.match(await file.getAttribute("href"),/storage\/v1\/object\/sign\/requests\/permits\/test/);
    await p.locator("#drawer [data-close]").first().click();
    await p.evaluate(() => { S.notes = new Map([["synthetic",{ title:"ملاحظة الاختبار", body:"تفاصيل", date:TODAY, status:"مفتوحة" }]]); go("notes"); });
    const note = p.getByRole("button",{name:"عرض الملاحظة: ملاحظة الاختبار",exact:true});
    await note.click({timeout:5000});
    await p.waitForSelector("#n-title",{timeout:5000});
    assert.equal(await p.locator("#n-title").inputValue(),"ملاحظة الاختبار");
    console.log("PASS permit and notes",w);
    await ctx.close();
  }
  await b.close(); srv.close();
  if (ext.size) errs.push("طلبات شبكة خارجية غير متوقعة: " + [...ext].slice(0, 5).join(" "));
  assert.deepEqual(errs, []);
})().catch(e => { console.error(e); process.exit(1); });
