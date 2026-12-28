// JL-PORTAL-FIX (06/12/2026): يدخل «بوابة إنجاز» في متصفح حقيقي برابط جلسة (#s=) كما يفتحها الموظف من «فتح بوابتهم»
// أو المنسق بعد الدخول، مع خادم Supabase وهمي، ثم يخرج، ثم يفتح كل نماذج شاشة الدخول ويرسل «إنشاء حساب».
// يفشل عند أي خطأ JavaScript أو إن لم تُطلب portal_me أو portal_coord_signup.
// التشغيل: node tools/e2e/portal-enter.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/json" };
const ME = { ok: true, comm: "الهندية", dept: "com_m", me: { name: "منسق تجريبي", civil: "", phone: "" }, acts: [], team: [], permits: [], sermons: [], requests: [], news: [] };

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "portal.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(process.env.CHROMIUM_EXEC ? { executablePath:process.env.CHROMIUM_EXEC } : {}); const ctx = await b.newContext({ bypassCSP:true }); const p = await ctx.newPage();
  const errs = [], calls = [];
  p.on("pageerror", e => errs.push(e.message));
  p.on("console", m => { if (m.type() === "error" && /Assignment to constant|TypeError|ReferenceError|SyntaxError/.test(m.text())) errs.push(m.text()); });
  const bodies = {};
  const recToken = "a".repeat(48), coordinatorToken = "b".repeat(48);
  let testSavedRecorder = false;
  const REC_ME = { ...ME, me:{ name:"مسجل تجريبي", role:"مسجّل" }, rec_only:true, rec:{kind:"any"} };
  await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic/, async rt => { const u = rt.request().url(), fn = (/\/rpc\/([\w]+)/.exec(u) || [])[1];
    if (fn) { calls.push(fn); bodies[fn] = rt.request().postData(); }
    const body = fn === "portal_me" ? (JSON.parse(bodies[fn] || "{}").p_s === recToken ? REC_ME : ME) : fn === "portal_coord_signup" ? { ok: true, count: 1, pending: true } : fn === "portal_signin" ? (testSavedRecorder ? { ok:true, list:[{s:coordinatorToken, role:"منسق",comm:"الهندية"}] } : { ok: false, msg: "الرقم المدني أو الرمز غير صحيح" }) : fn && /comms|sermons|requests|permits|reclinks|awards|recreqs|journey|_inbox|signups|accounts/.test(fn) ? [] : fn ? { ok: true } : {};
    await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) }); });
  await p.goto(`${base}/portal.html#s=11111111-1111-1111-1111-111111111111`);
  await p.waitForTimeout(2500);
  const homeText = await p.locator("#app").innerText().catch(() => "");
  await p.evaluate(() => typeof logout === "function" && logout());
  await p.waitForTimeout(800);
  const loginShown = await p.getByText("تسجيل الدخول").first().isVisible().catch(() => false);
  // شاشة الدخول: كل زر يفتح نموذجه بلا خطأ، وإنشاء حساب المنسق يُرسل للخادم (الخطأ الذي أوقف «إنشاء حساب» في 06/12/2026)
  const btn = async name => { await p.evaluate(() => document.getElementById("tg")?.remove()); /* جولة التعريف للزائر الجديد */ await p.getByRole("button", { name }).first().click({ timeout: 5000 }); await p.waitForTimeout(300); };
  const back = async () => { await p.evaluate(() => { mode = "in"; login(); }); await p.waitForTimeout(200); };
  for (const name of ["منسق جالية", "خطيب أو محاضر", "نسيت الرمز السري؟"]) { await btn(name); await back(); }
  // JL-DIGITS: الدخول بأرقام عربية (لوحة الجوال العربية) يصل للخادم بأرقام 0-9
  await back(); await p.fill("#lc", "٢٩٩٩٩٩٩٩٩٩٩٠"); await p.fill("#lk", "١٣٥٧٩"); await p.locator("#lk").press("Enter"); await p.waitForTimeout(600);
  const sg = bodies.portal_signin || "";
  if (!/"p_civil":"299999999990"/.test(sg) || !/"p_pin":"13579"/.test(sg)) errs.push("الدخول بالأرقام العربية لم يصل بأرقام 0-9: " + sg);
  await back();
  await btn("منسق جالية");
  const regOpen = await p.locator("#rg-c").isVisible().catch(() => false);
  if (regOpen) { await p.fill("#rg-c", "2" + "9".repeat(10) + "7"); await p.fill("#rg-p", "10000001"); await p.fill("#rg-k", "4829"); await p.fill("#rg-k2", "4829");
    await p.locator("#rg-k2").press("Enter"); await p.waitForTimeout(800); }
  // حالة جهاز مشترك: الجلسة المحفوظة تخص مسجّلًا، ثم يدخل المنسق بحسابه.
  testSavedRecorder = true;
  await p.evaluate(t => { localStorage.setItem("pc-s", t); localStorage.removeItem("pc-I"); }, recToken);
  await p.goto(`${base}/portal.html`);
  const resume = p.getByRole("button", {name:"متابعة بحساب التسجيل"});
  // 21/12/2026: شاشة الدخول عامة أولًا، وحساب التسجيل المحفوظ خيار مطوي بلا اسم صاحبه
  const saved = p.locator("details.saved-recorder");
  await saved.waitFor({timeout:10000});
  if (!(await p.locator("#lc").isVisible())) errs.push("شاشة الدخول لا تظهر مع جلسة تسجيل محفوظة");
  if (await resume.isVisible()) errs.push("خيار حساب التسجيل غير مطوي");
  if (/مسجل تجريبي/.test(await p.locator("body").innerText())) errs.push("ظهر اسم صاحب التسجيل في شاشة الدخول العامة");
  await saved.locator("summary").click();
  await resume.waitFor({timeout:5000});
  if (await p.locator("[data-rec]").count() || await p.locator("#pc-switch").isVisible()) errs.push("فتحت جلسة التسجيل دون موافقة");
  if (process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+"/account-choice.png"});
  await resume.click();
  await p.getByRole("button", {name:"تبديل الحساب"}).click();
  await p.locator("#lc").waitFor();
  await p.fill("#lc", "299999999990"); await p.fill("#lk", "13579"); await p.locator("#lk").press("Enter");
  await p.waitForFunction(() => document.getElementById("cm").textContent.includes("منسق تجريبي"), null, {timeout:10000});
  if ((await p.locator("#cm").textContent()).includes("مسجل تجريبي")) errs.push("ظهر الحساب السابق بعد دخول المنسق");
  if ((await p.evaluate(()=>localStorage.getItem("pc-s"))) !== coordinatorToken) errs.push("لم تُحفظ جلسة المنسق");
  await b.close(); srv.close();
  if (!regOpen) errs.push("نموذج «إنشاء حساب» لم يُفتح");
  if (regOpen && !calls.includes("portal_coord_signup")) errs.push("«إنشاء حساب» لم يُرسل الطلب للخادم");
  const fail = [];
  if (errs.length) fail.push("أخطاء JS: " + [...new Set(errs)].join(" | "));
  if (!calls.includes("portal_me")) fail.push("لم تُطلب portal_me (البوابة لم تحمّل بيانات الحساب)");
  if (/جارٍ التحميل/.test(homeText) && !/الهندية|منسق تجريبي/.test(homeText)) fail.push("بقيت البوابة على «جارٍ التحميل»");
  if (!loginShown) fail.push("الخروج لم يُرجع شاشة الدخول");
  if (fail.length) { console.error("FAIL\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("OK: دخول البوابة والخروج بلا أخطاء، والطلبات:", [...new Set(calls)].join(", "));
})().catch(e => { console.error("FAIL", e); process.exit(1); });
