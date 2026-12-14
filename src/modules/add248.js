/* ================= v248: سياسة التخزين المحلي الموحّدة (JL-LS248) =================
   قرار المالك: لا بيانات حكومية أو مالية حساسة في مسودات المتصفح، وعزل المسودات وإعدادات العرض بين المستخدمين والأقسام،
   ولا تسرّب عند تسجيل الخروج أو تبديل الحساب.
   - lsKey(scope, name) = "jl8:<scope>:<uid>:<dept>:<name>"؛ scope: d مسودة (3 أيام)، c كاش بيانات (14 يومًا)، p إعداد عرض للمستخدم.
   - المسودات: لا تُحفظ إطلاقًا لنماذج المكافآت والبنوك والمستخدمين وكلمات المرور ونحوها، وتُحذف من غيرها الحقول المحظورة
     (الآيبان، الرقم المدني، الهاتف، البريد، المبالغ، كلمات المرور) بالاسم أو النوع أو شكل القيمة.
   - الخروج: تُمسح كل المسودات والكاش ورموز Microsoft ومحادثة المساعد. إعدادات العرض تبقى لصاحبها فقط.
   - الدخول بحساب مختلف على الجهاز نفسه: تُمسح كل مفاتيح المستخدم السابق (ومنها مجلد OneDrive المحفوظ).
   - مفاتيح الجهاز العامة (المظهر، الجولات، حالة القائمة المصغّرة القديمة) لا تحمل بيانات ولا هوية. */
