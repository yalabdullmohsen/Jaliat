// مصفوفة الأدوار والأقسام (بيانات اصطناعية): لكل مستخدم في seed.js يُفتح كل شاشة معرّفة في TITLES، فيُسجَّل هل بلغها فعلًا أم حُوِّل عنها.
// تُقارَن النتيجة بلقطة معتمدة role-matrix.json؛ أي تغيير في من يرى ماذا يفشل الاختبار حتى يُراجَع ويُحدَّث اللقطة عمدًا (UPDATE=1).
// وتتأكد من الشاشات السبع التي لم يكن لها اختبار مخصص: accts avail backups coordeval lmap odsave staffday (محتوى وأزرار عند من يبلغها).
// التشغيل: node tools/e2e/role-matrix.e2e.js   (CHROME وPW اختياريان)
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SNAP = path.join(__dirname, "role-matrix.json");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json", ".woff2": "font/woff2" };
const SEVEN = ["accts", "avail", "backups", "coordeval", "lmap", "odsave", "staffday"];
const USERS = ["u1", "u2", "u3", "u4", "u5", "u6", "u7"];   /* u6 مشاهد/all (مراقبة) وu7 محرر/ctl_x تُضافان هنا فقط حتى لا تتأثر بقية الاختبارات */
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {});
  const errs = [], matrix = {}, seven = {};
  /* الأدوار معًا في سياقات منفصلة، والانتظار حتى يظهر المحتوى لا زمنًا ثابتًا (كان 142 ث من 153) */
  await Promise.all(USERS.map(async uid => {
    const ctx = await b.newContext({ bypassCSP:true, viewport: { width: 1440, height: 900 }, serviceWorkers: "block", locale: "ar", timezoneId: "Asia/Kuwait" });
    await ctx.route(u => !u.href.startsWith(base), rt => /\.css(\?|$)|fonts\.googleapis/.test(rt.request().url()) ? rt.fulfill({ status: 200, contentType: "text/css", body: "" }) : rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(id => { localStorage.setItem("uid", id); localStorage.setItem("jl-last-seen:" + id, "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1"); }, uid);
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript(() => { const P = (id, username, name, role, dept) => ({ id, username, name, role, dept, active: true, title: "", can_permit: false, created_at: "2026-01-01T00:00:00Z" }); window.__DB.profiles.push(P("u6", "mon_all", "مراقب عام", "viewer", "all"), P("u7", "mon_ctl", "مراقبة", "editor", "ctl_x")); });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); let cur = "boot";
    p.on("pageerror", e => errs.push(`${uid}/${cur}: ${e.message}`));
    await p.goto(`${base}/index.html`);
    await p.waitForFunction(() => typeof TITLES === "object" && typeof S !== "undefined" && S.me && !document.getElementById("app").hidden, null, { timeout: 20000 }).catch(() => errs.push(`${uid}: لم تُقلع الواجهة`));
    await p.evaluate(() => document.getElementById("tg")?.remove());
    const views = await p.evaluate(() => Object.keys(TITLES)); matrix[uid] = {};
    for (const v of views) {
      cur = v;
      await p.evaluate(v => { try { closeDrawer?.(); } catch (_) { /* لا درج */ } go(v); }, v); await p.waitForFunction(() => { const e = document.getElementById("view"); return e && (e.innerText || "").trim().length >= 8 && !e.querySelector(".loading"); }, null, { timeout:1500, polling:40 }).catch(() => {}); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
      const st = await p.evaluate(() => { const el = document.getElementById("view"); return { view: S.view, chars: (el?.innerText || "").trim().length, acts: el.querySelectorAll("button,a[href],[data-go],[data-act],input,select,textarea").length, login: !document.getElementById("login").hidden }; });
      if (st.login) errs.push(`${uid}/${v}: شاشة الدخول ظاهرة`);
      matrix[uid][v] = st.view === v ? "ok" : "redirect:" + st.view;
      if (st.view === v && st.chars < 8) errs.push(`${uid}/${v}: شاشة بلا محتوى`);
      if (SEVEN.includes(v) && st.view === v) { seven[v] ||= []; seven[v].push({ uid, chars: st.chars, acts: st.acts }); }
    }
    await p.waitForTimeout(500); await ctx.close();
  }));
  await b.close(); srv.close();
  const me = { u1: "admin/all", u2: "admin/ext_aid", u3: "editor/ext_aid", u4: "editor/ext_research", u5: "editor/com_m", u6: "viewer/all", u7: "editor/ctl_x" };
  if (["u3", "u5", "u6", "u7"].some(u => (matrix[u] || {}).users === "ok")) errs.push("غير مدير بلغ شاشة المستخدمين");
  for (const v of SEVEN) { if (!seven[v]) errs.push(`الشاشة ${v} لا يبلغها أي دور في المصفوفة`); else if (!seven[v].some(x => x.chars >= 20)) errs.push(`الشاشة ${v} بلا محتوى عند من يبلغها`); }
  const out = { roles: me, matrix, seven_screens_reached_by: Object.fromEntries(Object.keys(seven).sort().map(k => [k, seven[k].map(x => x.uid).sort()])) };
  if (process.env.UPDATE === "1" || !fs.existsSync(SNAP)) fs.writeFileSync(SNAP, JSON.stringify(out, null, 1));
  else { const old = JSON.parse(fs.readFileSync(SNAP, "utf8")); for (const u of USERS) for (const v of Object.keys({ ...old.matrix[u], ...matrix[u] })) if (old.matrix[u]?.[v] !== matrix[u][v]) errs.push(`تغيّرت صلاحية ${u} (${me[u]}) على ${v}: كانت ${old.matrix[u]?.[v]} صارت ${matrix[u][v]} — راجعها ثم UPDATE=1`); }
  if (errs.length) { console.error("FAIL role-matrix\n" + [...new Set(errs)].slice(0, 40).join("\n")); process.exit(1); }
  console.log(`PASS role-matrix: ${USERS.length} أدوار × ${Object.keys(matrix.u1).length} شاشة؛ السبع: ` + Object.entries(out.seven_screens_reached_by).map(([k, a]) => `${k}=${a.join("+")}`).join(" "));
})().catch(e => { console.error(e); process.exit(1); });
