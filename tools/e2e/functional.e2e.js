// v252: مراجعة وظيفية فعلية لكل شاشات النظام (51 شاشة من TITLES ما عدا «comm» الفرعية تُختبر عبر الجاليات) والبوابة،
// في متصفح حقيقي ببيانات اصطناعية (seed.js + fake.js) ولأربعة أدوار: مدير بصلاحيات مالية (u1)، محرر (u5)، مطّلع (u6)، ومدير بلا صلاحيات مالية (u7).
// لكل شاشة: يُنقر كل عنصر تفاعلي ظاهر (أزرار، تبويبات، فلاتر، روابط داخلية، قوائم اختيار) ثم في الدرج/النافذة المفتوحة أزرار الحفظ والإلغاء بقيم فارغة،
// مع تقليد XLSX والطباعة والتنزيل وwindow.open، ويُسجَّل: أخطاء JS، زر بلا أي أثر، إجراء كتابة ظاهر لمطّلع، تصدير مالي لمن لا يملكه،
// نصوص إنجليزية ظاهرة، تمرير أفقي (1440 و390)، وتطابق الأعداد بين الشاشات لنفس المفهوم. ثم الحالات الاستثنائية: قائمة فارغة، خطأ خادم، جلب ناقص.
// وأخيرًا ترحيل التخزين المحلي (add248/add252): حذف المفاتيح القديمة الحساسة وفحص CacheStorage وIndexedDB.
// التشغيل: node tools/e2e/functional.e2e.js [مجلد الصور والتقرير، الافتراضي /tmp/func-shots]   (ONLY=acts,tasks لتقليص الشاشات، ROLES=u1,u6)
const path = require("node:path"), http = require("node:http"), fs = require("node:fs");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), OUT = process.argv[2] || "/tmp/func-shots";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/json" };
fs.mkdirSync(OUT, { recursive: true });
const ONLY = (process.env.ONLY || "").split(",").filter(Boolean), ROLES = (process.env.ROLES || "u1,u5,u6,u7").split(",").filter(r => /^u\d+$/.test(r));   /* ROLES=- للأقسام الإضافية فقط */
const SL = (process.env.SLICE || "0/1").split("/").map(Number);   /* SLICE=2/4: ربع الشاشات، وMODE=empty حالة استثنائية واحدة: لعمليات مستقلة متوازية */
const CAP = +process.env.CAP || 30, CAP2 = +process.env.CAP2 || 12;   /* المدير u1 بعمق، والأدوار الأخرى بعمق أقل (الصلاحيات تُفحص بالمسح المباشر) */   /* أقصى عدد عناصر تُنقر في الشاشة الواحدة لكل دور */