var LSP = (() => {
  const PFX = "jl8:", OWNER = "jl8-owner";
  const TTL = { d: 3 * 864e5, c: 14 * 864e5 };
  const AR = s => String(s == null ? "" : s).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
  /* أسماء الحقول المحظورة (المعرّف أو الاسم أو نص التسمية) */
  const BAD_TOK = /(^|[-_\s.:])(iban|ibn|bank|swift|acct|account|civil|civ|cid|nid|national|passport|phone|phones|mobile|mob|tel|whatsapp|wa|mail|email|amount|amt|salary|price|cost|fee|money|reward|bonus|award|pass|pass2|password|pwd|pin|otp|secret|token|apikey|card|cvv)(\d*)($|[-_\s.:])/i;
  const BAD_AR = /الرقم المدني|المدني|هاتف|الهاتف|جوال|نقال|واتس|بريد|إيميل|ايميل|آيبان|ايبان|بنك|البنك|حساب بنكي|الحساب البنكي|مبلغ|المبلغ|قيمة المكافأة|مكافأة|مكافآت|راتب|دينار|كلمة المرور|كلمة السر|الرقم السري|رمز التحقق/;
  /* نماذج لا تُحفظ مسوداتها إطلاقًا */
  const FORM_AR = /مكاف|بنك|آيبان|ايبان|IBAN|كلمة المرور|الرقم السري|المستخدم|طلب إنشاء حساب|حسابات|مستفيد|طلب منسق|مفتاح|التوقيع والختم|تفويض|صرف|مالي|رواتب|عهدة/i;
  const FORM_VIEW = /^(awards?|rewards?|reward_month|finance\w*|fin_\w*|khatib_bank|bank\w*|users?|accounts?|acct\w*|pay\w*|signups?|portal_acc\w*)$/i;
  const FORM_FIELD = /(^|[-_])(iban|bank|reward|award|amount|amt|salary|pass|password|pwd|pin|otp)(\d*)($|[-_])/i;
  /* شكل القيمة: آيبان، رقم مدني 12 خانة، بريد، هاتف كويتي */
  const V_IBAN = /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/i, V_CID = /^[1-3]\d{11}$/, V_MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, V_TEL = /^(\+?965|00965)?[2569]\d{7}$/;
  function badValue(v){ const s = AR(v).replace(/\s/g, ""); if (!s) return false;
    return V_IBAN.test(s) || V_CID.test(s) || V_MAIL.test(String(v).trim()) || V_TEL.test(s) || /\b(KW\d{2}[A-Z]{4})/i.test(s); }
  /* داخل النص الحر: تُستبدل الأرقام المدنية والآيبانات والهواتف والبريد بـ ••• */
  const RED = [/\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/gi, /[^\s@]+@[^\s@]+\.[^\s@]+/g, /(^|\D)[1-3]\d{11}(?!\d)/g, /(^|[^\d+])(?:\+?965|00965)?[2569]\d{7}(?!\d)/g]; /* v342: بلا lookbehind (يكسر iOS أقدم من 16.4)؛ البادئة تُعاد كما هي */
  function redact(v){ if (typeof v !== "string") return v; let a = AR(v), hit = false; for (const r of RED) a = a.replace(r, (m, p) => { hit = true; return (typeof p === "string" ? p : "") + "•••"; }); return hit ? a : v; }
  function badName(k){ const s = String(k || ""); return BAD_TOK.test(s.replace(/([a-z])([A-Z])/g, "$1-$2")) || BAD_AR.test(s); }
  /* حقل واحد: { k, type, ac, im, label, value } */
  function fieldBlocked(f){ f = f || {};
    if (/^(password|email|tel)$/i.test(f.type || "")) return true;
    if (/(^|\s)(cc-|tel|email|current-password|new-password|one-time-code)/i.test(f.ac || "")) return true;
    if (/^(tel|email)$/i.test(f.im || "")) return true;
    return badName(f.k) || badName(f.label) || badValue(f.value); }
  /* النموذج كله: { title, view, fields:[...] } */
  function formBlocked(o){ o = o || {};
    if (FORM_AR.test(o.title || "") || FORM_VIEW.test(o.view || "")) return true;
    return (o.fields || []).some(f => /^password$/i.test(f.type || "") || FORM_FIELD.test(String(f.k || "").replace(/([a-z])([A-Z])/g, "$1-$2"))); }
  /* قيم المسودة بعد الحذف، أو null إن كان النموذج محظورًا أو لم يبق شيء */
  function scrubDraft(o, values){ if (formBlocked(o)) return null; const meta = new Map((o.fields || []).map(f => [f.k, f])); const out = {};
    for (const [k, v] of Object.entries(values || {})) { const m = meta.get(k) || { k }; if (fieldBlocked({ ...m, value: v })) continue; out[k] = redact(v); }
    return Object.keys(out).length ? out : null; }
  /* كائن مسودة عام (مسودة النشاط، مسودات البوابة): تُحذف المفاتيح المحظورة والقيم الحساسة والملفات */
  function scrubObj(x, depth){ depth = depth || 0; if (depth > 6) return undefined;
    if (Array.isArray(x)) return x.map(y => scrubObj(y, depth + 1)).filter(y => y !== undefined);
    if (x && typeof x === "object") { const o = {}; for (const [k, v] of Object.entries(x)) { if (badName(k) || /^(files?|media|blob|attach\w*|uploads?|civ|civil)$/i.test(k)) continue; const y = scrubObj(v, depth + 1); if (y !== undefined) o[k] = y; } return o; }
    if (typeof x === "string" && badValue(x)) return undefined;
    return redact(x); }
  function hash(s){ let h = 2166136261; s = String(s || ""); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function key(scope, uid, dept, name){ if (!uid || !/^[dcp]$/.test(scope)) return null; return PFX + scope + ":" + uid + ":" + (dept || "-") + ":" + name; }
  function parse(k){ const m = /^jl8:([dcp]):([^:]+):([^:]*):(.*)$/.exec(k || ""); return m ? { scope: m[1], uid: m[2], dept: m[3], name: m[4] } : null; }
  function wrap(scope, v, now){ return scope === "p" ? JSON.stringify(v) : JSON.stringify({ _t: now, v }); }
  function unwrap(scope, raw, now){ if (raw == null) return undefined; let x; try { x = JSON.parse(raw); } catch (_) { return undefined; }
    if (scope === "p") return x; if (!x || typeof x !== "object" || !x._t || !(now - x._t < TTL[scope])) return undefined; return x.v; }
  /* المفاتيح القديمة */
  const LEG_DRAFT = [/^jal9:draft$/, /^tx240:d:/];
  const LEG_CACHE = [/^enjaz-c1-/];
  const LEG_PRIV = [/^jal9:ms-acct:/, /^msal\./, /(^|:)ia-(h|log):/, /* v293: محادثات «مساعد إنجاز» وسجله تُحذف عند الخروج وتبديل المستخدم */ /login\.windows\.net|login\.microsoftonline\.com|microsoftonline/i];
  const LEG_UIDS = [/^jl-pins230:(.*)$/, /^jl-rb:(.*)$/, /^jl-last-seen:(.*)$/, /^start91:(.*)$/, /^enjaz-c1-(.*)$/, /^jal9:ms-acct:(.*)$/];
  const LEG_SHARED = ["navf", "nav230", "pal-recent", "wa-seen", "tx240:t", "jal9:sort", "jal9:mini", "jal9:digest-day", "jal9:cpauto", "jal9:cpfull", "jal9:cp-mode", "jal9:draft"];
  const any = (L, k) => L.some(r => r.test(k));
  /* خطة المسح (دالة نقية): mode = logout | switch | expire */
  function plan(keys, o){ o = o || {}; const now = o.now || Date.now(), uid = o.uid || "", get = o.get || (() => null), out = [];
    for (const k of keys) { if (!k || k === OWNER) continue; const p = parse(k);
      if (o.mode === "expire") { if (p && p.scope !== "p" && unwrap(p.scope, get(k), now) === undefined) out.push(k); continue; }
      if (o.mode === "logout") { if ((p && p.scope !== "p") || any(LEG_DRAFT, k) || any(LEG_CACHE, k) || any(LEG_PRIV, k)) out.push(k); continue; }
      if (o.mode === "switch") {
        if (p) { if (p.uid !== uid || p.scope !== "p") out.push(k); continue; }
        if (any(LEG_DRAFT, k) || any(LEG_PRIV, k) || LEG_SHARED.includes(k)) { out.push(k); continue; }
        for (const r of LEG_UIDS) { const m = r.exec(k); if (m) { if (m[1] !== uid) out.push(k); break; } }
      } }
    return out; }
  /* v252: ترحيل لمرة واحدة عند كل تحميل (رخيص): مفاتيح قديمة حساسة تُحذف من أي جهاز مهما كان صاحبها —
     wa-seen وwa-seen2 (أرقام هواتف أو بصمتها القابلة للعكس)، pal-recent القديم غير المعزول، مسودات tx240:d: وjal9:draft بلا صاحب،
     pc-civ (رقم مدني من البوابة القديمة). وقائمة البحث الأخير المعزولة تُنظَّف من أي قيمة حساسة. */
  const MIG = [/^wa-seen2?$/, /^jl8:[dcp]:[^:]*:[^:]*:wa-seen2?$/, /^pal-recent$/, /^tx240:d:/, /^jal9:draft$/, /^pc-civ$/, /^pc-u:[^:]+:(civ|civil|phone|mail|email)$/];
  function migrate(keys){ return (keys || []).filter(k => k && MIG.some(r => r.test(k))); }
  /* مسار رد بيانات لا يجوز أن يبقى في CacheStorage (نظير NOCACHE في sw.js) */
  const NOCACHE = /\/(rest|auth|storage|functions|realtime|graphql)\/v1\/|\/api\/|\.gz$/;
  return { PFX, OWNER, TTL, key, parse, migrate, NOCACHE, wrap, unwrap, plan, fieldBlocked, formBlocked, scrubDraft, scrubObj, badValue, badName, redact, hash, LEG_SHARED };
})();
if (typeof module !== "undefined") module.exports = LSP;

/* ---------------- الربط في المتصفح ---------------- */
if (typeof window !== "undefined" && typeof localStorage !== "undefined" && typeof S !== "undefined") (() => {
  const L = { keys(){ const a = []; try { for (let i = 0; i < localStorage.length; i++) a.push(localStorage.key(i)); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } return a; },
    g(k){ try { return localStorage.getItem(k); } catch (_) { return null; } },
    s(k, v){ try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } } };
  const uid = () => S.me?.id || "";
  const dept = () => { try { return typeof jlSec === "function" && S.me ? jlSec() : (S.me?.dept || "-"); } catch (_) { return "-"; } };
  const owner = () => L.g(LSP.OWNER) || "";
  const drop = ks => ks.forEach(k => L.s(k, null));
  /* المفتاح: يُقرأ عند كل استدعاء (المستخدم والقسم الحاليان)، ولا مفتاح قبل الدخول */
  window.lsKey = (scope, name) => LSP.key(scope, uid(), dept(), name);
  /* قراءة مع تبنّي القيمة القديمة لنفس المستخدم (أول تشغيل بعد التحديث) */
  LSP.get = (scope, name, d, legacy) => { const k = lsKey(scope, name); if (!k) return d; const v = LSP.unwrap(scope, L.g(k), Date.now());
    if (v !== undefined) return v; if (v === undefined && L.g(k) != null) L.s(k, null);
    if (scope === "p" && legacy && owner() === uid()) for (const lk of [].concat(legacy)) { const raw = L.g(lk); if (raw == null) continue;
      let x; try { x = JSON.parse(raw); } catch (_) { x = raw; } L.s(k, LSP.wrap(scope, x, Date.now())); L.s(lk, null); return x; }
    return d; };
  LSP.set = (scope, name, v) => { const k = lsKey(scope, name); if (!k) return false; if (v == null) { L.s(k, null); return true; }
    try { localStorage.setItem(k, LSP.wrap(scope, v, Date.now())); return true; } catch (_) { return false; } };
  LSP.del = (scope, name) => { const k = lsKey(scope, name); if (k) L.s(k, null); };
  /* بادئة مفاتيح نطاق للمستخدم والقسم الحاليين (لتقليم مسودات add240) */
  LSP.prefix = (scope, name) => { const k = lsKey(scope, name || ""); return k || null; };
  LSP.expire = () => drop(LSP.plan(L.keys(), { mode: "expire", get: L.g }));
  LSP.onLogout = () => { drop(LSP.plan(L.keys(), { mode: "logout" })); try { sessionStorage.removeItem("jal9:chat"); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } };
  LSP.onLogin = id => { if (!id) return; const o = owner();
    if (o && o !== id) { drop(LSP.plan(L.keys(), { mode: "switch", uid: id })); try { sessionStorage.removeItem("jal9:chat"); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ }
      try { indexedDB.deleteDatabase("enjaz-od"); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } }   /* مجلد OneDrive المختار يخص المستخدم السابق */
    else if (!o) { L.keys().filter(k => /^jal9:draft$|^tx240:d:/.test(k)).forEach(k => L.s(k, null)); }   /* مسودات قديمة بلا صاحب معروف */
    L.s(LSP.OWNER, id); LSP.expire(); };

  /* 1) غلاف LS (jal9:) لإعدادات المستخدم ومسودة النشاط */
  const LS_SCOPE = { draft: "d", sort: "p", mini: "p", "digest-day": "p", cpauto: "p", cpfull: "p", "cp-mode": "p" };
  const _get = LS.get, _set = LS.set, _del = LS.del;
  LS.get = function(k, d){ const sc = LS_SCOPE[k]; if (!sc || !uid()) return sc === "d" ? d : _get(k, d);
    return LSP.get(sc, "jal9:" + k, d, sc === "p" ? "jal9:" + k : null); };
  LS.set = function(k, v){ const sc = LS_SCOPE[k]; if (!sc || !uid()) return sc === "d" ? undefined : _set(k, v);
    if (sc === "d") { const x = LSP.scrubObj(v); if (S.form && LSP.formBlocked({ title: document.querySelector("#drawer .drawer-h h3")?.textContent || "", view: S.view })) return LSP.del("d", "jal9:" + k); return LSP.set("d", "jal9:" + k, x); }
    LSP.set(sc, "jal9:" + k, v); };
  LS.del = function(k){ const sc = LS_SCOPE[k]; if (!sc || !uid()) return _del(k); LSP.del(sc, "jal9:" + k); };
  /* 2) غلاف wsLS (add230): استعمال القائمة وطيّها والاختصارات المثبتة */
  if (typeof wsLS !== "undefined") { const _wg = wsLS.get, _ws = wsLS.set;
    const map = k => k === "navf" || k === "nav230" ? [k, k] : /^jl-pins230:/.test(k) ? ["pins230", k] : null;
    wsLS.get = function(k, d){ const m = map(k); return m && uid() ? LSP.get("p", m[0], d, m[1]) : _wg(k, d); };
    wsLS.set = function(k, v){ const m = map(k); return m && uid() ? LSP.set("p", m[0], v) : _ws(k, v); }; }

  /* 3) الدخول والخروج */
  const _start = start; start = async function(session){ try { LSP.onLogin(session?.user?.id); } catch (e) { console.warn("ls248", e); } return _start.apply(this, arguments); };
  const _show = showLogin; showLogin = function(msg){ try { LSP.onLogout(); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } return _show.apply(this, arguments); };
  document.addEventListener("click", ev => { if (ev.target.closest?.("#logout")) { try { LSP.onLogout(); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } } }, true);
  /* بعد الدخول: إعادة تطبيق إعدادات العرض الخاصة بهذا المستخدم (قُرئت قبل الدخول بقيم الجهاز) */
  const _render = render; let applied = "";
  render = function(){ const u = uid(); if (u && applied !== u) { applied = u;
      try { const so = LS.get("sort", null); if (so && so.k) S.sort = so; document.getElementById("app")?.classList.toggle("mini", !!LS.get("mini", false)); if (typeof CPX !== "undefined") CPX.auto = !!LS.get("cpauto", false); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } }
    return _render.apply(this, arguments); };
  /* v252: الترحيل — المفاتيح القديمة الحساسة، وتنظيف البحث الأخير، وردود البيانات في CacheStorage إن وُجدت من إصدار قديم */
  LSP.migrateNow = async () => { drop(LSP.migrate(L.keys()));
    for (const k of L.keys().filter(k => /^jl8:p:[^:]*:[^:]*:pal-recent$/.test(k))) { let a; try { a = JSON.parse(L.g(k)); } catch (_) { a = null; }
      if (!Array.isArray(a)) { L.s(k, null); continue; } const b = a.filter(x => typeof x === "string" && !LSP.badValue(x) && LSP.redact(x) === x); if (b.length !== a.length) L.s(k, JSON.stringify(b)); }
    try { if (typeof caches !== "undefined") for (const n of await caches.keys()) { const c = await caches.open(n);
      for (const r of await c.keys()) { let u; try { u = new URL(r.url); } catch (_) { continue; } if (LSP.NOCACHE.test(u.pathname)) await c.delete(r); } } } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } };
  LSP.expire(); LSP.migrateNow();
})();
