// v477 e2e: لوحة توزيع الأدوار (B23) في متصفح حقيقي ببيانات اصطناعية (seed.js + fake.js + تقليد wq_role_* بقواعد الخادم).
// يلتقط صورًا 1440 و390 فاتح وداكن لرئيس القسم، وصورة لمدير الإدارة العامة (صف المالك محمي)، ويتحقق:
// المدخل للمدير فقط، صف المالك مقفل «محمي»، الذات مقفلة، الحفظ يستدعي wq_set_role بسبب، السجل يظهر، لا أخطاء JS، لا تمرير أفقي.
// التشغيل: node tools/e2e/perm-panel.e2e.js [مجلد الصور، الافتراضي /tmp/perm-panel-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/perm-panel-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });

/* تقليد دوال B23 داخل الصفحة بقواعد الخادم: النطاق، الذات، المالك المحمي، آخر مدير all، السبب الإلزامي */
function b23(){
  const D = window.__DB, uid = () => localStorage.getItem("uid"), me = () => D.profiles.find(p => p.id === uid());
  const P = (id, username, name, role, dept, active, title) => ({ id, username, name, role, dept, active, title: title || "", can_permit: false, created_at: "2026-01-01T00:00:00Z" });
  // مدير عام ثانٍ (sat) ومزيد من موظفي الجاليات ورئيس القسم (fayez)
  D.profiles.push(P("u10", "sat", "سطام خالد المزين", "admin", "all", true, "مدير إدارة العلاقات الخارجية"),
    P("u6", "fayez", "فايز رزقان الرشيدي", "admin", "com_m", true, "رئيس قسم الجاليات"),
    P("u7", "abdulrahman", "عبدالرحمن المحرر", "editor", "com_m", true, "منسق الجاليات"),
    P("u8", "salem", "سالم المشاهد", "viewer", "com_m", true, "متابعة"),
    P("u9", "khaled", "خالد المدير المساعد", "admin", "com_m", true, "باحث دراسات"));
  const heads = { com_m: "u6" };
  const iso = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 19) + "+00:00";
  D.role_audit = [
    { id: 3, at: iso(-0.1), actor: "u6", actor_name: "فايز رزقان الرشيدي", actor_cap: "head", target: "u7", target_name: "عبدالرحمن المحرر", dept: "com_m", old_role: "viewer", new_role: "editor", reason: "إسناد إدخال أنشطة الجاليات إليه" },
    { id: 2, at: iso(-1), actor: "u6", actor_name: "فايز رزقان الرشيدي", actor_cap: "head", target: "u8", target_name: "سالم المشاهد", dept: "com_m", old_role: "editor", new_role: "viewer", reason: "انتهاء تكليفه بالإدخال، اطلاع فقط" },
    { id: 1, at: iso(-3), actor: "u1", actor_name: "يوسف", actor_cap: "director", target: "u9", target_name: "خالد المدير المساعد", dept: "com_m", old_role: "editor", new_role: "admin", reason: "ترقيته لمدير مساعد في القسم بقرار موثّق" }];
  const cap = () => { const m = me(); return !m || m.role !== "admin" ? null : m.dept === "all" ? "director" : heads[m.dept] === m.id ? "head" : null; };
  const headDept = () => { const m = me(); return m && heads[m.dept] === m.id ? m.dept : null; };
  const E = (m, code) => ({ message: m, code: code || "42501" });
  const lastAllAdmin = p => p.dept === "all" && p.role === "admin" && p.active && !D.profiles.some(q => q.dept === "all" && q.role === "admin" && q.active && q.id !== p.id);
  const F = {
    wq_role_list: a => { const c = cap(), m = me(); if (!c) return E("توزيع الأدوار لرئيس القسم أو المالك فقط");
      let scope = c === "head" ? headDept() : (a && a.p_dept ? a.p_dept : null); if (scope === "all") scope = null;
      const staff = D.profiles.filter(p => p.dept && (!scope || p.dept === scope) && (c === "director" || p.dept === headDept()))
        .map(p => ({ id: p.id, username: p.username, name: p.name || p.username, title: p.title, role: p.role, dept: p.dept, active: p.active,
          is_head: Object.values(heads).includes(p.id), is_owner: p.username === "yousef", is_self: p.id === m.id, last_all_admin: lastAllAdmin(p),
          editable: p.id !== m.id && p.username !== "yousef" && (c === "director" || p.dept === headDept()),
          lock: p.id === m.id ? "self" : p.username === "yousef" ? "owner" : (c === "head" && p.dept !== headDept()) ? "scope" : "" }))
        .sort((x, y) => (x.dept + x.name).localeCompare(y.dept + y.name, "ar"));
      return { cap: c, dept: scope || "all", me: m.id, roles: ["admin", "editor", "viewer"], staff }; },
    wq_role_audit_list: () => { const c = cap(); if (!c) return E("سجل الأدوار لرئيس القسم أو المالك فقط");
      const scope = c === "head" ? headDept() : null; return D.role_audit.filter(a => !scope || a.dept === scope); },
    wq_set_role: a => { const c = cap(), m = me(), t = D.profiles.find(p => p.id === a.p_user); if (!c) return E("توزيع الأدوار لرئيس القسم أو المالك فقط");
      if (!["admin", "editor", "viewer"].includes(a.p_role)) return E("دور غير معروف", "22023");
      if ((a.p_reason || "").trim().length < 5) return E("اكتب سبب تغيير الدور (من 5 إلى 500 حرف)", "22023");
      if (a.p_user === m.id) return E("لا تغيّر دورك بنفسك"); if (!t) return E("الحساب غير موجود", "22023");
      if (t.username === "yousef" && a.p_role !== "admin") return E("لا يمكن خفض دور مالك النظام؛ تبقى له صلاحية الاسترجاع والدخول");
      if (t.active && t.role === "admin" && t.dept === "all" && a.p_role !== "admin" && !D.profiles.some(q => q.dept === "all" && q.role === "admin" && q.active && q.id !== t.id)) return E("لا يمكن خفض آخر مدير للإدارة العامة");
      if (c === "head" && t.dept !== headDept()) return E("لا تدير إلا موظفي قسمك");
      if (t.role === a.p_role) return 0; const old = t.role; t.role = a.p_role;
      D.role_audit.unshift({ id: D.role_audit.length + 10, at: new Date().toISOString(), actor: m.id, actor_name: m.name, actor_cap: c, target: t.id, target_name: t.name, dept: t.dept, old_role: old, new_role: a.p_role, reason: a.p_reason });
      return D.role_audit[0].id; },
  };
  D.rpcFns = Object.assign(D.rpcFns || {}, F);
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), fail = [], seed = fs.readFileSync(path.join(__dirname, "seed.js"), "utf8"), fake = fs.readFileSync(path.join(__dirname, "fake.js"), "utf8");
  const open = async (w, h, uid, mobile, dark) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, locale: "ar-KW", serviceWorkers: "block", colorScheme: dark ? "dark" : "light" });
    const boot = `localStorage.setItem("uid", ${JSON.stringify(uid)});${dark ? `localStorage.setItem("theme","dark");` : ""}\n${seed}\n(${b23.toString()})();\n${fake}`;
    await ctx.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href) || /vendor\/supabase-js/.test(u.href), rt => /supabase-js|supabase\.js/.test(rt.request().url())
      ? rt.fulfill({ status: 200, contentType: "text/javascript", body: boot }) : rt.fulfill({ status: 200, contentType: "text/plain", body: "" }));
    const p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message)); if (process.env.DBG) p.on("console", m => console.log("con", m.text().slice(0, 200)));
    await p.goto(`${base}/index.html`, { waitUntil: "commit" });
    await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 30000 }).catch(() => errs.push("لم تكتمل البيانات"));
    if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew").forEach(x => x.remove()); const e = [...document.querySelectorAll("button")].find(x => x.textContent.trim() === "إنهاء"); if (e) e.click(); }); await p.waitForTimeout(300);
    return { ctx, p, errs };
  };
  const shot = (p, name, full) => p.screenshot({ path: path.join(OUT, name + ".png"), fullPage: full !== false });
  const overflow = async (p, tag) => { const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ow > 1) fail.push(`${tag}: تمرير أفقي ${ow}px`); };
  const gov = async (p, v) => { await p.evaluate(x => go(x), v); await p.waitForTimeout(800); };

  /* 1) رئيس القسم (fayez): 1440/390 × فاتح/داكن */
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) for (const dark of [false, true]) {
    const { ctx, p, errs } = await open(w, h, "u6", mob, dark), T = `رئيس القسم ${w}${dark ? " داكن" : ""}`;
    if (await p.locator('#nav [data-nav="perm"]').count() !== 1) fail.push(`${T}: لا مدخل «توزيع الأدوار» في القائمة`);
    await gov(p, "perm");
    const n = await p.locator(".pm-tbl tbody tr").count(); if (n !== 5) fail.push(`${T}: صفوف القسم ${n} بدل 5 (كلها com_m)`);
    if (await p.locator(".pm-tbl tbody tr", { hasText: "يوسف" }).count()) fail.push(`${T}: ظهر المالك في نطاق رئيس القسم`);
    // صف فايز نفسه مقفل (أنت)، وبقية موظفي com_m الأربعة قابلة للتغيير
    if (await p.locator('.pm-tbl .pm-sel').count() !== 4) fail.push(`${T}: عدد قوائم اختيار الدور ${await p.locator('.pm-tbl .pm-sel').count()} بدل 4`);
    await shot(p, `perm-${w}${dark ? "-dark" : "-light"}-list`);
    if (!dark && w === 1440) {
      // حفظ: ترقية «عبدالرحمن» من editor إلى admin بسبب
      const row = p.locator('.pm-tbl tbody tr', { hasText: "عبدالرحمن" });
      await row.locator(".pm-sel").selectOption("admin"); await p.waitForTimeout(300);
      await row.locator(".pm-reason").fill("إسناد إدارة مهام القسم إليه بقرار موثّق"); await p.waitForTimeout(200);
      await shot(p, `perm-${w}-edit`);
      if (await row.locator(".pm-save").isDisabled()) fail.push(`${T}: زر الحفظ معطّل رغم اكتمال السبب والدور`);
      await row.locator(".pm-save").click(); await p.waitForTimeout(800);
      const calls = await p.evaluate(() => window.__DB.calls.filter(c => c[1] === "wq_set_role").map(c => c[2]));
      if (!calls.length || calls[0].p_role !== "admin" || !calls[0].p_reason) fail.push(`${T}: استدعاء wq_set_role غير صحيح: ${JSON.stringify(calls)}`);
      if (await p.evaluate(() => window.__DB.profiles.find(x => x.username === "abdulrahman").role) !== "admin") fail.push(`${T}: لم يتغيّر الدور`);
    }
    if (errs.length) fail.push(`${T}: أخطاء JS: ${[...new Set(errs)].join(" | ")}`);
    await overflow(p, T); await ctx.close();
  }

  /* 2) مدير الإدارة العامة (سطام، مدير آخر غير المالك): يرى كل الأقسام وصف المالك مقفل «محمي»، ولا يخفض المالك */
  { const { ctx, p, errs } = await open(1440, 900, "u10", false, false), T = "المدير العام";
    if (!(await p.locator('#nav [data-nav="perm"]').count())) fail.push(`${T}: لا مدخل`);
    await gov(p, "perm");
    const own = p.locator('.pm-tbl tbody tr', { hasText: "يوسف" });
    if (!(await own.count())) fail.push(`${T}: صف المالك غير ظاهر`);
    else { if (!/محمي/.test(await own.first().innerText())) fail.push(`${T}: صف المالك بلا وسم محمي`);
      if (await own.locator(".pm-sel").count()) fail.push(`${T}: صف المالك قابل للتغيير (يجب أن يكون مقفلًا)`); }
    await shot(p, "perm-1440-director");
    // محاولة خفض المالك ترفض خادميًّا (الزر غير موجود، فنتحقق من الدالة مباشرة)
    const denied = await p.evaluate(async () => { const r = await sb.rpc("wq_set_role", { p_user: window.__DB.profiles.find(x => x.username === "yousef").id, p_role: "viewer", p_reason: "محاولة خفض المالك للاختبار" }); return r.error && r.error.message; });
    if (!denied || !/مالك النظام/.test(denied)) fail.push(`${T}: لم يُرفض خفض المالك: ${denied}`);
    if (errs.length) fail.push(`${T}: أخطاء JS: ${errs.join(" | ")}`);
    await overflow(p, T); await ctx.close(); }

  /* 3) موظف عادي (محرر): لا مدخل ولا محتوى */
  { const { ctx, p } = await open(1440, 900, "u5", false, false), T = "المحرر";
    if (await p.locator('#nav [data-nav="perm"]:not([hidden])').count()) fail.push(`${T}: يرى المدخل`);
    await gov(p, "perm"); if (await p.locator(".pm-tbl").count()) fail.push(`${T}: تظهر اللوحة لموظف عادي`);
    await ctx.close(); }

  await b.close(); srv.close();
  if (fail.length) { console.error("فشل:\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("نجح: لوحة توزيع الأدوار (رئيس القسم والمدير العام والمحرر)، والصور في " + OUT);
})();
