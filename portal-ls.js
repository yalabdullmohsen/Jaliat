/* v248: سياسة التخزين المحلي في «بوابة إنجاز» (نظير add248 في النظام الداخلي)
   - مفاتيح الجهاز (pc-lang, pc-push, pc-tl, pc-anc, pc-tg1/2, pc-s): بلا بيانات شخصية؛ pc-s رمز الجلسة ويُمسح بالخروج.
   - مفاتيح المنسق: pc-u:<بصمة المنسق>:<الاسم>؛ البصمة = تجزئة (الجالية|الاسم|الدور) فلا يرى منسق مسودات غيره على الجهاز نفسه.
     إعدادات (la, sl, sm, sk, seen) تبقى لصاحبها، ومسودات وكاش (draft-*, sr:*, src:*, tus:*) تنتهي بعد 3 أيام وتُمسح بالخروج.
   - لا رقم مدني ولا هاتف ولا بريد ولا ملفات في أي مسودة، ولا يُحفظ الرقم المدني للدخول (pc-civ ممنوع ويُحذف).
   - pc-I (نسخة البيانات للعمل دون اتصال) بلا هاتف ولا بريد ولا رقم مدني، وتُمسح بالخروج.
   - الدخول بمنسق مختلف على الجهاز نفسه يمسح كل مفاتيح المنسق السابق. */
