// B25 e2e: لوحة «الموظفون والصلاحيات» بالمفاتيح الدقيقة (إضافة/تعديل/حذف لكل منطقة) + الضبط السريع.
// يقلّد dept_staff_perms (B10+B25: area/op في كل مفتاح) لرئيس القسم، ويلتقط صور 1440/390 فاتح/داكن،
// ويتحقق: ظهور فئات المناطق بأزرار الضبط السريع، و«تعديل فقط» يضبط المعلّق (تعديل فقط) دون إضافة/حذف، بلا أخطاء JS ولا تمرير أفقي.
// التشغيل: node tools/e2e/perm-granular.e2e.js [مجلد الصور، الافتراضي /tmp/perm-granular-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/perm-granular-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });

function b25(){
  const D = window.__DB, uid = () => localStorage.getItem("uid"), me = () => D.profiles.find(p => p.id === uid());
  const P = (id, username, name, role, dept, active, title) => ({ id, username, name, role, dept, active, title: title || "", can_permit: false, created_at: "2026-01-01T00:00:00Z" });
  D.profiles.push(P("u6", "fayez", "فايز رزقان الرشيدي", "admin", "com_m", true, "رئيس القسم"),
    P("u7", "emp_a", "عبدالله المحرر", "editor", "com_m", true, "منسق الجاليات"),
    P("u8", "emp_v", "سالم المشاهد", "viewer", "com_m", true, "متابعة"));
  // المفاتيح: الأساس + الدقيقة من B25 (area/op)
  const K = [];
  const add = (key, label, effect, category, tier, head_can, need_hold, area, op) => K.push({ key, label, effect, category, tier, head_can, need_hold, area, op });
  add("comms_coords", "تعديل الجاليات والمنسقين", "يعدّل قائمتي الجاليات والمنسقين", "الجاليات", "ops", true, false, "comms", "edit");
  add("kh_add", "إضافة خطيب", "يضيف خطباء جددًا", "الخطباء", "ops", true, false, "khatibs", "add");
  add("kh_edit", "تعديل خطيب", "يعدّل بيانات الخطباء", "الخطباء", "ops", true, false, "khatibs", "edit");
  add("kh_delete", "حذف خطيب", "يحذف خطيبًا من جدول الخطباء", "الخطباء", "ops", true, false, "khatibs", "delete");
  add("iban_view", "عرض الآيبان", "يرى أرقام الآيبان كاملة", "بيانات مصرفية", "sensitive", true, true, null, null);
  add("reward_amount_view", "رؤية مبالغ المكافآت", "يرى مبالغ المكافآت. بملف المالك فقط", "الاعتماد المالي", "owner", false, false, null, null);
  const areas = [["acts", "الأنشطة", "نشاط"], ["bookings", "حجوزات القاعات", "حجز"], ["permits", "التصاريح", "تصريح"],
    ["requests", "الطلبات", "طلب"], ["sermons", "خطب الجمعة والمكافآت", "خطبة"], ["tasks", "المهام", "مهمة"],
    ["attendance", "الحضور", "حضور"], ["wqt", "متابعة كتب وثيقة", "متابعة"]];
  const kp = { acts: "acts", bookings: "book", permits: "permit", requests: "req", sermons: "sermon", tasks: "task", attendance: "att", wqt: "wqt" };
  for (const [area, cat, noun] of areas) { const pre = kp[area];
    add(pre + "_add", "إضافة " + noun, "يضيف " + noun, cat, "ops", true, false, area, "add");
    add(pre + "_edit", "تعديل " + noun, "يعدّل " + noun, cat, "ops", true, false, area, "edit");
    add(pre + "_del", "حذف " + noun, "يحذف " + noun, cat, "ops", true, false, area, "delete"); }
  // الموظف المستهدف: «تعديل فقط» على الأنشطة، وكامل الحجوزات، لإظهار تنوّع الضبط
  D.perms = { acts_edit: ["u7"], book_add: ["u7"], book_edit: ["u7"], book_del: ["u7"], iban_view: ["u6"] };
  D.perm_grants = []; D.perm_templates = []; D.perm_delegations = []; D.perm_log = [];
  const heads = { com_m: "u6" };
  const E = (m, code) => ({ message: m, code: code || "42501" });
  const cap = () => { const m = me(); return !m || m.role !== "admin" ? null : m.dept === "all" ? "director" : heads[m.dept] === m.id ? "head" : null; };
  const scope = () => cap() === "head" ? me().dept : "com_m";
  const holds = (u, k) => (D.perms[k] || []).includes(u);
  const eff = u => Object.keys(D.perms).filter(k => holds(u, k)).map(k => ({ perm: k, src: "perm" })).sort((a, b) => a.perm.localeCompare(b.perm));
  const check = (t, k, op) => { const c = cap(), m = me(), p = D.profiles.find(x => x.id === t), key = K.find(x => x.key === k);
    if (!c) return "للمخوّل فقط"; if (t === m.id) return "لا تغيّر صلاحياتك بنفسك"; if (!p) return "الحساب غير موجود";
    if (p.dept === "all") return "حسابات الإدارة العامة بقرار المالك"; if (c === "head" && p.dept !== m.dept) return "ليس من قسمك";
    if (c === "head" && !["editor", "viewer"].includes(p.role)) return "صلاحيات المديرين يغيّرها المدير العام";
    if (!key) return "صلاحية غير معروفة"; if (key.tier === "owner") return "بقرار المالك المباشر فقط";
    if (c === "head" && key.need_hold && op !== "revoke" && !holds(m.id, k)) return "لا تحملها أنت"; return null; };
  const lbl = k => K.find(x => x.key === k);
  const F = {
    perm_admin_cap: () => cap(),
    dept_staff_perms: () => { const c = cap(); if (!c) return E("للمخوّل فقط"); const d = scope(), m = me();
      return { dept: d, dept_name: D.depts.find(x => x.code === d)?.name || d, cap: c, me: m.id, at: new Date().toISOString(),
        head: { user_id: "u6", name: "فايز رزقان الرشيدي", assigned_at: "2026-11-01T00:00:00Z", via: "owner" },
        keys: K.map(k => ({ key: k.key, label: k.label, effect: k.effect, category: k.category, tier: k.tier, area: k.area, op: k.op,
          can: k.tier !== "owner" && (c === "director" || (k.head_can && (!k.need_hold || holds(m.id, k.key)))),
          why: k.tier === "owner" ? "بقرار المالك المباشر فقط" : c === "head" && k.need_hold && !holds(m.id, k.key) ? "لا تحملها أنت" : null })),
        staff: D.profiles.filter(p => p.dept === d).map(p => ({ id: p.id, name: p.name, username: p.username, title: p.title, role: p.role, active: p.active,
          manageable: p.id !== m.id && (c === "director" || ["editor", "viewer"].includes(p.role)), perms: eff(p.id), tasks_open: 0, tasks_late: 0 }))
          .sort((a, b) => (b.role === "admin") - (a.role === "admin") || a.name.localeCompare(b.name, "ar")),
        templates: [], delegations: [], expiring: 0 }; },
    dept_perm_preview: a => { const p = D.profiles.find(x => x.id === a.p_uid), e = eff(p.id), cur = e.map(x => x.perm); let nxt = [...cur]; const gains = [], loses = [], refused = [], notes = [];
      for (const ch of a.p_changes) { const k = lbl(ch.perm), why = check(p.id, ch.perm, ch.op === "revoke" ? "revoke" : "grant");
        if (why) { refused.push({ perm: ch.perm, label: k?.label || ch.perm, why }); continue; }
        if (ch.op === "revoke") { nxt = nxt.filter(x => x !== ch.perm); loses.push({ perm: ch.perm, label: k.label, effect: k.effect }); }
        else if (!nxt.includes(ch.perm)) { nxt.push(ch.perm); gains.push({ perm: ch.perm, label: k.label, effect: k.effect, until: ch.op === "temp" ? ch.until : null }); } }
      const L = ks => K.filter(k => ks.includes(k.key)).map(k => ({ perm: k.key, label: k.label, effect: k.effect }));
      return { target: { id: p.id, name: p.name, role: p.role, dept: p.dept, active: p.active }, before: L(cur), after: L(nxt), gains, loses, refused, notes, can_save: !refused.length && gains.length + loses.length > 0 }; },
    dept_perm_set: a => { const why = check(a.p_uid, a.p_perm, a.p_on ? "grant" : "revoke"); if (why) return E(why); if ((a.p_reason || "").trim().length < 5) return E("اكتب السبب", "22023");
      const L = D.perms[a.p_perm] || (D.perms[a.p_perm] = []), i = L.indexOf(a.p_uid); if (a.p_on && i < 0) L.push(a.p_uid); if (!a.p_on && i >= 0) L.splice(i, 1); return { changed: true, perms: eff(a.p_uid) }; },
  };
  D.rpcFns = Object.assign(D.rpcFns || {}, F);
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), fail = [], seed = fs.readFileSync(path.join(__dirname, "seed.js"), "utf8"), fake = fs.readFileSync(path.join(__dirname, "fake.js"), "utf8");
  const open = async (w, h, mob, theme) => {
    const ctx = await b.newContext({ bypassCSP:true, viewport: { width: w, height: h }, deviceScaleFactor: mob ? 2 : 1, locale: "ar-KW", serviceWorkers: "block", colorScheme: theme === "dark" ? "dark" : "light" });
    const boot = `localStorage.setItem("uid","u6");localStorage.setItem("theme",${JSON.stringify(theme)});\n${seed}\n(${b25.toString()})();\n${fake}`;
    await ctx.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href) || /vendor\/supabase-js/.test(u.href), rt => /supabase-js|supabase\.js/.test(rt.request().url())
      ? rt.fulfill({ status: 200, contentType: "text/javascript", body: boot }) : rt.fulfill({ status: 200, contentType: "text/plain", body: "" }));
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(`${base}/index.html`, { waitUntil: "commit" });
    await p.evaluate(t => document.documentElement.setAttribute("data-theme", t), theme);
    await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 30000 }).catch(() => errs.push("لم تكتمل البيانات")); await p.waitForTimeout(1200);
    await p.evaluate(() => { document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew").forEach(x => x.remove()); const e = [...document.querySelectorAll("button")].find(x => x.textContent.trim() === "إنهاء"); if (e) e.click(); }); await p.waitForTimeout(300);
    await p.evaluate(t => document.documentElement.setAttribute("data-theme", t), theme);
    return { ctx, p, errs };
  };
  const shot = (p, name, full) => p.screenshot({ path: path.join(OUT, name + ".png"), fullPage: full !== false });
  const overflow = async (p, tag) => { const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ow > 1) fail.push(`${tag}: تمرير أفقي ${ow}px`); };

  let checked = false;
  for (const theme of ["light", "dark"]) for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const { ctx, p, errs } = await open(w, h, mob, theme), T = `B25 ${theme} ${w}`;
    await p.evaluate(() => go("deptperm")); await p.waitForTimeout(900);
    await p.locator(".dh-st", { hasText: "عبدالله المحرر" }).click(); await p.waitForTimeout(500);
    const qn = await p.locator(".dh-qset").count();
    if (qn < 8) fail.push(`${T}: أشرطة الضبط السريع ${qn} (المتوقع ≥ 8 منطقة متعددة العمليات)`);
    // لقطة اللوحة الكاملة بالفئات الدقيقة
    await shot(p, `granular-${theme}-${w}`);
    if (!checked) { // تحقق سلوكي مرة واحدة (مستقل عن الثيم والعرض)
      checked = true;
      // الأنشطة: الحالة الابتدائية «تعديل فقط» (acts_edit فقط)
      const st0 = await p.evaluate(() => ["acts_add", "acts_edit", "acts_del"].map(k => document.querySelector(`.ui-switch[data-k="${k}"]`)?.getAttribute("aria-checked")));
      if (JSON.stringify(st0) !== JSON.stringify(["false", "true", "false"])) fail.push(`${T}: حالة الأنشطة الابتدائية ${JSON.stringify(st0)} (المتوقع تعديل فقط)`);
      // زر «الكل» على الأنشطة ⇒ الثلاثة معلّقة on
      await p.locator('.dh-cat', { hasText: "الأنشطة" }).locator('[data-dh="qset"][data-mode="all"]').click(); await p.waitForTimeout(300);
      const st1 = await p.evaluate(() => ["acts_add", "acts_edit", "acts_del"].map(k => document.querySelector(`.ui-switch[data-k="${k}"]`)?.getAttribute("aria-checked")));
      if (JSON.stringify(st1) !== JSON.stringify(["true", "true", "true"])) fail.push(`${T}: «الكل» لم يفعّل الثلاثة ${JSON.stringify(st1)}`);
      // زر «إضافة فقط» ⇒ إضافة on، تعديل/حذف off
      await p.locator('.dh-cat', { hasText: "الأنشطة" }).locator('[data-dh="qset"][data-mode="add"]').click(); await p.waitForTimeout(300);
      const st2 = await p.evaluate(() => ["acts_add", "acts_edit", "acts_del"].map(k => document.querySelector(`.ui-switch[data-k="${k}"]`)?.getAttribute("aria-checked")));
      if (JSON.stringify(st2) !== JSON.stringify(["true", "false", "false"])) fail.push(`${T}: «إضافة فقط» ${JSON.stringify(st2)}`);
      // زر «تعديل فقط» ⇒ تعديل on فقط (لا تغيير فعلي عن الحالة الأصلية فيختفي شريط الحفظ)
      await p.locator('.dh-cat', { hasText: "الأنشطة" }).locator('[data-dh="qset"][data-mode="edit"]').click(); await p.waitForTimeout(300);
      const st3 = await p.evaluate(() => ["acts_add", "acts_edit", "acts_del"].map(k => document.querySelector(`.ui-switch[data-k="${k}"]`)?.getAttribute("aria-checked")));
      if (JSON.stringify(st3) !== JSON.stringify(["false", "true", "false"])) fail.push(`${T}: «تعديل فقط» ${JSON.stringify(st3)}`);
    }
    await overflow(p, T);
    if (errs.length) fail.push(`${T}: أخطاء JS: ` + [...new Set(errs)].join(" | "));
    await ctx.close();
  }
  await b.close(); srv.close();
  if (fail.length) { console.error("فشل:\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("نجح: B25 صلاحيات دقيقة، الصور في " + OUT);
})();
