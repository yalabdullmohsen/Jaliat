// v322 (تكملة v290): البحث المباشر والفلترة والمتابعة والأخطاء الإملائية والترحيب الجديد. // الأصل v290: «مساعد إنجاز» الموحد في متصفح حقيقي ببيانات اصطناعية (seed.js/fake.js)، بلا أي اتصال خارجي.
// يتحقق من: نقطة دخول واحدة (الأزرار العائمة القديمة مخفية، وصفحتا Copilot والمساعد الذكي تفتحان المساعد)، الأسئلة الإلزامية الإحدى عشرة
// تُجاب بشارة مصدر وبلا أخطاء، مسار Copilot (انتقال وعودة) بلا رقم مدني ولا أسماء، حفظ الرد ملاحظة «من Copilot — غير متحقق»،
// المسودة لا تُنفذ إلا بضغطة، السجل المحلي بلا بيانات حساسة، لوحة المفاتيح على الجوال (visualViewport). صور: آيفون، تابلت، ماك فاتح وداكن.
// التشغيل: node tools/e2e/assistant.e2e.js [مجلد الصور، الافتراضي /tmp/wt-ai/shots-ai]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/shots-ia322";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
const CID = "299999999990";
fs.mkdirSync(OUT, { recursive: true });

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
  (D.requests = D.requests || []).push({ id:"r1", no:41, status:"بانتظار الموافقة", created_at:ts(-6), updated_at:ts(-6), data:{ comm:"الهندية", coord:"منسق تجريبي", subj:"طلب درس أسبوعي", acts:[] } });
  D.tasks.push({ id:"00000000-0000-4000-8000-100000000077", no:77, title:"اعتماد خطة الدروس", assignee:"u1", assigner:"u5", due:day(-2), status:"جديدة", waiting:"mgr", created_at:ts(-10) });
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), errs = [], shots = [];
  const shot = async (p, f) => { const file = path.join(OUT, f); await p.screenshot({ path: file, fullPage: false }); shots.push(file); };
  const open = async (w, h, name, dark) => {
    const ctx = await b.newContext({ bypassCSP:true, viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1, locale: "ar-KW", serviceWorkers: "block", isMobile: false, hasTouch: w < 900, colorScheme: dark ? "dark" : "light" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg|microsoft|office|live\.com|msauth|openstreetmap|tile/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(d => { localStorage.setItem("uid", "u1"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); window.__PERMS = ["iban_view", "fin_export"];
      if (d) localStorage.setItem("jal9:theme", JSON.stringify("dark")); }, !!dark);
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript(extra);
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    await ctx.addInitScript(() => { window.__opened = []; window.__clip = null; window.open = u => { window.__opened.push(String(u)); return null; };
      try { Object.defineProperty(navigator, "clipboard", { value: { writeText: async t => { window.__clip = t; }, readText: async () => window.__clipIn || "" }, configurable: true }); } catch (_) {} });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${name}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant|is not a function|Cannot read/.test(m.text())) errs.push(`${name}: ${m.text()}`); });
    p.on("dialog", d => d.accept());
    await p.goto(`${base}/index.html`, { waitUntil: "commit" });
    await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(1200);
    await p.evaluate(dk => { try { tourEnd(); } catch (e) {} document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew,#tr-card,#tr-ov").forEach(x => x.remove());
      if (dk) document.documentElement.setAttribute("data-theme", "dark"); }, !!dark);
    return { ctx, p };
  };
  const ask = async (p, q) => { const n0 = await p.locator("#ia .ia-a").count(); await p.fill("#ia-q", q); await p.press("#ia-q", "Enter");
    await p.waitForFunction(n => document.querySelectorAll("#ia .ia-a:not(.ia-wait)").length > n && !document.querySelector("#ia .ia-wait"), n0, { timeout: 8000 }).catch(() => errs.push("لا إجابة: " + q));
    return p.evaluate(() => { const m = [...document.querySelectorAll("#ia .ia-a")].pop(); return { badge: m?.querySelector(".ia-badge")?.textContent || "", title: m?.querySelector("h4")?.textContent || "", text: m?.innerText || "", rows: m?.querySelectorAll("tbody tr").length || 0, src: m?.querySelectorAll(".ia-src").length || 0 }; }); };


  { const { ctx, p } = await open(1440, 900, "mac322");
    await shot(p, "ia322-mac-closed.png");
    await p.click("#ia-btn"); await p.waitForTimeout(300);
    const w = await p.evaluate(() => ({ snap: document.querySelectorAll("#ia .ia-st, #ia .ia3-st").length, ctx: document.querySelector("#ia .ia-ht .ia-ctx")?.innerText || "", grp: document.querySelectorAll("#ia .ia-grp").length }));
    if (w.snap !== 4) errs.push("الترحيب بلا اللقطة الحية: " + w.snap); if (!/تسأل من/.test(w.ctx)) errs.push("سطر السياق ليس تحت العنوان"); if (w.grp < 5) errs.push("أقسام القدرات ناقصة");
    await p.click("#ia .ia-all summary"); await p.waitForTimeout(150); await shot(p, "ia322-mac-welcome-all.png");
    const T = [
      ["أنشطة الجالية الهندية", r => /الأنشطة · الجالية الهندية/.test(r.title) && r.rows === 2],
      ["النشاط رقم 3", r => /النشاط رقم 3/.test(r.title) && /محاضرة/.test(r.text)],
      ["التصريح P-2611-001", r => /التصريح P-2611-001/.test(r.title) && /منتهٍ/.test(r.text)],
      ["تصاريح الجالية الهندية", r => /التصاريح · الجالية الهندية/.test(r.title) && r.rows === 1],
      ["أنشطة مسجد النور", r => /مسجد النور/.test(r.title) && r.rows === 1],
      ["خطباء الجالية البنغالية", r => /خطباء الجمعة/.test(r.title) && r.rows === 1],
      ["وللفلبينية؟", r => /خطباء الجمعة.*الجالية الفلبينية/.test(r.title) && /متابعة على/.test(r.text)],
      ["أنشطة الجالية الهندية", r => r.rows === 2], ["وللفلبينية", r => /الأنشطة.*الجالية الفلبينية/.test(r.title) && r.rows === 2],
      ["التصاريح المتاخره", r => /التصاريح المتأخرة/.test(r.title)],
      ["وين التعارضاة", r => /تعارض/.test(r.title)],
      ["توزيع الأنشطة على الجاليات", r => /توزيع/.test(r.title) && r.rows === 3],
      ["وللهندية", r => /(توزيع|حسب الجالية).*الجالية الهندية/.test(r.title) && r.rows === 1],
      ["الأنشطة التي تحتاج تجديدًا للجالية الفلبينية", r => /الجالية الفلبينية/.test(r.title) && r.rows === 1],
      ["الشيخ يوسف حمد", r => /يوسف حمد/.test(r.title) && r.rows === 1],
      ["كيف أصدر تصريح درس؟", r => /قاعدة المعرفة|مساعد إنجاز/.test(r.badge)],
    ];
    for (const [q, ok] of T) { const r = await ask(p, q); if (!ok(r)) errs.push(`«${q}» ⇒ ${r.badge} | ${r.title} | صفوف ${r.rows}`); }
    /* نتائج البحث المباشر لا تصل إلى سياق Copilot */
    await ask(p, "الشيخ يوسف حمد"); await ask(p, "صغ خطاب متابعة للمنسق");
    await p.locator("#ia .ia-a").last().locator("[data-iacpgo]").click(); await p.waitForTimeout(300);
    if (/يوسف حمد/.test(await p.evaluate(() => window.__clip || ""))) errs.push("اسم من نتيجة البحث المباشر وصل إلى نص Copilot");
    await ask(p, "توزيع الأنشطة على الجاليات");
    const nx = await p.evaluate(() => [...document.querySelectorAll("#ia .ia-a:last-of-type .ia-next button")].map(b => b.textContent));
    if (!nx.some(x => /^فقط /.test(x))) errs.push("لا أزرار تصفية بالجالية بعد التوزيع: " + nx.join("|"));
    await p.locator("#ia .ia-a").last().locator(".ia-next button", { hasText: "فقط الهندية" }).click();
    await p.waitForFunction(() => !document.querySelector("#ia .ia-wait"), null, { timeout: 8000 });
    const f = await p.evaluate(() => { const m = [...document.querySelectorAll("#ia .ia-a")].pop(); return { t: m.querySelector("h4").textContent, r: m.querySelectorAll("tbody tr").length }; });
    if (!/الجالية الهندية/.test(f.t) || f.r !== 1) errs.push("زر «فقط الهندية» لم يصفِّ: " + JSON.stringify(f));
    await shot(p, "ia322-mac-filter.png");
    /* الإجابة الطويلة تبدأ من أولها */
    await ask(p, "تقرير شهري"); const top = await p.evaluate(() => { const b = document.getElementById("ia-body"), u = [...b.querySelectorAll(".ia-u")].pop(); const r = u.getBoundingClientRect(), br = b.getBoundingClientRect(); return r.top >= br.top - 2 && r.top < br.top + br.height / 2; }); /* السؤال ظاهر في النصف العلوي؛ الإجابة التي تتسع كاملة لا تمرير بعدها */
    if (!top) errs.push("الإجابة الطويلة لم تُعرض من أولها");
    await shot(p, "ia322-mac-long.png");
    await ask(p, "النشاط رقم 1"); await shot(p, "ia322-mac-act.png");
    await ctx.close(); }
  for (const dark of [false, true]) { const nm = dark ? "iphone322-dark" : "iphone322";
    const { ctx, p } = await open(390, 844, nm, dark);
    await p.click("#ia-btn"); await p.waitForTimeout(300); await shot(p, `ia322-${nm}-welcome.png`);
    await ask(p, "أنشطة الجالية الهندية"); await shot(p, `ia322-${nm}-lookup.png`);
    const ov = await p.evaluate(() => { const P = document.getElementById("ia").getBoundingClientRect(); return [...document.querySelectorAll("#ia *")].some(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > P.right + 1 || r.left < P.left - 1) && !e.closest(".ia-tw"); }); });
    if (ov) errs.push(nm + ": تجاوز أفقي");
    await ctx.close(); }
  { const { ctx, p } = await open(1440, 900, "mac322-dark", true); await p.click("#ia-btn"); await p.waitForTimeout(300); await shot(p, "ia322-mac-dark-welcome.png");
    await ask(p, "التصاريح المتأخرة"); await shot(p, "ia322-mac-dark-answer.png"); await ctx.close(); }
  await b.close(); srv.close();
  if (errs.length) { console.error("FAIL\n- " + [...new Set(errs)].join("\n- ")); console.log(shots.join("\n")); process.exit(1); }
  console.log("OK: v322 بلا أخطاء\n" + shots.join("\n"));
})().catch(e => { console.error(e); process.exit(1); });
