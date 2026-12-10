/* SEC-08 (v253): ماسح ثابت لقوالب HTML في الواجهة.
   يقرأ كل قالب نصي (template literal) فيه وسم HTML، ويصنّف كل إدراج ${...} داخله:
   آمن إن مرّ بـ esc() أو دالة آمنة معروفة، أو كان رقمًا/ثابتًا/قالبًا متداخلًا (يُفحص بدوره)، أو تفرّعًا كل فروعه آمنة.
   ما عدا ذلك «غير مُثبت»: إما أن يُصلح بـ esc() أو يُدرج في tools/tests/xss-allow.json مع فئة موثقة.
   محلل خفيف بلا مكتبات (يكفي لمصدر هذا المشروع): نصوص، تعليقات، تعابير نمطية، قوالب متداخلة. */
"use strict";
const fs = require("fs"), path = require("path");

/* يستخرج القوالب: [{ start, parts:[نص ثابت...], exprs:[{src, at}] }] */
function templates(src){
  const out = []; let i = 0, prev = "";  /* prev: آخر رمز مهم لتمييز / القسمة من التعبير النمطي */
  const isRegexCtx = () => prev === "" || /[(,=:[!&|?{};+\-*%<>~^]$/.test(prev) || /\b(return|typeof|case|do|else|in|of|void|yield|await|delete|throw|new)$/.test(prev);
  function skipStr(q){ i++; while (i < src.length && src[i] !== q) { if (src[i] === "\\") i++; i++; } i++; }
  function skipRegex(){ i++; let cls = false; while (i < src.length) { const c = src[i]; if (c === "\\") { i += 2; continue; } if (c === "[") cls = true; else if (c === "]") cls = false; else if (c === "/" && !cls) break; else if (c === "\n") return; i++; } i++; while (/[a-z]/i.test(src[i] || "")) i++; }
  /* يقرأ قالبًا يبدأ عند ` ويعيد كائنه؛ التعابير المتداخلة تُقرأ بالمحلل نفسه */
  function readTpl(){
    const t = { start:i, parts:[], exprs:[] }; i++; let buf = "";
    while (i < src.length) {
      const c = src[i];
      if (c === "\\") { buf += src[i] + (src[i + 1] || ""); i += 2; continue; }
      if (c === "`") { i++; break; }
      if (c === "$" && src[i + 1] === "{") {
        t.parts.push(buf); buf = ""; i += 2; const s0 = i; let depth = 1; const savePrev = prev; prev = "{";
        while (i < src.length && depth) {
          const d = src[i];
          if (d === "`") { out.push(readTpl()); prev = "x"; continue; }
          if (d === '"' || d === "'") { skipStr(d); prev = "x"; continue; }
          if (d === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
          if (d === "/" && src[i + 1] === "*") { i = src.indexOf("*/", i + 2) + 2; continue; }
          if (d === "/" && isRegexCtx()) { skipRegex(); prev = "x"; continue; }
          if (d === "{") depth++; else if (d === "}") { depth--; if (!depth) break; }
          if (!/\s/.test(d)) prev = /[\w$]/.test(d) ? (/[\w$]/.test(prev.slice(-1)) ? prev + d : d) : d;
          i++;
        }
        t.exprs.push({ src:src.slice(s0, i), at:s0 }); i++; prev = savePrev; continue;
      }
      buf += c; i++;
    }
    t.parts.push(buf); return t;
  }
  while (i < src.length) {
    const c = src[i];
    if (c === "`") { out.push(readTpl()); prev = "x"; continue; }
    if (c === '"' || c === "'") { skipStr(c); prev = "x"; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") { const e = src.indexOf("*/", i + 2); i = e < 0 ? src.length : e + 2; continue; }
    if (c === "/" && isRegexCtx()) { skipRegex(); prev = "x"; continue; }
    if (!/\s/.test(c)) prev = /[\w$]/.test(c) ? (/[\w$]/.test(prev.slice(-1)) ? prev + c : c) : c;
    i++;
  }
  return out;
}

/* دوال تُرجع نصًا آمنًا (تهريب أو أرقام أو وسوم ثابتة من داخل النظام) */
const SAFE_FN = ["esc", "escA", "escH", "ei", "icon", "kd", "arCount", "fmt", "fmtD", "fmtDate", "dShort", "num", "pct", "nf", "Number", "Math\\.\\w+", "encodeURIComponent",
  "monLabel", "rhK", "hijri", "hj", "ago", "timeAgo", "relTime", "dur", "chip", "badge", "svgIcon", "spark", "bar", "pill", "ibMask", "isoOf", "dayName", "arNum", "toAr", "plural",
  "fmtTime", "kwClock", "axColor", "axLabel", "cpmEsc", "crNum", "crBytes", "arAgo", "arAgoDays", "arNoun", "arAgree", "arSpan", "JSON\\.stringify", "String\\(\\s*\\+", "parseInt", "parseFloat"];
const SAFE_FN_RE = new RegExp(`^(?:${SAFE_FN.join("|")})\\s*\\(`);

/* يقسم على مستوى الأعلى (خارج الأقواس والنصوص) */
function splitTop(e, ops){
  const parts = []; let d = 0, s = 0, q = null;
  for (let i = 0; i < e.length; i++) {
    const c = e[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if ("([{".includes(c)) d++; else if (")]}".includes(c)) d--;
    else if (!d) for (const op of ops) if (e.startsWith(op, i)) { parts.push(e.slice(s, i)); s = i + op.length; i += op.length - 1; break; }
  }
  parts.push(e.slice(s)); return parts.map(x => x.trim());
}
function balanced(e){ let d = 0; for (const c of e) { if ("([{".includes(c)) d++; else if (")]}".includes(c)) { d--; if (d < 0) return false; } } return d === 0; }

/* أسماء خصائص/متغيرات رقمية أو ثابتة بطبيعتها */
const NUMERIC_NAME = /^(?:i|j|k|n|x|y|z|w|h|ix|idx|cnt|count|total|sum|len|size|pct|rate|days|mins|hours|sec|ms|age|score|width|height|top|left|right|bottom|step|page|pages|tot|max|min|avg|done|due|late|open|lvl|level|rank|year|month|day|ym|v)$/i;
function safeExpr(e){
  e = e.trim(); if (!e) return true;
  while (e.startsWith("(") && e.endsWith(")") && balanced(e.slice(1, -1))) e = e.slice(1, -1).trim();
  if (/^[-+]?\d[\d.e_]*$/.test(e)) return true;                                    /* رقم */
  if (/^"(?:[^"\\]|\\.)*"$|^'(?:[^'\\]|\\.)*'$/.test(e)) return true;              /* نص ثابت */
  if (e.startsWith("`") && e.endsWith("`")) return true;                            /* قالب متداخل: يُفحص بنفسه */
  if (/^(?:true|false|null|undefined)$/.test(e)) return true;
  const tq = topTernary(e); if (tq) return safeExpr(tq[1]) && safeExpr(tq[2]);          /* شرط ? أ : ب: الفرعان */
  const or = splitTop(e, ["||", "??"]); if (or.length > 1) return or.every(safeExpr);
  const and = splitTop(e, ["&&"]); if (and.length > 1) return safeExpr(and[and.length - 1]);
  const ar = splitTop(e, [" + ", " - ", " * ", " / ", " % "]); if (ar.length > 1) return ar.every(safeExpr);
  if (/^[-+!~]/.test(e) && !e.startsWith("++")) return /^!/.test(e) ? true : true;  /* +x و-x و!x: رقم أو منطقي */
  if (/^typeof\b/.test(e)) return true;
  if (SAFE_FN_RE.test(e) && balanced(e)) { const m = e.match(SAFE_FN_RE)[0]; const close = matchParen(e, m.length - 1); if (close === e.length - 1) return true; return safeTail(e.slice(close + 1)); }
  if (/\.(?:map|flatMap)\s*\(/.test(e) && /\.join\(\s*(?:"[^"<]*"|'[^'<]*')?\s*\)$/.test(e)) return true;   /* القائمة: عناصرها قوالب تُفحص بنفسها */
  if (/\.(?:length|size|toFixed\([^)]*\)|toLocaleString\([^)]*\)|getFullYear\(\)|getMonth\(\)|getDate\(\)|getHours\(\)|getMinutes\(\)|getDay\(\)|getTime\(\))$/.test(e)) return true;
  if (/^[A-Z][A-Z0-9_]*(?:\.[A-Z0-9_]+)*$/.test(e)) return true;
  if (/^[A-Z][A-Z0-9_]*(?:\??\.?\[[^\]]+\]|\??\.[\w$]+)+$/.test(e) && balanced(e)) return true;      /* قيمة من جدول ثوابت: TK[x]، WQK[k]?.[1] */                     /* ثابت بأحرف كبيرة */
  if (/^(?:[\w$]+\??\.)*(?:id|[a-z]+_id|[a-z]+Id|uid|pid|cid)$/.test(e)) return true;          /* معرّفات قاعدة البيانات (رقم أو uuid أو رقم مدني) */
  if (/^[\w$]+(?:\.[\w$]+)*$/.test(e)) { const last = e.split(".").pop(); if (NUMERIC_NAME.test(last)) return true; }
  if (/^\+?\(?[\w$.]+\s*[<>=!]=?=?\s*[\w$."']+\)?$/.test(e)) return true;            /* مقارنة: منطقي */
  return false;
}
/* يعثر على أول ? في المستوى الأعلى و: المقابلة لها (مع التداخل) */
function topTernary(e){ let d = 0, q = null, qi = -1, nest = 0;
  for (let i = 0; i < e.length; i++) { const c = e[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if ("([{".includes(c)) d++; else if (")]}".includes(c)) d--;
    else if (!d && c === "?" && e[i + 1] !== "." && e[i + 1] !== "?" && e[i - 1] !== "?") { if (qi < 0) qi = i; else nest++; }
    else if (!d && c === ":" && qi >= 0) { if (nest) nest--; else return [e.slice(0, qi), e.slice(qi + 1, i), e.slice(i + 1)]; } }
  return null; }
function matchParen(e, at){ let d = 0, q = null; for (let i = at; i < e.length; i++) { const c = e[i]; if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; } if (c === '"' || c === "'" || c === "`") { q = c; continue; } if (c === "(") d++; else if (c === ")") { d--; if (!d) return i; } } return -1; }
function safeTail(t){ return /^(?:\.(?:toFixed|toLocaleString|padStart|padEnd|trim|toUpperCase|toLowerCase|replace|slice|substring)\([^()]*\))*$/.test(t.trim()); }

/* قالب فيه وسم HTML؟ */
const isHtml = t => /<[a-zA-Z/!]/.test(t.parts.join("\u0000"));
/* الإدراج في موضع سمة href/src/style/on* أو اسم وسم يحتاج حذرًا إضافيًا لكنه هنا يُعامل بالقاعدة نفسها */

function scanSource(src){
  const bad = [];
  for (const t of templates(src)) {
    if (!isHtml(t)) continue;
    for (const x of t.exprs) if (!safeExpr(x.src)) bad.push({ expr:x.src.replace(/\s+/g, " ").trim(), line:src.slice(0, x.at).split("\n").length });
  }
  return bad;
}
const ROOT = path.join(__dirname, "../..");
function sourceFiles(){
  const M = path.join(ROOT, "src/modules");
  return [...fs.readdirSync(M).filter(f => /\.js$/.test(f)).map(f => "src/modules/" + f), "src/base/index.html",
    ...fs.readdirSync(ROOT).filter(f => /^portal.*\.js$/.test(f))];
}
function scanAll(){ const R = {}; for (const f of sourceFiles()) { let s = fs.readFileSync(path.join(ROOT, f), "utf8");
  if (f.endsWith(".html")) s = [...s.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).join("\n;\n");
  const b = scanSource(s); if (b.length) R[f] = b; } return R; }
/* القائمة الموثقة: tools/tests/xss-allow.json { ملف: { تعبير: عدد } } */
const ALLOW_PATH = path.join(__dirname, "xss-allow.json");
function diffAllow(R, A){ const out = [];
  for (const [f, L] of Object.entries(R)) { const cnt = {}; for (const b of L) cnt[b.expr] = (cnt[b.expr] || 0) + 1;
    for (const [e, n] of Object.entries(cnt)) { const ok = (A.files[f] || {})[e] || 0; if (n > ok) out.push(`${f}: \${${e}} (${n} > ${ok})`); } }
  return out; }
module.exports = { diffAllow, ALLOW_PATH, templates, safeExpr, scanSource, scanAll, sourceFiles };
if (require.main === module && process.argv[2] === "--write-allow") { const R = scanAll(), A = JSON.parse(fs.readFileSync(ALLOW_PATH, "utf8")); A.files = {};
  for (const [f, L] of Object.entries(R)) { const c = {}; for (const b of L) c[b.expr] = (c[b.expr] || 0) + 1; A.files[f] = Object.fromEntries(Object.entries(c).sort()); }
  fs.writeFileSync(ALLOW_PATH, JSON.stringify(A, null, 1) + "\n"); console.log("written", Object.values(R).reduce((s, L) => s + L.length, 0)); }
else if (require.main === module) { const R = scanAll(); let n = 0; for (const [f, L] of Object.entries(R)) { n += L.length; if (process.argv[2] === "-v") for (const b of L) console.log(`${f}:${b.line}  ${b.expr}`); } console.log("total", n, "files", Object.keys(R).length); }
