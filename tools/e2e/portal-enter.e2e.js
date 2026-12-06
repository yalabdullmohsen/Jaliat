// JL-PORTAL-FIX (06/12/2026): يدخل «بوابة إنجاز» في متصفح حقيقي برابط جلسة (#s=) كما يفتحها الموظف من «فتح بوابتهم»
// أو المنسق بعد الدخول، مع خادم Supabase وهمي، ثم يخرج. يفشل عند أي خطأ JavaScript أو إن لم تُطلب portal_me.
// التشغيل: node tools/e2e/portal-enter.e2e.js
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/json" };
const ME = { ok: true, comm: "الهندية", dept: "com_m", me: { name: "منسق تجريبي", civil: "", phone: "" }, acts: [], team: [], permits: [], sermons: [], requests: [], news: [] };

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "portal.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
  const errs = [], calls = [];
  p.on("pageerror", e => errs.push(e.message));
  p.on("console", m => { if (m.type() === "error" && /Assignment to constant|TypeError|ReferenceError|SyntaxError/.test(m.text())) errs.push(m.text()); });
  await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic/, async rt => { const u = rt.request().url(), fn = (/\/rpc\/([\w]+)/.exec(u) || [])[1];
    if (fn) calls.push(fn);
    const body = fn === "portal_me" ? ME : fn && /comms|sermons|requests|permits|reclinks|awards|recreqs|sreports_mine|journey|_inbox|signups|accounts/.test(fn) ? [] : fn ? { ok: true } : {};
    await rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) }); });
  await p.goto(`${base}/portal.html#s=11111111-1111-1111-1111-111111111111`);
  await p.waitForTimeout(2500);
  const homeText = await p.locator("#app").innerText().catch(() => "");
  await p.evaluate(() => typeof logout === "function" && logout());
  await p.waitForTimeout(800);
  const loginShown = await p.getByText("تسجيل الدخول").first().isVisible().catch(() => false);
  await b.close(); srv.close();
  const fail = [];
  if (errs.length) fail.push("أخطاء JS: " + [...new Set(errs)].join(" | "));
  if (!calls.includes("portal_me")) fail.push("لم تُطلب portal_me (البوابة لم تحمّل بيانات الحساب)");
  if (/جارٍ التحميل/.test(homeText) && !/الهندية|منسق تجريبي/.test(homeText)) fail.push("بقيت البوابة على «جارٍ التحميل»");
  if (!loginShown) fail.push("الخروج لم يُرجع شاشة الدخول");
  if (fail.length) { console.error("FAIL\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("OK: دخول البوابة والخروج بلا أخطاء، والطلبات:", [...new Set(calls)].join(", "));
})().catch(e => { console.error("FAIL", e); process.exit(1); });