/* بيانات اصطناعية إضافية (أسماء وأرقام وهمية؛ التواريخ نسبية لليوم) */
function extra(){
  const D = window.__DB, iso = d => d.toISOString().slice(0, 10), day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); }, ts = n => day(n) + "T09:00:00Z";
  const P = (id, username, name, role, dept) => ({ id, username, name, role, dept, active: true, title: "", can_permit: false, created_at: "2026-01-01T00:00:00Z" });
  D.profiles.push(P("u6", "view_com", "مطّلع الجاليات", "viewer", "com_m"), P("u7", "mgr_com", "مدير بلا صلاحيات مالية", "admin", "com_m"));
  const ref = (id, list) => { const r = D.refs.find(x => x.id === id); if (r) r.data.list = list; };
  ref("mosques", [{ id: "m1", name: "عبدالله المبارك", area: "الصالحية", gov: "العاصمة" }, { id: "m2", name: "الدولة الكبير", area: "القبلة", gov: "العاصمة" }, { id: "m3", name: "النور", area: "حولي", gov: "حولي" }]);
  ref("comms", [{ name: "الهندية" }, { name: "الفلبينية" }, { name: "البنغالية" }]);
  ref("docs", [{ no: "2611-50", date: day(-40), subj: "موافقة دروس", comm: "الهندية", start: day(-38), end: day(140) }, { no: "2611-77", date: day(-9), subj: "موافقة درس", comm: "الفلبينية", start: day(-5), end: day(170) }]);
  ref("coords", [{ id: "c1", name: "منسق تجريبي", comm: "الهندية", status: "حالي" }, { id: "c2", name: "منسق ثان", comm: "الفلبينية", status: "حالي" }]);
  const A = (id, n, o) => ({ id, dept: "com_m", data: { n, type: "درس ديني", comm: "الهندية", mosque: "m1", lect: "الشيخ أحمد", time: "بعد صلاة العشاء", days: [1, 3], status: "مجدول", start: "", end: "", ...o } });
  D.acts.push(A("a1", 1, { doc: "2611-50" }), A("a2", 2, { doc: "2611-77", comm: "الفلبينية", mosque: "m2" }), A("a3", 3, { type: "محاضرة دينية", comm: "البنغالية", mosque: "m3", start: day(-60), end: day(-2), lect: "الشيخ محمد" }));
  D.khatibs.push({ id: "k1", data: { mosque: "m1", name: "خطيب تجريبي", lang: "الأردية", comm: "الهندية" } });
  D.permits = [{ id: "p1", no: "P-2611-001", act_id: "a1", until: day(6), revoked: false, issued_at: ts(-35), issued_by: "u1", code: "12345678", data: { mosque: "عبدالله المبارك", sheikh: "الشيخ أحمد", comm: "الهندية" } }];
  (D.requests = D.requests || []).push({ id: "r1", no: 41, status: "جديد", created_at: ts(-6), updated_at: ts(-6), data: { org: "مركز الجالية الهندية", comm: "الهندية", coord: "منسق تجريبي", subj: "طلب درس أسبوعي", date: day(-6), acts: [] } });
  /* المعرّفات في الخادم uuid مع رقم تسلسلي no (seed.js يستعمل أرقامًا): نوحّدها هنا كالإنتاج */
  const U = (t, i) => `00000000-0000-4000-8000-${t}${String(i).padStart(11, "0")}`;
  D.tasks.forEach(t => { t.no = t.no || t.id; t.id = U(1, t.id); t.assigner = t.assigner || "u1"; });
  D.watheqa_outbox.forEach(t => { t.no = t.no || t.id; t.id = U(2, t.id); });
  D.tasks.push({ id: U(1, 7), no: 7, title: "متابعة إصدار تصاريح الجالية الهندية", assignee: "u1", assigner: "u1", due: day(-4), status: "جديدة", waiting: null, created_at: ts(-10) });
  D.halls = [{ id: "h1", name: "قاعة القسم", cap: 40 }];
  D.bookings = [{ id: U(3, 41), hall: "h1", day: day(1), t_from: "18:00", t_to: "20:00", status: "مبدئي", created_by: "u1", created_at: ts(-3), data: { title: "لقاء الجالية الفلبينية" } }];
  D.questions = [{ id: U(4, 1), no: 1, from_id: "u5", to_id: "u1", body: "سؤال تجريبي عن موافقة الجالية", answer: null, link: null, seen_at: null, answered_at: null, created_at: ts(-2), dept: "com_m" }];
  const R = (kind, title, reason, view, ref, o) => ({ kind, title, reason, evidence: reason, prio: "عالٍ", impact: "", owner: null, action: "", view, ref, at: ts(-3), due: null, needs_mgr: false, st: "open", score: 5, age_days: 3, skey: kind + ":" + ref, ...o });
  const radar = [R("permit_expiring", "تصريح ينتهي قريبًا لنشاط جارٍ", "ينتهي التصريح خلال 6 يوم", "acts", "a1"), R("coord_request", "طلب منسق بلا بت", "مضى 6 يوم بلا قرار", "inbox", "r1"), R("task_overdue", "مهمة متأخرة", "تجاوزت موعدها", "tasks", U(1, 7), { owner: "u1" })];
  const oblig = [{ kind: "request_reply", title: "طلب منسق بلا رد", reason: "الحالة: جديد", ref: "ط-41", ref_date: day(-6), due: day(-3), owner: null, owner_label: "موظف القسم", action: "", view: "inbox" }];
  D.rpcFns = Object.assign(D.rpcFns || {}, {
    my_perms: () => (window.__PERMS || []), radar_sync: () => radar, radar_items: () => radar, radar_stats: () => [{ resolved_7: 1, resolved_30: 3, avg_open_days: 4 }],
    obligations_list: () => oblig, booking_board: () => [], finance_gaps: () => [], health_summary: () => ({ events: [], jobs: [], leases: [] }),
    act_exec: () => ({}), tx_list_cls: a => (D.tx || []).map(r => ({ ...r, cls: r.late > 0 ? "late" : r.open ? "open" : "done", closed: null, nconf: (r.links || []).length, nsug: 0 })) });
  /* تقليد XLSX والطباعة والتنزيل وwindow.open وclipboard: كل استدعاء يُعدّ أثرًا للزر */
  const FX = window.__FX = { xlsx: 0, print: 0, dl: 0, open: 0, clip: 0, log: [] };
  const wb = () => ({ SheetNames: [], Sheets: {} });
  window.XLSX = { __styled: true, utils: { book_new: wb, json_to_sheet: r => ({ r }), aoa_to_sheet: r => ({ r }), sheet_add_json: () => {}, encode_cell: () => "A1", sheet_to_csv: () => "", book_append_sheet: (b, s, n) => { b.SheetNames.push(n); b.Sheets[n] = s; } },
    write: () => { FX.xlsx++; return new Uint8Array(4); }, writeFile: (b, n) => { FX.xlsx++; FX.log.push("xlsx:" + n); }, read: () => wb() };
  window.print = () => { FX.print++; };
  window.open = () => { FX.open++; return { document: { write() {}, close() {}, open() {} }, focus() {}, print() { FX.print++; }, close() {}, addEventListener() {}, location: {} }; };
  const _click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function(){ if (this.download || /^blob:|^data:/.test(this.href)) { FX.dl++; FX.log.push("dl:" + this.download); return; } return _click.call(this); };
  try { Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { FX.clip++; }, readText: async () => "", write: async () => { FX.clip++; } } }); } catch (_) {}
  window.confirm = () => { FX.confirm = (FX.confirm || 0) + 1; return false; };   /* الإلغاء: لا حذف فعلي أثناء المسح */
  window.prompt = () => { FX.prompt = (FX.prompt || 0) + 1; return null; };
  window.alert = () => { FX.alert = (FX.alert || 0) + 1; };
}

