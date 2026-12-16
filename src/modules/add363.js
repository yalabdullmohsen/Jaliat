/* ================= v391 (طلب يوسف 16/12/2026) =================
   التجديد مرتبط بالتصاريح والدروس: لا يُطلب تجديد درس تصريحه ساري، أو جُدِّد بكتاب وتصريح أحدث.
   المرجع الوحيد: دالة الخادم lesson_cover (البوابة والصندوق والتنبيهات تستعملها نفسها)، وهنا تُقرأ نتيجتها فقط. */
const LC = { m:new Map(), at:0, D:WARN_DAYS };
const lcOf = id => LC.m.get(id) || null;
const lcOn = e => { const c = e && lcOf(e.id); return !!c && c.until > addDays(TODAY, LC.D); };
const lcTx = c => `${c.by ? `جُدِّد بالنشاط رقم ${c.n}، ` : ""}${c.pno ? `التصريح ${c.pno} ساري` : "موافقته سارية"} حتى ${fmt(c.until)}`;
async function lcLoad(){ const { data, error } = await sb.rpc("staff_lesson_cover"); if (error || !Array.isArray(data)) return; LC.m = new Map(data.map(x => [x.act, x])); LC.at = Date.now(); }
hookOn("boot9", () => { lcLoad().then(() => { if ($("#drawer").hidden && LC.m.size) render(); }).catch(e => logErr("add363:load", e)); }, "add363:boot");
/* بعد إصدار تصريح أو تعديل نشاط: تُقرأ التغطية من جديد عند فتح صفحات التجديد */
hookOn("afterRender:chain", function(v){ if (v !== "renew" || Date.now() - LC.at < 60000) return; LC.at = Date.now(); const k = JSON.stringify([...LC.m]); lcLoad().then(() => { if (S.view === "renew" && $("#drawer").hidden && JSON.stringify([...LC.m]) !== k) render(); }).catch(e => logErr("add363:load", e)); }, "add363:fresh");
/* نص الكتاب يُبنى من الدروس غير المغطّاة وحدها */
const lcWith = (no, fn) => { const E = S.E; try { S.E = E.filter(e => e.doc !== no || !lcOn(e)); return fn(); } finally { S.E = E; } };
/* التذكيرات: الدرس المغطّى يخرج منها، والموافقة التي جُدِّدت كل دروسها لا تظهر */
const lcCut = L => L.map(x => { const acts = x.acts.filter(e => !lcOn(e)); return acts.length === x.acts.length ? x : { ...x, acts, lcN:x.acts.length - acts.length }; }).filter(x => x.acts.length || !x.lcN);
{ const _r = rtItems; rtItems = function(kind){ const L = _r(kind); return kind === "update" ? L : lcCut(L); };
  const _n = renewList; renewList = function(){ return lcCut(_n()); };
  const _c = rtCard; rtCard = function(kind, x){ const h = _c(kind, x); if (kind === "update") return h; const own = x.acts.map(e => lcOf(e.id)).filter(c => c && !c.by && c.until > x.d.end);
    const t = [x.lcN ? `دروس مستثناة من التذكير لأن تصريحها ساري: ${x.lcN}` : "", own.length ? lcTx(own[0]) : ""].filter(Boolean).join(" · ");
    return t ? h.replace('<div class="rt-more">', `<p class="s lc-n">${esc(t)}</p><div class="rt-more">`) : h; };
  const _l = rnLetters; rnLetters = function(no){ return lcWith(no, () => _l(no)); };
  const _d = letterData; letterData = function(src){ if (!String(src).startsWith("renew:")) return _d(src); const no = String(src).slice(6); return lcWith(no, () => _d(src)); };
  const _b = rnBlock; rnBlock = function(no){ const h = _b(no), C = S.E.filter(e => e.doc === no && !["ملغى", "مكتمل"].includes(e.status) && lcOn(e)); return C.length ? lcBox(C.map(e => [e.mosName || "درس", lcTx(lcOf(e.id))]), "دروس لا تحتاج تجديدًا، ولم تدخل في الكتاب") + h : h; };
  const _i = iaRenew; iaRenew = function(E, today, warn){ return _i((E || []).filter(e => !lcOn(e)), today, warn); }; }
const lcBox = (L, t) => `<div class="check warn lc-b"><b>${esc(t)}</b><span>${esc(L.map(x => x.join(": ")).join("\n"))}</span></div>`;
/* طلب من البوابة لدرس قائم تصريحه ساري: تنبيه للموظف قبل الاعتماد (القرار له) */
{ const _f = reqForm; reqForm = async function(id){ await _f(id); const r = S.reqs.find(x => x.id === id), C = r?.data?.cover; if (!Array.isArray(C) || !C.length || S.form?.id !== id) return;
  $(".drawer-b")?.insertAdjacentHTML("afterbegin", lcBox(C.map(c => [c.mosque || "درس", `النشاط رقم ${c.n}، التصريح ${c.pno} ساري حتى ${fmt(c.until)}`]), "في الطلب درس مسجل وتصريحه ساري")); }; }
