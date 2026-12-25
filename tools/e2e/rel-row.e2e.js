// v706: «مرتبط به» في كل نافذة: الاسم يفتح ملفه الشامل، ومنه عودة إلى النافذة نفسها. ومسافة واحدة بين أقسام كل صفحة (لا فراغ يزيد على 24).
// التشغيل: node tools/e2e/rel-row.e2e.js   (بيانات تجريبية، بلا شبكة)
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), ROOT = path.join(__dirname, "../..");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const T = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".svg":"image/svg+xml", ".woff2":"font/woff2" };
function extra(){
  const D = window.__DB, iso = d => d.toISOString().slice(0, 10), day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); }, ts = n => day(n) + "T09:00:00Z";
  const ref = (id, list) => { const r = D.refs.find(x => x.id === id); if (r) r.data.list = list; };
  ref("mosques", [{ id:"m1", name:"عبدالله المبارك", area:"الصالحية", gov:"العاصمة" }, { id:"m2", name:"الدولة الكبير", area:"القبلة", gov:"العاصمة" }, { id:"m3", name:"النور", area:"حولي", gov:"حولي" }]);
  ref("comms", [{ name:"الهندية" }, { name:"الفلبينية" }, { name:"البنغالية" }]);
  ref("docs", [{ no:"2611-50", date:day(-40), subj:"موافقة دروس", comm:"الهندية", start:day(-38), end:day(140) }]);
  const A = (id, n, o) => ({ id, dept:"com_m", data:{ n, type:"درس ديني", comm:"الهندية", mosque:"m1", lect:"الشيخ أحمد سالم", time:"بعد صلاة العشاء", days:[1, 3], status:"مجدول", start:day(-30), end:day(90), ...o } });
  D.acts.push(A("a1", 1, { doc:"2611-50" }), A("a2", 2, { comm:"الفلبينية", lect:"الشيخ يوسف حمد" }), A("a3", 3, { type:"محاضرة دينية", comm:"البنغالية", mosque:"m3", end:day(8), lect:"الشيخ محمد" }),
    A("a4", 4, { comm:"الفلبينية", mosque:"m2", end:day(12), lect:"" }), A("a5", 5, { comm:"الهندية", mosque:"m2", time:"بعد صلاة المغرب", days:[5] }));
  D.khatibs.push({ id:"k1", data:{ mosque:"عبدالله المبارك", pri:"خطيب أول", bak:"خطيب احتياط", comm:"الهندية" } }, { id:"k2", data:{ mosque:"النور", pri:"خطيب ثان", comm:"البنغالية" } });
  const fr = []; { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); while (fr.length < 8) { if (d.getDay() === 5 && iso(d) <= day(0)) fr.push(iso(d)); d.setDate(d.getDate() + 1); if (iso(d) > day(0)) break; } }
  D.sermons = fr.flatMap((f, i) => [{ id:"s1" + i, fri:f, kh_id:"k1", who:i % 3 ? "pri" : "bak" }, { id:"s2" + i, fri:f, kh_id:"k2", who:i === 1 ? "none" : "pri" }]);
  D.permits = [{ id:"p1", no:"P-2611-001", act_id:"a1", until:day(-3), revoked:false, issued_at:ts(-35), issued_by:"u1", code:"12345678", data:{ mosque:"عبدالله المبارك", sheikh:"الشيخ أحمد سالم", comm:"الهندية" } }];
  (D.requests = D.requests || []).push({ id:"r1", no:41, dept:"com_m", kind:"نشاط", status:"بانتظار الموافقة", created_at:ts(-6), updated_at:ts(-6), data:{ comm:"الهندية", coord:"منسق تجريبي", subj:"طلب درس أسبوعي", mosque:"النور", acts:[{ type:"درس ديني", mosque:"عبدالله المبارك", lect:"أحمد سالم", days:[1], time:"بعد صلاة العشاء" }] } });
  D.tasks.push({ id:"00000000-0000-4000-8000-100000000077", no:77, title:"اعتماد خطة الدروس", assignee:"u1", assigner:"u5", due:day(-2), status:"جديدة", waiting:"mgr", created_at:ts(-10) });
  ref("coords", [{ name:"منسق تجريبي", comm:"الهندية", role:"منسق", phone:"50000001", status:"نشط" }]);
  (D.watheqa_docs = D.watheqa_docs || []).push({ id:"w1", no:"2611-50", dir:"in", subj:"موافقة على دروس الجالية الهندية في مسجد النور", body:"نفيدكم بالموافقة على إقامة درس للجالية الهندية في مسجد النور", doc_date:"10/12/2026", approval:true, refs:[], actions:[], sender:"مدير إدارة مساجد حولي" });
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":T[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(d).replace(/ integrity="[^"]*"/g, "") : d); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch(process.env.CHROME ? { executablePath:process.env.CHROME } : {}), bad = [];
  const c = await b.newContext({ bypassCSP:true, viewport:{ width:393, height:860 }, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", reducedMotion:"reduce" });
  await c.route(u => !u.href.startsWith(base), r => r.fulfill({ status:200, contentType:"text/javascript", body:"" }));
  await c.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); sessionStorage.setItem("sri-retry", "1"); });
  await c.addInitScript({ path:path.join(__dirname, "seed.js") }); await c.addInitScript(extra); await c.addInitScript({ path:path.join(__dirname, "fake.js") });
  const p = await c.newPage(); p.on("pageerror", e => bad.push(e.message)); await p.goto(base + "/index.html"); await p.waitForFunction(() => typeof S === "object" && S.acts?.size >= 5 && S.reqs?.length && S.permits?.length && S.wq?.length, null, { timeout:30000 }); await p.waitForTimeout(1500);
  for (const [n, run, want] of [["النشاط", "actForm('a1')", ["مسجد عبدالله المبارك", "الجالية: الهندية", "المنسق: منسق تجريبي"]], ["الطلب", "reqForm('r1')", ["مسجد النور", "مسجد عبدالله المبارك", "الجالية: الهندية"]], ["التصريح", "permitView('p1')", ["مسجد عبدالله المبارك"]], ["الكتاب", "wqForm('w1')", ["مسجد عبدالله المبارك"]], ["الخطيب", "khForm('k1')", ["الأساسي: خطيب أول", "مسجد عبدالله المبارك"]]]) {
    await p.evaluate(run); await p.waitForSelector("#drawer .rel-row", { timeout:8000 }).catch(() => {}); await p.waitForTimeout(500);
    const L = await p.evaluate(() => [...document.querySelectorAll("#drawer .rel-row")].map(r => [...r.querySelectorAll("button")].map(x => x.innerText.trim())));
    if (L.length !== 1) bad.push(`${n}: عدد الأسطر ${L.length}`); else for (const w of want) if (!L[0].includes(w)) bad.push(`${n}: ينقصه «${w}» في ${L[0].join("، ")}`);
    await p.click("#drawer .rel-row button"); await p.waitForTimeout(500); if (await p.evaluate(() => S.view) !== "p360") bad.push(n + ": لم يُفتح الملف الشامل");
    const back = p.locator("#view .p3-bar [data-open]"); if (!(await back.count())) bad.push(n + ": لا زر عودة"); else { await back.click(); await p.waitForTimeout(700); if (await p.evaluate(() => $("#drawer").hidden)) bad.push(n + ": العودة لم تفتح النافذة"); }
    await p.evaluate(() => closeDrawer()); await p.waitForTimeout(200); }
  for (const v of ["portal", "khatibs", "watheqa", "myinbox", "permits", "p360", "acts", "mosques", "rewards", "oblig", "tasks"]) { await p.evaluate(v => go(v), v); await p.waitForTimeout(500);
    const g = await p.evaluate(() => { const K = [...$("#view").children].filter(e => e.offsetHeight && getComputedStyle(e).position !== "absolute"); return Math.max(0, ...K.slice(1).map((e, i) => Math.round(e.getBoundingClientRect().top - K[i].getBoundingClientRect().bottom))); }); if (g > 24) bad.push(`${v}: فراغ ${g}`); }
  await b.close(); srv.close(); if (bad.length) { console.error("FAIL rel-row\n" + bad.join("\n")); process.exit(1); } console.log("PASS rel-row");
})().catch(e => { console.error(e); process.exit(1); });