/* المستكشف داخل الصفحة: ينقر كل عنصر ظاهر ويقيس أثره */
async function explore(view, cap){
  const W = ms => new Promise(r => setTimeout(r, ms)), V = () => document.getElementById("view"), DR = () => document.getElementById("drawer"), FX = window.__FX;
  const h = s => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; };
  const box = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  /* النوافذ والجولات والقوائم المنبثقة: عناصر body المباشرة الظاهرة (ومنها dialog في الطبقة العليا) */
  const mods = () => [...document.body.children].filter(e => e.id !== "drawer" && e.id !== "toast" && e.tagName !== "SCRIPT" && box(e)).map(e => e.tagName + "#" + e.id + "." + e.className + (e.open ? "!" : "")).join(",") + "|" + document.querySelectorAll("dialog[open]").length;
  const st = () => { const t = document.getElementById("toast"); return [h(V().innerHTML), DR().hidden ? 0 : h(DR().innerHTML), mods(), t && !t.hidden ? t.textContent : "", window.__DB.calls.length, h(document.getElementById("nav")?.innerHTML || ""), S.view, FX.xlsx, FX.print, FX.dl, FX.open, FX.clip, FX.confirm || 0, FX.prompt || 0, FX.alert || 0, location.hash, document.activeElement?.id || ""].join("|"); };
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== "hidden" && !e.disabled && !e.closest("[hidden]"); };
  const label = e => (e.getAttribute("aria-label") || e.title || e.textContent || e.value || e.name || e.id || "").replace(/\s+/g, " ").trim().slice(0, 50);
  const sig = e => { const a = [...e.attributes].filter(x => x.name.startsWith("data-")).map(x => x.name + "=" + x.value).join(" "); return e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (a ? "[" + a + "]" : "") + " «" + label(e) + "»"; };
  const SEL = "button, a[href^='#'], a[data-go], [role=tab], [role=button], select, input[type=checkbox], input[type=radio], summary, [data-go], [data-nav], [data-open], [data-prio-open]";
  const reset = async () => { try { closeDrawer(); } catch (_) {} try { if (typeof tourEnd === "function") tourEnd(); } catch (_) {} document.querySelectorAll(".modal,.ov,.ovl,.pop,.sheet,#tr-card,#tr-ov,#tg").forEach(x => { if (x.id !== "drawer") x.remove(); }); document.querySelectorAll("dialog[open]").forEach(d => d.close());
    S.f = JSON.parse(JSON.stringify(F0)); if (S.view !== view || h(V().innerHTML) !== H0) { go(view); await W(160); } };
  const F0 = JSON.parse(JSON.stringify(S.f || {}));
  go(view); await W(500); const H0 = h(V().innerHTML);
  const seen = new Set(), res = { n: 0, dead: [], errs: [], drawers: 0, saves: [], items: [] };
  const list = () => [...V().querySelectorAll(SEL)].filter(vis).filter(e => !e.closest("#drawer"));
  for (let i = 0; i < 400 && res.n < cap; i++) {
    const L = list().filter(e => !seen.has(sig(e))); if (!L.length) break; const e = L[0], s = sig(e); seen.add(s);
    if (e.getAttribute("aria-pressed") === "true" || (e.tagName === "BUTTON" && /(^|\s)(on|active|cur|sel|selected)(\s|$)/.test(e.className) && !e.closest("#drawer")) || e.getAttribute("aria-selected") === "true" || e.getAttribute("aria-current") === "page" || (e.matches("[role=tab],[data-vgtab],[data-srtab],[data-tkt]") && e.classList.contains("on"))) { res.items.push(s + " (التبويب الحالي)"); continue; }
    if (/data-jlsec|data-reload|#hard-reload/.test(s)) { res.items.push(s + " (تُخطّى: تبديل القسم يعيد تحميل الصفحة عمدًا)"); continue; }
    if (/logout|data-del|data-jlsec|حذف|تسجيل الخروج|مسح الكل/.test(s) && !/data-del-cancel/.test(s)) { res.items.push(s + " (تُخطّى: حذف/خروج/تبديل قسم يعيد تحميل الصفحة)"); continue; }
    { const t = document.getElementById("toast"); if (t) { t.hidden = true; t.textContent = ""; } }   /* رسالة مكررة بالنص نفسه تُحتسب أثرًا */
    const b0 = st(); res.n++;
    try {
      if (e.tagName === "SELECT") { const o = [...e.options].find(o => !o.selected && !o.disabled); if (o) { e.value = o.value; e.dispatchEvent(new Event("change", { bubbles: true })); e.dispatchEvent(new Event("input", { bubbles: true })); } else { res.items.push(s + " (قائمة بخيار واحد)"); continue; } }
      else e.click();
    } catch (x) { res.errs.push(s + ": " + x.message); }
    await W(220); let b1 = st();
    if (b1 === b0) { await W(500); b1 = st(); }
    /* سلوك مقصود لا يُرى في DOM: «اليوم» وهو المعروض، فتح تطبيق واتساب بمخطط رابط، اختيار ملف للاستعلام، الخريطة (مكتبة خارجية) */
    const LEGIT = /data-cal=0|data-srm=0|data-wa180open|«استعلم»|select#lm-c/;
    if (b1 === b0 && !(e.type === "checkbox" || e.type === "radio")) { if (LEGIT.test(s)) res.items.push(s + " (سلوك مقصود خارج الصفحة)"); else res.dead.push(s); }
    /* درج مفتوح: أزرار الحفظ بقيم فارغة (التحقق) ثم الإلغاء */
    if (!DR().hidden) { res.drawers++;
      const btns = [...DR().querySelectorAll(".drawer-f button, .drawer-b button[type=submit]")].filter(vis);
      const save = btns.find(x => /حفظ|إضافة|إرسال|اعتماد|إنشاء|تسجيل/.test(x.textContent) && !/حذف/.test(x.textContent));
      if (save) { DR().querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([readonly]),textarea").forEach(x => { x.value = ""; });
        const c0 = window.__DB.calls.length, a0 = window.__DB.audit.length; try { save.click(); } catch (x) { res.errs.push("حفظ " + s + ": " + x.message); } await W(400);
        const t = document.getElementById("toast"), msg = (t && !t.hidden ? t.textContent : "") + " " + [...DR().querySelectorAll(".err,.bad,[aria-invalid=true],.fld-err,.invalid")].map(x => x.textContent || "×").join(" ");
        res.saves.push({ s, save: label(save), feedback: msg.trim().slice(0, 80), wrote: window.__DB.audit.length - a0 + window.__DB.calls.slice(c0).filter(c => c[0] === "from" && /insert|update|upsert/.test(c[2])).length, calls: window.__DB.calls.length - c0, closed: DR().hidden }); }
      const x = DR().querySelector("[data-close]"); if (x) x.click(); await W(80); }
    await reset();
  }
  return res;
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/(index|portal)\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);   /* SRI: المكتبات الخارجية مقلّدة محليًا */
  const base = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(), fail = [], report = [], shots = [];
  const PERMS = { u1: ["iban_view", "fin_export", "comms_coords"], u5: [], u6: [], u7: ["comms_coords"] };
  const open = async (uid, w, h, mode, pre) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: "ar-KW", serviceWorkers: "block", isMobile: w < 500, hasTouch: w < 500 });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg|microsoft|office|live\.com|msauth|openstreetmap|tile/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await ctx.addInitScript(([u, p, m]) => { localStorage.setItem("uid", u); localStorage.setItem("jl-last-seen:" + u, "2026-12-01T00:00:00Z"); window.__PERMS = p; window.__MODE = m; }, [uid, PERMS[uid] || [], mode || ""]);
    if (pre) await ctx.addInitScript(pre);
    await ctx.addInitScript({ content: "window.__explore = " + explore.toString() + ";" });
    await ctx.addInitScript({ path: path.join(__dirname, "seed.js") });
    await ctx.addInitScript(extra);
    await ctx.addInitScript(() => { const D = window.__DB, M = window.__MODE;
      if (M === "empty") { for (const k of ["acts", "khatibs", "tasks", "notes", "dept_items", "audit", "watheqa_outbox", "requests", "permits", "bookings", "questions", "tx"]) D[k] = []; D.refs.forEach(r => r.data.list = []); D.rpcFns = Object.assign(D.rpcFns, { radar_sync: () => [], radar_items: () => [], obligations_list: () => [], tx_list_cls: () => [] }); }
      if (M === "error") D.failAll = true;
      if (M === "partial") D.inflateCount = 7; });
    await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => { errs.push(e.message); if (process.env.STACK) console.log("STACK", e.stack); });
    p.on("console", m => { if (m.type() === "error" && /TypeError|ReferenceError|SyntaxError|Assignment to constant|is not a function|Cannot read/.test(m.text())) errs.push(m.text()); });
    await p.goto(`${base}/index.html`, { waitUntil: "commit" });
    await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(1200);
    await p.evaluate(() => { try { tourEnd(); } catch (e) {} document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew,#tr-card,#tr-ov").forEach(x => x.remove()); });
    return { ctx, p, errs };
  };
  const views = async p => (await p.evaluate(() => Object.keys(TITLES).filter(v => v !== "comm"))).filter(v => !ONLY.length || ONLY.includes(v)).filter((_, i) => i % SL[1] === SL[0] % SL[1]);
  const EN = /\b(?!(?:PDF|XLSX?|CSV|IBAN|ID|OK|AI|URL|API|SMS|PIN|QR|KW|OneDrive|Excel|Word|WhatsApp|Copilot|Microsoft|Google|Chrome|Supabase|Meta|Cloud|Webhook|Callback|Verify|Phone|Business|Account|Access|App|token|secret|number|Configuration|messages|Developers|EAA|Agent|Builder|Graph|Teams|Outlook|SharePoint)\b)[A-Za-z]{4,}(?:\s+[A-Za-z]{3,})+\b/;
  const scan = async (p, v, role, w) => {
    const r = await p.evaluate(() => { const V = document.getElementById("view"), t = V.innerText;
      const over = document.documentElement.scrollWidth - innerWidth;
      /* عناصر متداخلة: أزرار يغطي بعضها بعضًا في الشاشة */
      const B = [...V.querySelectorAll("button,a.btn,.chip")].filter(e => { if (e.classList.contains("g-pin")) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.top < innerHeight && r.bottom > 0; }).slice(0, 120);
      let ov = 0; const ex = [];
      for (let i = 0; i < B.length; i++) { const a = B[i].getBoundingClientRect(); for (let j = i + 1; j < B.length; j++) { if (B[i].contains(B[j]) || B[j].contains(B[i])) continue; const c = B[j].getBoundingClientRect();
        const ix = Math.min(a.right, c.right) - Math.max(a.left, c.left), iy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top); if (ix > 6 && iy > 6) { ov++; if (ex.length < 2) ex.push((B[i].textContent || "").trim().slice(0, 20) + " × " + (B[j].textContent || "").trim().slice(0, 20)); } } }
      return { len: t.trim().length, t: t.slice(0, 6000), over, ov, ex, undef: /\bundefined\b|\bNaN\b|\[object Object\]|null\b/.test(t) ? (t.match(/.{0,25}(undefined|NaN|\[object Object\]|null).{0,25}/) || [""])[0] : "" }; });
    const iss = [];
    if (r.over > 1) iss.push(`تمرير أفقي ${r.over}px`);
    if (r.ov) iss.push(`عناصر متداخلة ${r.ov}: ${r.ex.join("، ")}`);
    if (r.undef) iss.push(`نص خام ظاهر: «${r.undef}»`);
    const en = r.t.split("\n").map(l => l.match(EN)).filter(Boolean).map(m => m[0]); if (en.length) iss.push(`نص إنجليزي: ${[...new Set(en)].slice(0, 3).join(" | ")}`);
    if (r.len < 8) iss.push("شاشة فارغة");
    return iss;
  };
  const add = (v, role, acts, iss) => report.push({ v, role, acts, iss });

  /* 1) كل الشاشات لكل دور على 1440 */
  for (const uid of ROLES) {
    let { ctx, p, errs } = await open(uid, 1440, 900);
    const VS = await views(p);
    for (const v of VS) { const t0 = Date.now();
     try {
      const e0 = errs.length;
      await p.evaluate(v => { closeDrawer(); go(v); }, v); await p.waitForTimeout(700);
      const iss = await scan(p, v, uid, 1440);
      if (uid === "u1") { const f = path.join(OUT, `v-${v}-1440.png`); await p.screenshot({ path: f }); shots.push(f); }
      const res = await p.evaluate(([v, c]) => window.__explore(v, c).catch(x => ({ n: 0, dead: [], errs: [String(x && x.message)], drawers: 0, saves: [], items: [] })), [v, uid === "u1" ? CAP : CAP2]);
      const role = { u1: "مدير", u5: "محرر", u6: "مطّلع", u7: "مدير بلا مالية" }[uid];
      if (errs.length > e0) iss.push("أخطاء JS: " + [...new Set(errs.slice(e0))].slice(0, 3).join(" | "));
      res.errs.forEach(x => iss.push("خطأ نقر: " + x));
      if (res.dead.length) iss.push(`بلا أثر (${res.dead.length}): ` + res.dead.slice(0, 6).join("، "));
      for (const s of res.saves) if (!s.feedback && !s.closed && !s.wrote) iss.push(`حفظ فارغ بلا رسالة تحقق: ${s.s}`);
      /* حُفظ فعلًا بلا أي رسالة تحقق وأُغلق الدرج (الكتابات الجانبية كتأكيد الاطلاع لا تُحتسب ما دامت هناك رسالة أو بقي الدرج مفتوحًا) */
      for (const s of res.saves) if (s.wrote && s.closed && !s.feedback) iss.push(`حُفظ نموذج فارغ: ${s.s} (${s.save})`);
      /* المطّلع: لا إجراءات كتابة */
      if (uid === "u6") { const w = await p.evaluate(v => { go(v); const re = /^(\+ )?(إضافة|جديد|حفظ|تعديل|اعتماد|إصدار|حذف|إرسال|رفع|استيراد)/; /* إجراءات شخصية أو قراءة مسموحة للمطّلع: الحفظ في OneDrive الخاص، نسخة من بياناته، إصدار تقرير وحفظ إعداده محليًا؛ والفلاتر والتبويبات ليست إجراءات */
        const OK = /^(حفظ في OneDrive|حفظ نسخة من بياناتي|رفع الآن|إصدار التقرير)/;
        return [...document.querySelectorAll("#view button,#add-act,#tab-add")].filter(e => e.offsetParent && !e.disabled && re.test(e.textContent.trim()) && !OK.test(e.textContent.trim()) && !e.hasAttribute("aria-pressed") && !e.matches("[role=tab],[data-rbsave],[data-txsel],[data-txcls],[data-txsrc],[data-rqt],.tx-row,.tx-r") && !e.closest("[role=tablist],.tabs,.seg,.chips,.tx-list,.tx-rows")).map(e => e.textContent.trim().slice(0, 30)); }, v);
        if (w.length) iss.push("إجراء كتابة ظاهر للمطّلع: " + [...new Set(w)].slice(0, 5).join("، ")); }
      /* المدير بلا صلاحيات مالية: لا تصدير مالي ولا آيبان */
      if (uid === "u7" && /rewards|khdb|fsched/.test(v)) { const w = await p.evaluate(v => { go(v); const t = document.getElementById("view").innerText; return { iban: /KW\d{2}\s?[A-Z]{4}/.test(t), exp: [...document.querySelectorAll("#view button")].filter(e => e.offsetParent && /تصدير|Excel|كشف البنك|ملف البنك/.test(e.textContent) && !e.disabled).map(e => e.textContent.trim().slice(0, 30)) }; }, v);
        if (w.iban) iss.push("آيبان ظاهر لمن لا يملك iban_view"); if (w.exp.length) iss.push("تصدير مالي ظاهر بلا fin_export: " + w.exp.join("، ")); }
      add(v, role, `${res.n} عنصرًا، ${res.drawers} درجًا، حفظ ${res.saves.length}`, iss);
     } catch (x) { add(v, uid, "تعطّل", ["خطأ نقر: تعطّلت الصفحة أثناء الفحص: " + String(x.message).slice(0, 80)]); await ctx.close().catch(() => {}); ({ ctx, p, errs } = await open(uid, 1440, 900)); }
      if (process.env.VERBOSE) console.log(uid, v, Date.now() - t0 + "ms");
      fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
    }
    /* تطابق الأعداد لنفس المفهوم بين الشاشات (المدير فقط) */
    if (uid === "u1") {
      const c = await p.evaluate(async () => { const W = ms => new Promise(r => setTimeout(r, ms)), num = s => { const m = String(s || "").match(/\d+/); return m ? +m[0] : null; };
        const out = {}; go("tasks"); await W(500); out.tasksOpen = S.tasks ? S.tasks.filter(t => !/منجز|مكتمل|ملغ/.test(t.status)).length : null;
        const nb = n => num(document.querySelector(`#nav [data-nav="${n}"] .nb`)?.textContent);
        out.navInbox = nb("inbox"); out.reqNew = (S.reqs || []).filter(r => r.status === "جديد").length;
        out.navTasks = nb("tasks"); out.myTasks = (S.tasks || []).filter(t => t.assignee === S.me.id && !/منجز|مكتمل|ملغ/.test(t.status)).length;
        out.actsN = S.E.length; go("acts"); await W(400); out.actsShown = document.querySelectorAll("#view [data-open^='act:']").length; return out; });
      if (c.navInbox != null && c.navInbox !== c.reqNew) add("inbox", "مدير", "عدّاد القائمة مقابل الطلبات الجديدة", [`عدّاد القائمة ${c.navInbox} والطلبات الجديدة ${c.reqNew}`]);
      report.push({ v: "(أعداد)", role: "مدير", acts: JSON.stringify(c), iss: [] });
    }
    await ctx.close();
  }

  /* 2) الجوال 390: كل الشاشات للمدير (تمرير أفقي وتداخل) */
  if (ROLES.includes("u1")) { const { ctx, p, errs } = await open("u1", 390, 844);
    let P = p, C = ctx, ER = errs;
    for (const v of await views(P)) { try { const e0 = ER.length; await P.evaluate(v => { closeDrawer(); go(v); }, v); await P.waitForTimeout(600);
      const iss = await scan(P, v, "u1", 390); if (ER.length > e0) iss.push("أخطاء JS: " + [...new Set(ER.slice(e0))].slice(0, 2).join(" | "));
      const f = path.join(OUT, `v-${v}-390.png`); await P.screenshot({ path: f }); shots.push(f);
      if (iss.length) add(v, "مدير 390", "فتح وفحص التخطيط", iss); }
      catch (x) { add(v, "مدير 390", "تعطّل", ["خطأ نقر: تعطّلت الصفحة: " + String(x.message).slice(0, 80)]); await C.close().catch(() => {}); ({ ctx: C, p: P, errs: ER } = await open("u1", 390, 844)); } }
    await C.close(); }

  const XP = process.env.EXTRA;   /* EXTRA=empty أو error أو partial أو rest: جزء واحد من الأقسام الإضافية */
  if (!process.env.SKIP_EXTRA) {
  /* 3) الحالات الاستثنائية للمدير: قائمة فارغة، خطأ خادم، جلب ناقص */
  for (const mode of ["empty", "error", "partial"].filter(m => !XP || XP === m)) { let { ctx, p, errs } = await open("u1", 1440, 900, mode);
    for (const v of await views(p)) { const t0 = Date.now();
     try { const e0 = errs.length; await p.evaluate(v => { try { closeDrawer(); go(v); } catch (e) { window.__goErr = String(e); } }, v); await p.waitForTimeout(500);
      const iss = []; if (errs.length > e0) iss.push("أخطاء JS: " + [...new Set(errs.slice(e0))].slice(0, 2).join(" | "));
      const t = await p.locator("#view").innerText({ timeout: 5000 }).catch(() => ""); if (t.trim().length < 3) iss.push("شاشة بيضاء");
      if (mode === "error" && /جارٍ التحميل|جار التحميل/.test(t) && v !== "home") { await p.waitForTimeout(2500); const t2 = await p.locator("#view").innerText({ timeout: 5000 }).catch(() => ""); if (/جارٍ التحميل|جار التحميل/.test(t2)) iss.push("تحميل لا ينتهي عند خطأ الخادم"); }
      if (iss.length) add(v, { empty: "فارغة", error: "خطأ خادم", partial: "جلب ناقص" }[mode], mode, iss); }
     catch (x) { add(v, mode, "تعطّل", ["خطأ نقر: تعطّلت الصفحة في حالة " + mode + ": " + String(x.message).slice(0, 80)]); await ctx.close().catch(() => {}); ({ ctx, p, errs } = await open("u1", 1440, 900, mode)); }
      if (process.env.VERBOSE) console.log(mode, v, Date.now() - t0 + "ms"); }
    if (mode !== "partial") { const f = path.join(OUT, `mode-${mode}-acts.png`); await p.evaluate(() => go("acts")).catch(() => {}); await p.waitForTimeout(300); await p.screenshot({ path: f }).catch(() => {}); shots.push(f); }
    await ctx.close(); }

  if (!XP || XP === "rest") {
  /* 4) التخزين المحلي: مفاتيح قديمة حساسة على «جهاز» سابق تُحذف عند التحديث، ولا بيانات حساسة في CacheStorage وIndexedDB */
  { const pre = () => { if (sessionStorage.getItem("pre")) return; sessionStorage.setItem("pre", "1");
      const set = (k, v) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
      set("wa-seen", { "96599991234": "2026-11-01" }); set("pal-recent", ["99991234", "الهندية"]); set("tx240:d:old", { civ: "290010112345" }); set("jal9:draft", { lect: "x", phone: "99991234" });
      set("pc-civ", "290010112345"); set("jl8:p:u1:all:wa-seen2", { h1a2b3c: "2026-11-01" }); set("jl8:p:u9:com_m:wa-seen2", { hzz: "2026-11-01" }); };
    const { ctx, p, errs } = await open("u1", 1440, 900, "", pre);
    await p.evaluate(async () => { const c = await caches.open("jaliyat-test"); await c.put("/rest/v1/acts?select=*", new Response("[{\"civ\":\"290010112345\"}]")); await c.put("/brand/ui.css", new Response("x")); });
    await p.reload(); await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(1500);
    await p.evaluate(() => { go("whatsapp"); }); await p.waitForTimeout(400);
    const ls = await p.evaluate(async () => { const keys = Object.keys(localStorage), all = keys.map(k => k + "=" + localStorage.getItem(k)).join("\n");
      const cks = []; for (const n of await caches.keys()) { const c = await caches.open(n); for (const r of await c.keys()) cks.push(new URL(r.url).pathname); }
      const dbs = indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : [];
      return { keys, bad: keys.filter(k => /^(wa-seen|pal-recent|jal9:draft|pc-civ)$|^tx240:d:|wa-seen2/.test(k)), phone: /9999123|96599991234|290010112345/.test(all), cks, dbs }; });
    const iss = [];
    if (ls.bad.length) iss.push("مفاتيح قديمة حساسة باقية: " + ls.bad.join("، "));
    if (ls.phone) iss.push("هاتف أو رقم مدني ما زال في localStorage");
    if (ls.cks.some(u => /\/(rest|auth|storage|functions)\/v1\//.test(u))) iss.push("رد بيانات في CacheStorage: " + ls.cks.filter(u => /v1/.test(u)).join("، "));
    if (ls.dbs.some(n => n && !/^(enjaz-od|pcq)$/.test(n))) iss.push("قاعدة IndexedDB غير معروفة: " + ls.dbs.join("، "));
    if (errs.length) iss.push("أخطاء JS: " + errs.slice(0, 2).join(" | "));
    add("(التخزين المحلي)", "مدير", `ترحيل ${ls.keys.length} مفتاحًا، الكاش ${ls.cks.length}، IndexedDB: ${ls.dbs.join("،") || "لا شيء"}`, iss);
    if (iss.length) fail.push(...iss.map(x => "التخزين: " + x));
    await ctx.close(); }

  /* 6) الساعة المركزية: جهاز بتوقيت UTC وآخر بتوقيت الكويت قرب منتصف الليل يعطيان «اليوم» و«المتأخر» نفسيهما */
  { const res = {};
    for (const tz of ["UTC", "Asia/Kuwait", "America/New_York"]) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: "ar-KW", serviceWorkers: "block", timezoneId: tz });
      await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg|microsoft/, rt => rt.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
      await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); });
      await ctx.addInitScript({ path: path.join(__dirname, "seed.js") }); await ctx.addInitScript(extra);
      /* مهمة موعدها 10/12 ونشاط يوم الخميس: بعد منتصف ليل الكويت (00:30 يوم 11/12 الجمعة) المهمة متأخرة في كل الأجهزة */
      await ctx.addInitScript(() => { const D = window.__DB; D.tasks.push({ id: "00000000-0000-4000-8000-tz0000000001", no: 99, title: "مهمة حد اليوم", assignee: "u1", assigner: "u1", due: "2026-12-10", status: "جديدة", waiting: null, created_at: "2026-12-01T08:00:00Z" }); });
      await ctx.addInitScript({ path: path.join(__dirname, "fake.js") });
      const p = await ctx.newPage(); await p.clock.install({ time: new Date("2026-12-10T21:30:00Z") });
      await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S !== "undefined" && S.got && S.got.size >= 7, null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(800);
      res[tz] = await p.evaluate(() => { const t = (S.tasks || []).find(x => x.no === 99); return { today: TODAY, kw: kwToday(), late: !!t && t.due < TODAY, dow: kwNow().getDay(), fri: typeof nextFri === "function" ? nextFri() : "" }; });
      await ctx.close(); }
    const iss = [], vals = Object.values(res);
    if (vals.some(r => r.today !== "2026-12-11")) iss.push("«اليوم» ليس 11/12 في كل المناطق: " + JSON.stringify(res));
    if (vals.some(r => JSON.stringify(r) !== JSON.stringify(vals[0]))) iss.push("اختلاف بين الأجهزة: " + JSON.stringify(res));
    if (!vals[0].late) iss.push("المهمة المستحقة 10/12 ليست متأخرة بعد منتصف ليل الكويت");
    add("(الساعة المركزية)", "UTC/الكويت/نيويورك 00:30", JSON.stringify(vals[0]), iss); if (iss.length) fail.push(...iss); }

  /* 5) البوابة: منسق مسجّل (portal_me اصطناعي) ثم شاشة الدخول؛ كل زر ظاهر يُنقر ويُقاس أثره، ولا أخطاء JS ولا تمرير أفقي */
  const ME = { ok: true, comm: "الهندية", dept: "com_m", me: { name: "منسق تجريبي", civil: "", phone: "", role: "منسق" }, mosques: [{ id: "m1", name: "النور", gov: "حولي" }], acts: [], team: [], permits: [], sermons: [], requests: [], news: [] };
  for (const [w, hh] of [[1440, 900], [390, 844]]) { const ctx = await b.newContext({ viewport: { width: w, height: hh }, locale: "ar-KW", serviceWorkers: "block" });
    await ctx.route(/supabase\.co|jsdelivr|cdnjs|googleapis|gstatic|unpkg/, async rt => { const fn = (/\/rpc\/([\w]+)/.exec(rt.request().url()) || [])[1];
      const body = fn === "portal_me" ? ME : fn === "portal_signin" ? { ok: false, msg: "الرقم المدني أو الرمز غير صحيح" } : fn && /comms|sermons|requests|permits|reclinks|awards|recreqs|journey|_inbox|signups|accounts|news|acts|team/.test(fn) ? [] : fn ? { ok: true } : {};
      await rt.fulfill({ status: 200, contentType: fn ? "application/json" : "text/javascript", body: fn ? JSON.stringify(body) : "" }); });
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    p.on("dialog", d => d.dismiss().catch(() => {}));
    const iss = []; let n = 0; const dead = [];
    for (const stage of ["home", "login"]) {
      const load = async () => { await p.goto(`${base}/portal.html#s=11111111-1111-1111-1111-111111111111`); await p.waitForTimeout(1800);
        if (stage === "login") { await p.evaluate(() => typeof logout === "function" && logout()); await p.waitForTimeout(700); }
        await p.evaluate(() => document.querySelectorAll("#tg,.tg,.tour").forEach(x => x.remove())); };
      await load();
      const f = path.join(OUT, `portal-${stage}-${w}.png`); await p.screenshot({ path: f }); shots.push(f);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 1) iss.push(`${stage}: تمرير أفقي ${over}px`);
      if (w !== 1440) continue;
      const labels = await p.evaluate(() => [...document.querySelectorAll("button,a[href^='#'],[role=button]")].filter(e => e.offsetParent && !/خروج/.test(e.textContent)).map((e, i) => { e.dataset.fxi = i; return i + "|" + (e.textContent || e.getAttribute("aria-label") || e.title || "").replace(/\s+/g, " ").trim().slice(0, 40); }).slice(0, 30));
      for (const L of labels) { const [i, t] = L.split("|"); n++;
        const h0 = await p.evaluate(() => document.body.innerHTML.length + "|" + location.hash + "|" + document.querySelectorAll("[open],.on,.show").length);
        const found = await p.evaluate(i => { const e = document.querySelector(`[data-fxi="${i}"]`); if (!e || !e.offsetParent) return false; e.click(); return true; }, i); if (!found) { n--; continue; } await p.waitForTimeout(500);   /* عنصر داخل نافذة أُغلقت بإعادة التحميل: لا يُحتسب */
        const h1 = await p.evaluate(() => document.body.innerHTML.length + "|" + location.hash + "|" + document.querySelectorAll("[open],.on,.show").length);
        if (h0 === h1) dead.push(`${stage}: ${t}`);
        if (h0 !== h1) { await load(); await p.evaluate(ls => ls.forEach(L => { const [i] = L.split("|"); const e = [...document.querySelectorAll("button,a[href^='#'],[role=button]")].filter(e => e.offsetParent && !/خروج/.test(e.textContent))[+i]; if (e) e.dataset.fxi = i; }), labels); } } }
    if (errs.length) iss.push("أخطاء JS: " + [...new Set(errs)].slice(0, 3).join(" | ")); if (dead.length) iss.push("بلا أثر: " + dead.join("، "));
    add("(البوابة)", "منسق " + w, `${n} زرًا (الرئيسية والدخول)`, iss); await ctx.close(); }

  } }
  await b.close(); srv.close();
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
  /* الفشل الصارم: أخطاء JS، تسرّب صلاحيات، تمرير أفقي، التخزين */
  for (const r of report) for (const i of r.iss) if (/^أخطاء JS|^خطأ نقر|إجراء كتابة ظاهر|آيبان ظاهر|تصدير مالي ظاهر|تمرير أفقي|شاشة بيضاء/.test(i)) fail.push(`${r.v} (${r.role}): ${i}`);
  /* زر أو بطاقة لا تفعل شيئًا تُسقط الفحص (بطاقات الموظفين بقيت لا تُفتح 10 أيام لأنها كانت «ملاحظة»). المستثنى: قائمتان تُقرآن عند ضغط «استبدال خطيب»، ورابط مصدر الخريطة الخارجي */
  const QUIET = /select#sw355-[mf]|Natural Earth|data-hfall/;   /* hfall: القائمة مفتوحة من صفحة سابقة، فالضغط ينزل إليها فقط */
  for (const r of report) for (const i of r.iss) if (/^بلا أثر/.test(i)) for (const x of i.replace(/^بلا أثر[^:]*: /, "").split("، ")) if (/^\w+[.#\[]/.test(x) && !QUIET.test(x)) fail.push(`${r.v} (${r.role}): لا يفعل شيئًا ${x}`);
  const issues = report.filter(r => r.iss.length).length;
  console.log(`الشاشات: ${new Set(report.map(r => r.v)).size}، صفوف التقرير: ${report.length}، صفوف بملاحظات: ${issues}\nالتقرير: ${path.join(OUT, "report.json")}\nالصور: ${shots.length} في ${OUT}`);
  if (fail.length) { console.error("فشل:\n- " + [...new Set(fail)].join("\n- ")); process.exit(1); }
  console.log("OK");
})().catch(e => { console.error("FAIL", e); process.exit(1); });