var PLS = (() => {
  const P = "pc-", U = "pc-u:", OWN = "pc-own", TTL = 3 * 864e5;
  const DEV = /^(lang|push|tl|anc|tg1|tg2|s|I)$/, BAN = /^(civ|civil|phone|mail|email)$/, TMP = /^(draft-|sr:|src:|tus:)/, PREF = /^(la|sl|sm|sk|seen)$/;
  const AR = s => String(s == null ? "" : s).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
  const BADK = /^(civ|civil|cid|nid|phone|phones|mobile|tel|mail|email|iban|bank|pin|pass|password|files?|media|blob|attach\w*|uploads?|amount|salary)$/i;
  function badValue(v){ const s = AR(v).replace(/\s/g, ""); if (!s) return false;
    return /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/i.test(s) || /^[1-3]\d{11}$/.test(s) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim()) || /^(\+?965|00965)?[2569]\d{7}$/.test(s); }
  /* داخل النص الحر: تُستبدل الأرقام المدنية والآيبانات والهواتف والبريد بـ ••• */
  const RED = [/\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/gi, /[^\s@]+@[^\s@]+\.[^\s@]+/g, /(^|\D)[1-3]\d{11}(?!\d)/g, /(^|[^\d+])(?:\+?965|00965)?[2569]\d{7}(?!\d)/g]; /* v342: بلا lookbehind (يكسر iOS أقدم من 16.4)؛ البادئة تُعاد كما هي */
  function redact(v){ if (typeof v !== "string") return v; let a = AR(v), hit = false; for (const r of RED) a = a.replace(r, (m, p) => { hit = true; return (typeof p === "string" ? p : "") + "•••"; }); return hit ? a : v; }
  function scrub(x, d){ d = d || 0; if (d > 6) return undefined;
    if (Array.isArray(x)) return x.map(y => scrub(y, d + 1)).filter(y => y !== undefined);
    if (x && typeof x === "object") { const o = {}; for (const [k, v] of Object.entries(x)) { if (BADK.test(k)) continue; const y = scrub(v, d + 1); if (y !== undefined) o[k] = y; } return o; }
    if (typeof x === "string" && badValue(x)) return undefined; return redact(x); }
  function hash(s){ let h = 2166136261; s = String(s || ""); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  const whoOf = I => I && I.ok !== false && (I.comm || (I.me && I.me.name)) ? hash((I.comm || "") + "|" + ((I.me && I.me.name) || "") + "|" + ((I.me && I.me.role) || "")) : "";
  const userKey = k => PREF.test(k) || TMP.test(k);
  /* خطة المسح (نقية): logout | switch | expire */
  function plan(keys, mode, who, get, now){ now = now || Date.now(); const out = [];
    for (const k of keys) { if (!k || !k.startsWith(P) || k === OWN || k === "pc-theme") continue; const m = /^pc-u:([^:]+):(.*)$/.exec(k), n = m ? m[2] : k.slice(P.length);
      if (mode === "expire") { if (m && TMP.test(n)) { let t = 0; try { t = +JSON.parse(get(k))._t || 0; } catch (_) { /* قيمة محفوظة تالفة: تبقى القيمة الافتراضية */ } if (!(now - t < TTL)) out.push(k); } continue; }
      if (BAN.test(n)) { out.push(k); continue; }
      if (mode === "logout") { if (n === "I" || n === "s" || TMP.test(n)) out.push(k); continue; }
      if (mode === "switch") { if (m ? m[1] !== who : (userKey(n) || n === "I")) out.push(k); } }
    return out; }
  /* مخزن البوابة فوق localStorage: نفس واجهة LS القديمة { g(k), s(k, v) } */
  function make(ls){
    const raw = { g: k => { try { return ls.getItem(k); } catch (_) { return null; } }, s: (k, v) => { try { v == null ? ls.removeItem(k) : ls.setItem(k, v); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } },
      keys: () => { const a = []; try { for (let i = 0; i < ls.length; i++) a.push(ls.key(i)); } catch (_) { /* التخزين المحلي غير متاح (تصفح خاص أو ممتلئ): لا أثر على البيانات */ } return a; } };
    let who = "";
    const drop = ks => ks.forEach(k => raw.s(k, null));
    const S = {
      g(k){ if (BAN.test(k)) return ""; if (DEV.test(k) || !userKey(k)) return raw.g(P + k) || "";
        if (!who) return ""; const K = U + who + ":" + k; let v = raw.g(K);
        if (v == null && raw.g(OWN) === who && raw.g(P + k) != null) { const lv = raw.g(P + k); raw.s(P + k, null); S.s(k, lv); v = raw.g(K); }   /* تبنّي القديم لنفس المنسق */
        if (v == null) return "";
        if (TMP.test(k)) { try { const x = JSON.parse(v); if (!x || !(Date.now() - (+x._t || 0) < TTL)) { raw.s(K, null); return ""; } return x.v || ""; } catch (_) { return ""; } }
        return v; },
      s(k, v){ if (BAN.test(k)) { raw.s(P + k, null); return; }
        if (DEV.test(k) || !userKey(k)) { if (k === "I" && v) { try { const o = JSON.parse(v); if (o && o.I && o.I.me) o.I.me = scrub(o.I.me) || {}; v = JSON.stringify(o); } catch (_) { /* قيمة محفوظة تالفة: تبقى القيمة الافتراضية */ } } v ? raw.s(P + k, v) : raw.s(P + k, null); return; }
        if (!who) return; const K = U + who + ":" + k; if (!v) { raw.s(K, null); return; }
        if (TMP.test(k)) { let o = v; if (/^(draft-|sr:)/.test(k)) { try { o = JSON.stringify(scrub(JSON.parse(v))); } catch (_) { return; } } raw.s(K, JSON.stringify({ _t: Date.now(), v: o })); return; }
        raw.s(K, v); },
      /* بعد معرفة المنسق (portal_me) */
      who(I){ const w = whoOf(I); if (!w) return ""; const o = raw.g(OWN); if (o && o !== w) drop(plan(raw.keys(), "switch", w)); raw.s(OWN, w); who = w; drop(plan(raw.keys(), "expire", w, raw.g)); return w; },
      out(){ drop(plan(raw.keys(), "logout", who)); who = ""; },
      id: () => who };
    drop(plan(raw.keys(), "expire", "", raw.g)); raw.s(P + "civ", null);
    return S; }
  return { plan, make, scrub, redact, badValue, hash, whoOf, TTL };
})();
if (typeof module !== "undefined") module.exports = PLS;
