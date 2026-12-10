// v281 e2e: منظومة صلاحيات رئيس القسم في متصفح حقيقي ببيانات اصطناعية (seed.js + fake.js + تقليد دوال B10 بقواعدها).
// الأدوار: رئيس القسم، محرر، مدير قسم آخر، مدير الإدارة العامة، وحالة «قبل تطبيق B10» (PGRST202).
// يلتقط صورًا بعرض 1440 و390 ويتحقق: المدخل للمخوّل فقط، المعاينة قبل الحفظ، المفتاح المالي مقفل، لا أخطاء JS، لا تمرير أفقي.
// التشغيل: node tools/e2e/dept-head.e2e.js [مجلد الصور، الافتراضي /tmp/dept-head-shots]
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/dept-head-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });

/* تقليد خادم B10 داخل الصفحة: القواعد نفسها (القسم، الذات، قائمة السماح، المالي بقرار المالك، حمل الحساس) */
function b10(missing){
  const D = window.__DB, uid = () => localStorage.getItem("uid"), me = () => D.profiles.find(p => p.id === uid());
  const P = (id, username, name, role, dept, active, title) => ({ id, username, name, role, dept, active, title: title || "", can_permit: false, created_at: "2026-01-01T00:00:00Z" });
  D.profiles.push(P("u6", "fayez", "فايز رزقان الرشيدي", "admin", "com_m", true, "رئيس القسم"), P("u7", "emp_a", "عبدالله المحرر", "editor", "com_m", true, "منسق الجاليات"),
    P("u8", "emp_v", "سالم المشاهد", "viewer", "com_m", true, "متابعة"), P("u9", "emp_off", "موظف موقوف", "editor", "com_m", false, ""));
  const iso = d => new Date(Date.now() + d * 864e5).toISOString();
  D.perms = { comms_coords: ["u5"], kh_delete: ["u5"], iban_view: ["u6", "u7"], iban_edit: ["u6"], fin_export: ["u6"], reward_amount_view: ["u6"], reward_approve: [] };
  D.perm_grants = [{ id: 1, user_id: "u7", perm: "comms_edit", kind: "temp", from: iso(-2), until: iso(5) }];
  D.perm_templates = [{ id: 1, dept: "com_m", name: "منسق الجاليات", perms: ["comms_coords", "comms_edit"], note: "لمن يتابع المنسقين", updated_at: iso(-3) }];
  D.perm_delegations = [{ id: 1, dept: "com_m", from: "u7", to: "u5", perms: ["iban_view"], tasks: 2, starts_at: iso(-1), ends_at: iso(6), state: "active", reason: "إجازة سنوية" }];
  D.perm_log = [
    { id: 4, at: iso(-0.1), actor: "u6", actor_cap: "head", target: "u7", dept: "com_m", action: "temp_grant", perm: "comms_edit", reason: "تغطية أسبوع الجرد", expires_at: iso(5), after: null },
    { id: 3, at: iso(-1), actor: "u6", actor_cap: "head", target: "u5", dept: "com_m", action: "deleg_create", perm: null, reason: "إجازة سنوية", expires_at: iso(6), after: null },
    { id: 2, at: iso(-3), actor: "u6", actor_cap: "head", target: null, dept: "com_m", action: "tpl_save", perm: null, reason: null, expires_at: null, after: { name: "منسق الجاليات" } },
    { id: 1, at: iso(-4), actor: null, actor_cap: "owner", target: "u6", dept: "com_m", action: "head_assign", perm: null, reason: "قرار المالك: تعيين رئيس القسم", expires_at: null, after: null }];
  D.tasks = [{ id: "t1", title: "متابعة تصريح درس الجالية", assignee: "u7", status: "جديدة", due: "2026-12-14", dept: "com_m" }, { id: "t2", title: "تحديث بيانات المنسقين", assignee: "u7", status: "قيد التنفيذ", due: "2026-12-18", dept: "com_m" },
    { id: "t3", title: "مهمة جاليات متأخرة", assignee: "u5", status: "جديدة", due: "2026-11-01", dept: "com_m" }];
  const heads = { com_m: "u6" };
  const KEYS = [["comms_coords", "تعديل الجاليات والمنسقين", "يعدّل قائمتي الجاليات والمنسقين", "الجاليات", "ops", true, false], ["comms_edit", "تعديل بيانات الجاليات", "يعدّل بيانات الجاليات في الواجهة", "الجاليات", "ops", true, false],
    ["kh_delete", "حذف خطيب", "يحذف خطيبًا من جدول الخطباء", "الخطباء", "ops", true, false], ["civil_view", "عرض الأرقام المدنية", "يرى الأرقام المدنية في استيراد الخطب", "بيانات شخصية", "sensitive", true, false],
    ["iban_view", "عرض الآيبان", "يرى أرقام الآيبان كاملة ويراجعها", "بيانات مصرفية", "sensitive", true, true], ["iban_edit", "تعديل الآيبان", "يضيف ويعدّل الحسابات المصرفية للخطباء ويعتمد تعديلها", "بيانات مصرفية", "sensitive", true, true],
    ["fin_export", "التصدير المالي", "يصدّر الكشوف المالية (يُسجَّل كل تصدير)", "بيانات مصرفية", "sensitive", true, true],
    ["reward_amount_view", "رؤية مبالغ المكافآت", "يرى مبالغ المكافآت. بملف المالك فقط", "الاعتماد المالي", "owner", false, false], ["reward_approve", "اعتماد كشف المكافآت", "يعتمد كشف المكافآت نهائيًا. بملف المالك فقط", "الاعتماد المالي", "owner", false, false]]
    .map(([key, label, effect, category, tier, head_can, need_hold]) => ({ key, label, effect, category, tier, head_can, need_hold }));
  const E = (m, code) => ({ message: m, code: code || "42501" });
  const cap = () => { const m = me(); return !m || m.role !== "admin" ? null : m.dept === "all" ? "director" : heads[m.dept] === m.id ? "head" : null; };
  const scope = () => cap() === "head" ? me().dept : "com_m";
  const holds = (u, k) => (D.perms[k] || []).includes(u);
  const eff = u => [...Object.keys(D.perms).filter(k => holds(u, k)).map(k => ({ perm: k, src: "perm" })),
    ...D.perm_grants.filter(g => g.user_id === u && !g.ended).map(g => ({ perm: g.perm, src: g.kind, id: g.id, from: g.from, until: g.until, src_user: g.src_user || null }))].sort((a, b) => a.perm.localeCompare(b.perm));
  const check = (t, k, op) => { const c = cap(), m = me(), p = D.profiles.find(x => x.id === t), key = KEYS.find(x => x.key === k);
    if (!c) return "إدارة الصلاحيات لرئيس القسم أو مدير الإدارة العامة فقط"; if (t === m.id) return "لا تغيّر صلاحياتك بنفسك"; if (!p) return "الحساب غير موجود";
    if (p.dept === "all") return "حسابات الإدارة العامة بقرار المالك مباشرة";
    if (c === "head" && p.dept !== m.dept) return "الموظف ليس من قسمك"; if (c === "head" && !["editor", "viewer"].includes(p.role)) return "صلاحيات المديرين يغيّرها مدير الإدارة العامة";
    if (op !== "revoke" && !p.active) return "الحساب موقوف"; if (!key) return "صلاحية غير معروفة: " + k;
    if (key.tier === "owner") return "الصلاحية المالية «" + key.label + "» تُمنح وتُسحب بقرار المالك المباشر فقط";
    if (c === "head" && key.need_hold && op !== "revoke" && !holds(m.id, k)) return "لا تمنح «" + key.label + "» لأنك لا تحملها"; return null; };
  const log = (target, action, perm, reason, until, after) => D.perm_log.unshift({ id: D.perm_log.length + 10, at: new Date().toISOString(), actor: uid(), actor_cap: cap(), target, dept: scope(), action, perm, reason, expires_at: until || null, after: after || null });
  const lbl = k => KEYS.find(x => x.key === k);
  const F = {
    perm_admin_cap: () => cap(),
    dept_staff_perms: () => { const c = cap(); if (!c) return E("إدارة الصلاحيات لرئيس القسم أو مدير الإدارة العامة فقط"); const d = scope(), m = me();
      return { dept: d, dept_name: D.depts.find(x => x.code === d)?.name || d, cap: c, me: m.id, at: new Date().toISOString(),
        head: heads[d] ? { user_id: heads[d], name: D.profiles.find(p => p.id === heads[d]).name, assigned_at: iso(-4), via: "owner" } : null,
        keys: KEYS.map(k => ({ key: k.key, label: k.label, effect: k.effect, category: k.category, tier: k.tier, can: k.tier !== "owner" && (c === "director" || (k.head_can && (!k.need_hold || holds(m.id, k.key)))),
          why: k.tier === "owner" ? "بقرار المالك المباشر فقط" : c === "head" && k.need_hold && !holds(m.id, k.key) ? "لا تحملها أنت" : null })),
        staff: D.profiles.filter(p => p.dept === d).map(p => ({ id: p.id, name: p.name, username: p.username, title: p.title, role: p.role, active: p.active, manageable: p.id !== m.id && (c === "director" || ["editor", "viewer"].includes(p.role)),
          perms: eff(p.id), tasks_open: D.tasks.filter(t => t.assignee === p.id).length, tasks_late: D.tasks.filter(t => t.assignee === p.id && t.due < "2026-12-10").length }))
          .sort((a, b) => (b.role === "admin") - (a.role === "admin") || b.active - a.active || a.name.localeCompare(b.name, "ar")),
        templates: D.perm_templates.filter(t => t.dept === d && !t.archived), delegations: D.perm_delegations.filter(x => x.dept === d),
        expiring: D.perm_grants.filter(g => !g.ended && g.until < iso(7)).length }; },
    dept_perm_preview: a => { const c = cap(), p = D.profiles.find(x => x.id === a.p_uid); if (!c) return E("إدارة الصلاحيات لرئيس القسم أو مدير الإدارة العامة فقط");
      if (!p || p.dept === "all" || (c === "head" && p.dept !== me().dept)) return E("الموظف ليس من قسمك");
      const e = eff(p.id), cur = [...new Set(e.map(x => x.perm))]; let nxt = [...cur]; const gains = [], loses = [], refused = [], notes = [];
      for (const ch of a.p_changes) { const k = lbl(ch.perm), why = check(p.id, ch.perm, ch.op === "revoke" ? "revoke" : "grant");
        if (why) { refused.push({ perm: ch.perm, label: k?.label || ch.perm, why }); continue; }
        if (ch.op === "revoke") { if (!e.some(x => x.perm === ch.perm && x.src === "perm")) notes.push("«" + k.label + "» ليست ممنوحة منحًا دائمًا؛ لا تغيير");
          else if (e.some(x => x.perm === ch.perm && x.src !== "perm")) notes.push("«" + k.label + "» تبقى سارية بمنحة مؤقتة أو تفويض حتى موعد انتهائه");
          else { nxt = nxt.filter(x => x !== ch.perm); loses.push({ perm: ch.perm, label: k.label, effect: k.effect, tier: k.tier }); } }
        else { if (!nxt.includes(ch.perm)) nxt.push(ch.perm); gains.push({ perm: ch.perm, label: k.label, effect: k.effect, tier: k.tier, until: ch.op === "temp" ? ch.until : null, already: cur.includes(ch.perm) }); } }
      if (p.role === "viewer" && gains.length) notes.push("الحساب «مشاهد»: الصلاحية تُمنح لكن ما يشترط دور المحرر يبقى مغلقًا");
      const L = ks => KEYS.filter(k => ks.includes(k.key)).map(k => ({ perm: k.key, label: k.label, effect: k.effect }));
      return { target: { id: p.id, name: p.name, role: p.role, dept: p.dept, active: p.active }, before: L(cur), after: L(nxt), gains, loses, refused, notes, can_save: !refused.length && gains.length + loses.length > 0 }; },
    dept_perm_set: a => { const why = check(a.p_uid, a.p_perm, a.p_on ? "grant" : "revoke"); if (why) return E(why); if ((a.p_reason || "").trim().length < 5) return E("اكتب السبب (من 5 إلى 500 حرف)", "22023");
      const L = D.perms[a.p_perm] || (D.perms[a.p_perm] = []), i = L.indexOf(a.p_uid); if (a.p_on && i < 0) L.push(a.p_uid); if (!a.p_on && i >= 0) L.splice(i, 1);
      log(a.p_uid, a.p_on ? "grant" : "revoke", a.p_perm, a.p_reason); return { changed: true, perms: eff(a.p_uid) }; },
    dept_perm_temp: a => { const why = check(a.p_uid, a.p_perm, "grant"); if (why) return E(why); if ((a.p_reason || "").trim().length < 5) return E("اكتب السبب (من 5 إلى 500 حرف)", "22023");
      const id = D.perm_grants.length + 1; D.perm_grants.push({ id, user_id: a.p_uid, perm: a.p_perm, kind: "temp", from: new Date().toISOString(), until: a.p_expires }); log(a.p_uid, "temp_grant", a.p_perm, a.p_reason, a.p_expires); return { id, perms: eff(a.p_uid) }; },
    dept_perm_temp_revoke: a => { const g = D.perm_grants.find(x => x.id === a.p_id); if (!cap() || !g) return E("المنحة غير موجودة في قسمك"); g.ended = true; log(g.user_id, "temp_revoke", g.perm, a.p_reason); return { changed: true }; },
    perm_template_save: a => { if (!cap()) return E("إدارة الصلاحيات لرئيس القسم أو مدير الإدارة العامة فقط"); const bad = a.p_perms.find(k => !lbl(k) || lbl(k).tier === "owner"); if (bad) return E("الصلاحية لا تدخل في المجموعات");
      let t = D.perm_templates.find(x => x.id === a.p_id); if (t) Object.assign(t, { name: a.p_name, perms: a.p_perms, note: a.p_note }); else D.perm_templates.push(t = { id: D.perm_templates.length + 1, dept: scope(), name: a.p_name, perms: a.p_perms, note: a.p_note });
      log(null, "tpl_save", null, null, null, { name: a.p_name }); return t.id; },
    perm_template_archive: a => { const t = D.perm_templates.find(x => x.id === a.p_id); if (!cap() || !t) return E("المجموعة غير موجودة"); t.archived = true; log(null, "tpl_archive", null, a.p_reason, null, { name: t.name }); return true; },
    perm_template_apply: a => { const t = D.perm_templates.find(x => x.id === a.p_tpl); if (!cap() || !t) return E("المجموعة غير موجودة"); for (const k of t.perms) { const why = check(a.p_uid, k, "grant"); if (why) return E(why); }
      for (const k of t.perms) { if (a.p_expires) D.perm_grants.push({ id: D.perm_grants.length + 1, user_id: a.p_uid, perm: k, kind: "temp", from: new Date().toISOString(), until: a.p_expires }); else if (!holds(a.p_uid, k)) (D.perms[k] ||= []).push(a.p_uid); }
      log(a.p_uid, "tpl_apply", null, a.p_reason, a.p_expires, { name: t.name }); return { applied: t.perms.length }; },
    perm_delegation_create: a => { if (!cap()) return E("تفويض الإجازة لرئيس القسم أو مدير الإدارة العامة فقط"); if (a.p_to === uid()) return E("لا تفوّض لنفسك");
      for (const k of a.p_perms) { const why = check(a.p_to, k, "grant"); if (why) return E(why); }
      const id = D.perm_delegations.length + 1; D.perm_delegations.unshift({ id, dept: scope(), from: a.p_from, to: a.p_to, perms: a.p_perms, tasks: a.p_task_ids.length, starts_at: a.p_starts || new Date().toISOString(), ends_at: a.p_ends, state: a.p_starts ? "scheduled" : "active", reason: a.p_reason });
      log(a.p_to, "deleg_create", null, a.p_reason, a.p_ends); return id; },
    perm_delegation_cancel: a => { const x = D.perm_delegations.find(d => d.id === a.p_id); if (!cap() || !x) return E("التفويض غير موجود في قسمك"); x.state = "cancelled"; log(x.to, "deleg_cancel", null, a.p_reason); return true; },
    dept_head_dashboard: () => { const c = cap(); if (!c) return E("لوحة رئيس القسم لرئيس القسم أو مدير الإدارة العامة فقط"); const d = scope(), ex = D.exec || {};
      return { dept: d, dept_name: D.depts.find(x => x.code === d)?.name || d, cap: c, at: new Date().toISOString(), today: "2026-12-10", exec: ex,
        tx: { total: 41, open: 17, late: 4, unowned: 2, by_status: [{ status: "قيد المعالجة", n: 12, open: 12 }, { status: "بانتظار التصريح", n: 5, open: 5 }, { status: "سارية", n: 16, open: 0 }, { status: "مغلقة", n: 8, open: 0 }] },
        obligations: { total: 14, late: 3, week: 5, by_kind: [{ kind: "permit_expiry", n: 6, late: 1 }, { kind: "approval_no_permit", n: 5, late: 2 }, { kind: "kind_added_later", n: 3, late: 0 }] },
        reward: [{ month: "2026-11", khatibs: 62, issues: 0, ready: true, locked: false, month_ended: true, approve_from: "2026-12-01", can_approve_now: true }, { month: "2026-12", khatibs: 58, issues: 3, ready: false, locked: false, month_ended: false, approve_from: "2027-01-01", can_approve_now: false }],
        reward_returns: D.rsr || [], waiting: { requests: 3, portal: 2, tasks_mgr: 1, reward_sheets: 1, reward_returns: (D.rsr || []).length },
        workload: D.profiles.filter(p => p.dept === d && p.active && p.role !== "viewer").map((p, i) => ({ uid: p.id, name: p.name, role: p.role, tasks: [2, 5, 3][i % 3], tasks_late: [0, 2, 0][i % 3], tx: [4, 7, 6][i % 3], tx_late: [1, 0, 3][i % 3], obl: [3, 6, 5][i % 3], obl_late: [0, 1, 2][i % 3] })),
        workload_note: "عدد المهام والمعاملات والالتزامات المسندة فقط",
        recent: [{ at: iso(-0.05), by: "u5", tbl: "acts", action: "INSERT", summary: "درس ديني أسبوعي، مسجد النور" }, { at: iso(-0.2), by: "u7", tbl: "permits", action: "UPDATE", summary: "تصريح محاضرة الجالية" }, { at: iso(-1), by: "u6", tbl: "tasks", action: "INSERT", summary: "متابعة تصريح درس الجالية" }],
        perms: { temp_live: D.perm_grants.filter(g => !g.ended).length, expiring: 1, delegations: D.perm_delegations.filter(x => ["active", "scheduled"].includes(x.state)).length } }; },
    reward_sheet_return: a => { if (!cap()) return E("إعادة الكشف أو رفضه للمخوّل بالاعتماد فقط"); (D.rsr ||= []).unshift({ id: D.rsr.length + 1, month: a.p_month, action: a.p_action, reason: a.p_reason, by: uid(), at: new Date().toISOString() }); return { id: 1 }; },
  };
  D.rpcFns = Object.assign(D.rpcFns || {}, missing ? Object.fromEntries(Object.keys(F).map(k => [k, () => ({ message: "Could not find the function public." + k + " in the schema cache", code: "PGRST202" })])) : F);
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), fail = [], seed = fs.readFileSync(path.join(__dirname, "seed.js"), "utf8"), fake = fs.readFileSync(path.join(__dirname, "fake.js"), "utf8");
  const open = async (w, h, uid, mobile, missing) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, locale: "ar-KW", serviceWorkers: "block" });
    const boot = `localStorage.setItem("uid", ${JSON.stringify(uid)});\n${seed}\n(${b10.toString()})(${!!missing});\n${fake}`;
    await ctx.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href), rt => /supabase-js|supabase\.js/.test(rt.request().url())
      ? rt.fulfill({ status: 200, contentType: "text/javascript", body: boot }) : rt.fulfill({ status: 200, contentType: "text/plain", body: "" }));
    const p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message)); if (process.env.DBG) p.on("console", m => console.log("con", m.text().slice(0, 200)));
    await p.goto(`${base}/index.html`, { waitUntil: "commit" });
    await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 30000 }).catch(() => errs.push("لم تكتمل البيانات")); await p.waitForTimeout(1500);
    await p.evaluate(() => { document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew").forEach(x => x.remove()); const e = [...document.querySelectorAll("button")].find(x => x.textContent.trim() === "إنهاء"); if (e) e.click(); }); await p.waitForTimeout(400);
    return { ctx, p, errs };
  };
  const shot = (p, name, full) => p.screenshot({ path: path.join(OUT, name + ".png"), fullPage: full !== false });
  const overflow = async (p, tag) => { const ow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ow > 1) fail.push(`${tag}: تمرير أفقي ${ow}px`); };
  const gov = async (p, v) => { await p.evaluate(x => go(x), v); await p.waitForTimeout(900); };

  /* 1) رئيس القسم: الكمبيوتر والجوال */
  for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
    const { ctx, p, errs } = await open(w, h, "u6", mob), T = `رئيس القسم ${w}`;
    if (await p.locator('#nav [data-nav="deptperm"]').count() !== 1 || await p.locator('#nav [data-nav="depthead"]').count() !== 1) fail.push(`${T}: لا مدخل في القائمة`);
    await gov(p, "deptperm");
    const n = await p.locator(".dh-st").count(); if (n !== 5) fail.push(`${T}: عدد موظفي القسم ${n} بدل 5`);
    if (await p.locator(".dh-st", { hasText: "موظف معونات" }).count()) fail.push(`${T}: ظهر موظف قسم آخر`);
    await shot(p, `perm-${w}-list`);
    await p.locator(".dh-st", { hasText: "موظف جاليات" }).click(); await p.waitForTimeout(500);
    const sw = await p.locator(".ui-switch").count(); if (sw !== 9) fail.push(`${T}: عدد المفاتيح ${sw} بدل 9`);
    for (const k of ["reward_approve", "reward_amount_view"]) if (!(await p.locator(`.ui-switch[data-k="${k}"]`).isDisabled())) fail.push(`${T}: المفتاح المالي ${k} غير مقفل`);
    if (await p.locator(`.ui-switch[data-k="kh_delete"]`).getAttribute("aria-checked") !== "true") fail.push(`${T}: kh_delete ليست مفعّلة للموظف`);
    await shot(p, `perm-${w}-detail`);
    await p.locator('.ui-switch[data-k="comms_edit"]').click(); await p.locator('.ui-switch[data-k="kh_delete"]').click(); await p.waitForTimeout(300);
    if (!/تغييران لم يُحفظ/.test(await p.locator(".dh-bar").innerText())) fail.push(`${T}: شريط التغييرات: ` + await p.locator(".dh-bar").innerText().catch(() => "لا شريط"));
    const before = await p.evaluate(() => window.__DB.calls.filter(c => c[1] === "dept_perm_set").length);
    await p.locator('[data-dh="save"]').click(); await p.waitForSelector("dialog.ucf[open]"); await p.waitForTimeout(300);
    const dlg = await p.locator("dialog.ucf[open]").innerText();
    if (!/سيستطيع بعد الحفظ/.test(dlg) || !/لن يستطيع بعد الحفظ/.test(dlg) || !/تعديل بيانات الجاليات/.test(dlg) || !/حذف خطيب/.test(dlg)) fail.push(`${T}: المعاينة ناقصة`);
    if (await p.evaluate(() => window.__DB.calls.filter(c => c[1] === "dept_perm_set").length) !== before) fail.push(`${T}: حُفظ قبل التأكيد`);
    await shot(p, `perm-${w}-preview`, false);
    await p.locator('dialog.ucf[open] button[value="ok"]').click(); await p.waitForTimeout(200);
    if (!(await p.locator("dialog.ucf[open]").count())) fail.push(`${T}: حُفظ بلا سبب`);
    await p.locator("dialog.ucf[open] .dh-reason").fill("تكليف بتحديث بيانات الجاليات"); await p.locator('dialog.ucf[open] button[value="ok"]').click(); await p.waitForTimeout(900);
    const saved = await p.evaluate(() => [window.__DB.perms.comms_edit.includes("u5"), window.__DB.perms.kh_delete.includes("u5"), window.__DB.calls.filter(c => c[1] === "dept_perm_set").map(c => c[2].p_reason)]);
    if (!saved[0] || saved[1] || saved[2].length !== 2 || saved[2][0] !== "تكليف بتحديث بيانات الجاليات") fail.push(`${T}: الحفظ: ${JSON.stringify(saved)}`);
    /* منح مؤقت */
    await p.locator('[data-dh="temp"][data-k="civil_view"]').click(); await p.waitForSelector("dialog.ucf[open]"); await shot(p, `perm-${w}-temp`, false);
    await p.locator('dialog.ucf[open] button[value="ok"]').click(); await p.waitForTimeout(500);
    if (!/حتى \d{2}\/\d{2}\/\d{4}/.test(await p.locator("dialog.ucf[open]").innerText())) fail.push(`${T}: معاينة المؤقت بلا تاريخ انتهاء`);
    await p.locator("dialog.ucf[open] .dh-reason").fill("مراجعة استيراد الخطب هذا الأسبوع"); await p.locator('dialog.ucf[open] button[value="ok"]').click(); await p.waitForTimeout(900);
    if (!(await p.evaluate(() => window.__DB.perm_grants.some(g => g.user_id === "u5" && g.perm === "civil_view")))) fail.push(`${T}: المنح المؤقت لم يُحفظ`);
    if (!/مؤقتة حتى/.test(await p.locator("#dh-dp").innerText())) fail.push(`${T}: المنحة المؤقتة لا تظهر على المفتاح`);
    await shot(p, `perm-${w}-after`);
    /* بحث وتصفية ومقارنة */
    await p.locator("#dh-q").fill("عبدالله"); await p.waitForTimeout(200); if (await p.locator(".dh-st").count() !== 1) fail.push(`${T}: البحث`);
    await p.locator("#dh-q").fill(""); await p.locator("#dh-f").selectOption("off"); await p.waitForTimeout(300); if (await p.locator(".dh-st").count() !== 1) fail.push(`${T}: تصفية الموقوف`);
    await p.locator("#dh-f").selectOption("all"); await p.waitForTimeout(300);
    await p.locator('[data-dh="cmp"]').click(); await p.waitForTimeout(200); await p.locator(".dh-st", { hasText: "عبدالله المحرر" }).click(); await p.waitForTimeout(300);
    if (!(await p.locator(".dh-cmp").count()) || !(await p.locator(".dh-cmp tr.diff").count())) fail.push(`${T}: المقارنة`);
    await shot(p, `perm-${w}-compare`); await p.locator('[data-dh="cmp"]').click();
    /* المجموعات، التفويض، السجل */
    await p.locator('[data-dh="tab"][data-k="tpl"]').click(); await p.waitForTimeout(300); if (!/منسق الجاليات/.test(await p.locator(".dh-body").innerText())) fail.push(`${T}: المجموعات`);
    await p.locator('[data-dh="tplnew"]').click(); await p.waitForTimeout(300);
    if (await p.locator('#dh-tf input[value="reward_approve"]').count()) fail.push(`${T}: المفتاح المالي في نموذج المجموعة`);
    await shot(p, `perm-${w}-tpl-form`, false); await p.locator("#drawer [data-close]").first().click(); await shot(p, `perm-${w}-tpl`);
    await p.locator('[data-dh="tab"][data-k="deleg"]').click(); await p.waitForTimeout(300); await shot(p, `perm-${w}-deleg`);
    await p.locator('[data-dh="dlnew"]').click(); await p.waitForSelector("#dh-df"); await p.locator("#dh-dfrom").selectOption("u7"); await p.waitForTimeout(600);
    if (await p.locator("#dh-df input[data-task]").count() !== 2) fail.push(`${T}: مهام المفوِّض`);
    await shot(p, `perm-${w}-deleg-form`, false); await p.locator("#drawer [data-close]").first().click();
    await p.locator('[data-dh="tab"][data-k="log"]').click(); await p.waitForTimeout(700);
    const lg = await p.locator(".dh-body").innerText(); if (!/تعيين رئيس القسم/.test(lg) || !/منح دائم/.test(lg) || !/تكليف بتحديث بيانات الجاليات/.test(lg)) fail.push(`${T}: السجل`);
    await shot(p, `perm-${w}-log`); await overflow(p, T + " (الصلاحيات)");
    /* لوحة رئيس القسم */
    await gov(p, "depthead"); await p.waitForTimeout(600);
    const dt = await p.locator("#view").innerText();
    for (const s of ["ينتظر قرارك", "المعاملات", "الالتزامات والاستحقاقات", "كشوف المكافآت", "توزيع الأعباء", "آخر العمليات", "عدد المهام والمعاملات والالتزامات المسندة فقط"]) if (!dt.includes(s)) fail.push(`${T}: اللوحة بلا «${s}»`);
    if (/نقر|جلس/.test(dt)) fail.push(`${T}: اللوحة تعرض نشاطًا تقنيًا`);
    if (/[A-Za-z]{4,}/.test(dt.replace(/Copilot/g, ""))) fail.push(`${T}: نص إنجليزي ظاهر في اللوحة: ` + dt.match(/[A-Za-z]{4,}/)[0]);
    await shot(p, `head-${w}`); await shot(p, `head-${w}-view`, false); await overflow(p, T + " (اللوحة)");
    await p.locator('[data-dh="rwret"][data-k="return"]').first().click(); await p.waitForSelector("dialog.ucf[open]"); await shot(p, `head-${w}-return`, false);
    await p.locator("dialog.ucf[open] .dh-reason").fill("ثلاثة خطباء بلا آيبان مكتمل"); await p.locator('dialog.ucf[open] button[value="ok"]').click(); await p.waitForTimeout(900);
    if (!/أُعيد كشف/.test(await p.locator("#view").innerText())) fail.push(`${T}: الإعادة لا تظهر`);
    if (w === 1440) { await p.locator('[data-dhgo="txc"]').first().click(); await p.waitForTimeout(400); if (await p.evaluate(() => S.view) !== "txc") fail.push(`${T}: مؤشر المعاملات لا ينقل لمركزها`); }
    if (errs.length) fail.push(`${T}: أخطاء JS: ` + [...new Set(errs)].join(" | "));
    await ctx.close();
  }
  /* 2) مدير الإدارة العامة: يعمل على قسم العرض، والمالي مقفل عليه أيضًا */
  { const { ctx, p, errs } = await open(1440, 900, "u1", false), T = "المدير العام";
    if (!(await p.locator('#nav [data-nav="deptperm"]').count())) fail.push(`${T}: لا مدخل`);
    await gov(p, "deptperm"); if (!/مدير الإدارة العامة · قسم العرض/.test(await p.locator(".dh-sum").innerText())) fail.push(`${T}: الصفة`);
    await p.locator(".dh-st", { hasText: "فايز رزقان الرشيدي" }).click(); await p.waitForTimeout(400);
    if (await p.locator('.ui-switch[data-k="comms_edit"]').isDisabled()) fail.push(`${T}: لا يدير حساب مدير القسم`);
    if (!(await p.locator('.ui-switch[data-k="reward_approve"]').isDisabled())) fail.push(`${T}: المفتاح المالي غير مقفل`);
    await shot(p, "perm-1440-director"); if (errs.length) fail.push(`${T}: أخطاء JS: ` + errs.join(" | ")); await ctx.close(); }
  /* 3) محرر، 4) مدير قسم آخر غير رئيس، 5) قبل تطبيق B10: لا مدخل ولا خطأ */
  for (const [uid, T, missing, want] of [["u5", "المحرر", false, "لرئيس القسم أو مدير الإدارة العامة فقط"], ["u2", "مدير قسم آخر", false, "لرئيس القسم أو مدير الإدارة العامة فقط"], ["u6", "قبل B10", true, "تنتظر تفعيلها في قاعدة البيانات"]]) {
    const { ctx, p, errs } = await open(1440, 900, uid, false, missing);
    if (await p.locator('#nav [data-nav="deptperm"],#nav [data-nav="depthead"]').count()) fail.push(`${T}: يرى المدخل`);
    for (const v of ["deptperm", "depthead"]) { await gov(p, v); const t = await p.locator("#view").innerText(); if (!t.includes(want)) fail.push(`${T}: ${v} لم تُحجب: ${t.slice(0, 80)}`); if (await p.locator(".ui-switch,.ex-t").count()) fail.push(`${T}: ${v} تعرض محتوى`); }
    if (uid === "u5" && await p.evaluate(() => window.__DB.calls.some(c => c[1] === "perm_admin_cap"))) fail.push(`${T}: سُئل الخادم عن صفة غير المدير`);
    if (missing) await shot(p, "perm-1440-before-b10", false);
    const pal = await p.evaluate(() => palAll().some(x => x.t === "لوحة رئيس القسم" || x.t === "الموظفون والصلاحيات")); if (pal) fail.push(`${T}: لوحة الأوامر تعرض المدخل`);
    if (errs.length) fail.push(`${T}: أخطاء JS: ` + errs.join(" | ")); await ctx.close(); }
  await b.close(); srv.close();
  if (fail.length) { console.error("فشل:\n- " + fail.join("\n- ")); process.exit(1); }
  console.log("نجح: منظومة صلاحيات رئيس القسم بالأدوار الخمسة، والصور في " + OUT);
})();
