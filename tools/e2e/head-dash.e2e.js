// v714: قرارات رئيس القسم كلها في لوحته، والزر ينقل إلى موضع القرار. متصفح حقيقي وبيانات وهمية، وصور للفحص بالعين.
const assert = require("node:assert/strict"), path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/rv-shots"; fs.mkdirSync(OUT, { recursive:true });
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".woff2":"font/woff2", ".webmanifest":"application/json" };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"); if (!f.startsWith(ROOT)) return r.writeHead(403).end();
    fs.readFile(f, (e, b) => { if (e) return r.writeHead(404).end(); r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://127.0.0.1:${srv.address().port}`, b = await chromium.launch(), errs = [];
  for (const [w, h] of [[1440, 900], [820, 1180], [390, 844]]) {
    const ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:h }, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait" });
    await ctx.route(u => !u.href.startsWith(base), rt => /\.css(\?|$)|fonts\.googleapis/.test(rt.request().url()) ? rt.fulfill({ status:200, contentType:"text/css", body:"" }) : rt.fulfill({ status:200, contentType:"text/javascript", body:"" }));
    await ctx.route("**/vendor/supabase-js@2.45.4/supabase.js", rt => rt.fulfill({ status:200, contentType:"text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") }); await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    await ctx.addInitScript(() => { const D = window.__DB;
      const F = ["2027-01-01", "2027-01-08"], R = [];
      for (let i = 0; i < 14; i++) for (const f of F) { const st = i === 2 ? "norec" : i === 5 ? "look" : "ready";
        R.push({ fri:f, kh_id:"kx" + i, mosque:"مسجد التجربة " + (i + 1), comm:"الجالية " + (i % 4 + 1), plan:i === 7 ? "other" : "pri", plan_name:"خطيب " + (i + 1), plan_pid:"", plan_src:"الأساسي", who:st === "norec" ? "pri" : i === 5 ? "bak" : i === 7 ? "other" : "pri",
          name:"خطيب تجريبي " + (i + 1), rec_n:st === "norec" ? 0 : 1, rec_id:st === "norec" ? null : "r" + i, secs:900, state:st, why:st === "look" ? ["مدة التسجيل أقل من 10 دقائق"] : st === "norec" ? ["لا تسجيل صوتي لهذه الجمعة"] : [], saved:null }); }
      D.rpcFns = Object.assign(D.rpcFns || {}, { reward_review:a => ({ month:a.p_month, live:true, locked:false, rows:JSON.parse(JSON.stringify(R)) }),
        reward_mark_batch:a => { const left = []; let n = 0, hd = 0; for (const x of a.p_items) { const r = R.find(z => z.fri === x.fri && z.kh_id === x.kh_id); if (x.kh_id === "kx0" && x.fri === F[0]) { left.push({ fri:x.fri, kh_id:x.kh_id, why:"عدّلها زميلك بعد عرضها" }); continue; }
          if (!r.rec_id && x.who !== "none" && !x.why) { left.push({ fri:x.fri, kh_id:x.kh_id, why:"لا تسجيل يثبتها: اكتب السبب" }); continue; } r.saved = { who:x.who, name:r.name, note:x.why ? "بلا تسجيل: " + x.why : "", at:"t", id:7, held:!!x.why, done:!x.why }; n++; if (x.why) hd++; } return { saved:n, held:hd, left }; },
        reward_hold_decide:a => { window.__hold = a; const r = R.find(z => z.saved?.held); r.saved = { ...r.saved, held:false, done:true, note:"استثناء معتمد: " + a.p_reason }; return r.saved; } }); });
    const p = await ctx.newPage(); let cur = "boot"; p.on("pageerror", e => errs.push(`${w}/${cur}: ${e.message}`));
    await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof TITLES === "object" && typeof go === "function" && !document.querySelector("#app").hidden, null, { timeout:15000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => { document.getElementById("tg")?.remove(); window.dhOnReal = 1; DH.ok = true; DH.cap = DH.cap || {}; RCD.head = true; RCD.loaded = true;
      DH.sp = DH.sp || { staff:[] }; DH.dash = { dept_name:"قسم تجريبي", at:"2026-12-25T20:00:00Z", exec:{}, waiting:{ requests:2, portal:1 }, tx:{ total:9, open:4, late:1, by_status:[] }, obligations:{ total:3, week:1, late:0, by_kind:[] }, perms:{}, workload:[], reward:[], recent:[] };
      SR.rows.set("t1", { fri:"2027-01-01", kh_id:"k1", src:"held", name:"خطيب تجريبي", note:"بلا تسجيل: تجربة" }); go("depthead"); });
    cur = "dash"; await p.waitForTimeout(900); await p.evaluate(() => document.querySelectorAll(".np,.notif-pop").forEach(x => x.remove())); await p.screenshot({ path:`${OUT}/dash-${w}.png` });
    assert.match(await p.locator("#view").innerText(), /ينتظر قرارك[\s\S]*مستحقة استثناءً أم لا/); assert.match(await p.locator(".ex-sum").innerText(), /^بندان ينتظران قرارك/); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.locator('#view [data-go="rewards"]').first().click(); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => S.view), "rewards");
    await ctx.close(); console.log("✓ " + w);
  }
  await b.close(); srv.close(); assert.deepEqual(errs, []); console.log("OK");
})().catch(e => { console.error(e); process.exit(1); });
