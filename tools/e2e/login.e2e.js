// v779: شاشة الدخول: رابط البوابة ظاهر ويبرز لمن كتب رقمه أو أخطأ مرتين، والاسم يُنظَّف من الأرقام العربية والعلامات الخفية.
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.env.SHOTS || "/tmp/login-shots", TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html"), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(q.url.split("?")[0])] || "application/octet-stream" }); r.end(b); })).listen(0);
  const b = await chromium.launch(), errs = [], ok = (c, m) => { if (!c) errs.push(m); };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "ar" });
  await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
  await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); sessionStorage.setItem("sri-retry", "1"); });
  for (const f of ["seed.js", "fake.js"]) await ctx.addInitScript({ path: path.join(__dirname, f) });
  const p = await ctx.newPage(); p.on("pageerror", e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction(() => typeof S !== "undefined" && S.me, null, { timeout: 15000 });
  await p.evaluate(() => { document.getElementById("tg")?.remove(); window.__M = []; sb.auth.signInWithPassword = async x => { window.__M.push(x.email); return { data: {}, error: { code: "invalid_credentials", message: "Invalid login credentials" } }; }; showLogin(); });
  const go = async u => { await p.fill("#lg-user", u); await p.fill("#lg-pass", "x1"); await p.click("#lg-go"); await p.waitForTimeout(150); }, on = () => p.evaluate(() => document.querySelector("#lg-portal").classList.contains("on"));
  ok(await p.locator('#lg-portal[href="portal.html"]').isVisible(), "رابط البوابة غير ظاهر");
  await go("\u200f Test٥ "); ok(/^test5@/.test(await p.evaluate(() => window.__M[0])), "الاسم لم يُنظَّف: " + await p.evaluate(() => window.__M[0])); ok(!(await on()), "برز الرابط من أول خطأ");
  await go("test5"); ok(await on(), "لم يبرز الرابط بعد خطأين"); ok(await p.evaluate(() => document.querySelector("#lg-portal").getBoundingClientRect().bottom < innerHeight), "الرابط خارج الشاشة وقت الخطأ"); await p.screenshot({ path: path.join(OUT, "login.png") });
  await p.evaluate(() => { showLogin.n = 0; document.querySelector("#lg-portal").classList.remove("on"); }); await go("50000000"); ok(await on(), "من كتب رقمه لم يُدل على البوابة");
  /* من أعادت إرسال طلب حسابها من الجهاز نفسه يبقى معها الطلب الأول، فلا تعلق على «بانتظار الموافقة» بعد اعتماده */
  const ar = await p.evaluate(async () => { const st = {}, real = sb.rpc.bind(sb); sb.rpc = async (f, a) => f === "request_account" ? { data:{ id:"second" } } : f === "account_request_status" ? { data:st[a.p_id] || "pending" } : real(f, a); window.pwLeaked = async () => false;
    const send = async () => { arForm(); for (const [k, v] of Object.entries({ "ar-name":"موظفة تجريبية", "ar-user":"testuser", "ar-pass":"Abcdefgh-12345", "ar-pass2":"Abcdefgh-12345" })) document.getElementById(k).value = v; document.getElementById("ar-dept").value = "com_m"; document.getElementById("ar-form").requestSubmit(); await new Promise(r => setTimeout(r, 400)); };
    arSet({ id:"first", u:"testuser" }); st.first = "approved"; await send(); const t = document.getElementById("ar-st")?.textContent || ""; st.first = "rejected"; st.second = "approved"; arBack(); await new Promise(r => setTimeout(r, 200)); return { t, t2:document.getElementById("ar-st")?.textContent || "" }; });
  ok(/تمت الموافقة/.test(ar.t) && /تمت الموافقة/.test(ar.t2), "الطلب المكرر من الجهاز نفسه: " + JSON.stringify(ar));
  /* نسيت كلمة المرور: الموظفة تختار كلمتها، والمالك يوافق */
  await p.evaluate(() => { arSet(null); arBack(); window.pwLeaked = async () => false; window.__P = { st:"pending" }; const real = sb.rpc.bind(sb); sb.rpc = async (f, a) => { if (f === "staff_pw_forgot") { __P.a = a; return { data:{ id:"r1", code:"4821" } }; } if (f === "staff_pw_status") return { data:{ st:__P.st, u:"testuser" } };
    if (f === "staff_pw_list") return { data:__P.done ? [] : [{ id:"r1", name:"موظفة تجريبية", username:"testuser", title:"مترجم", phone:"50000001", phone_ok:false, code:"4821", at:new Date().toISOString() }] }; if (f === "staff_pw_decide") { __P.done = a; return { data:{ ok:true } }; } return real(f, a); }; });
  await p.click("[data-forgot]"); ok(!(await p.locator("#lg-form").isVisible()), "نموذج الدخول بقي مع نموذج النسيان"); await p.screenshot({ path:path.join(OUT, "forgot.png") });
  await p.fill("#pwf-user", "TestUser"); await p.fill("#pwf-phone", "٥٠٠٠"); await p.fill("#pwf-pass", "Abcdefgh-12345"); await p.fill("#pwf-pass2", "Abcdefgh-1234"); await p.click("#pwf-go"); ok(/هاتفك كامل/.test(await p.textContent("#pwf-err")), "الهاتف الناقص قُبل");
  await p.fill("#pwf-phone", "٥٠٠٠٠٠٠١"); await p.click("#pwf-go"); ok(/غير متطابقتين/.test(await p.textContent("#pwf-err")), "الكلمتان المختلفتان قُبلتا");
  await p.fill("#pwf-pass2", "Abcdefgh-12345"); await p.click("#pwf-go"); await p.waitForSelector("#pwf-st"); ok(/رمز طلبك 4821/.test(await p.textContent("#pwf-st")) && await p.evaluate(() => __P.a.p_username === "testuser"), "حالة الطلب لم تظهر"); await p.screenshot({ path:path.join(OUT, "forgot-wait.png") });
  await p.evaluate(() => { __P.st = "approved"; arBack(); }); await p.waitForFunction(() => /تمت الموافقة/.test(document.querySelector("#pwf-st")?.textContent || "")); ok(await p.inputValue("#lg-user") === "testuser", "اسم المستخدم لم يُكتب بعد الموافقة");
  await p.evaluate(async () => { document.querySelector("#login").hidden = true; document.querySelector("#app").hidden = false; S.auth.owner = true; await pwfLoad(); go("users"); render(); }); await p.click('[data-pwfview="r1"]'); await p.waitForSelector('[data-pwfok="r1"]'); ok(/يخالف المسجل/.test(await p.textContent("#drawer")) && /4821/.test(await p.textContent("#drawer")), "لا تحذير من الهاتف المخالف"); await p.waitForTimeout(350); await p.screenshot({ path:path.join(OUT, "forgot-owner.png") });
  await p.click('[data-pwfok="r1"]'); await p.waitForFunction(() => __P.done?.p_ok === true && !document.querySelector("[data-pwfview]"));
  await b.close(); srv.close(); if (errs.length) { console.error("FAIL\n- " + errs.join("\n- ")); process.exit(1); } console.log("PASS login");
})().catch(e => { console.error("FAIL", e); process.exit(1); });
