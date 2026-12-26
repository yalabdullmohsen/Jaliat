/* تصريح تنسيق مغلوب دائمًا: قاعدة أخرى تنطبق كلما انطبقت قاعدته (محددها جزء من محدده، وفي السياق نفسه أو بلا شرط) وتغلبه بالإلزام أو الدقة أو الترتيب.
   يكمل csslayers (المحدد نفسه). node tools/cssdominated.js يعرضها و--fix يحذفها، والاختبار csslayers.test.js يمنع عودتها. */
const fs = require("node:fs"), path = require("node:path"), { rules, decls, only, blank, order, NEW } = require("./csslayers.js");
const split = (s, ch) => { const o = []; let d = 0, i = 0; for (let j = 0; j < s.length; j++) { const c = s[j]; if (c === "(" || c === "[") d++; else if (c === ")" || c === "]") d--; else if (!d && ch.test(c)) { o.push(s.slice(i, j)); i = j + 1; } } o.push(s.slice(i)); return o.map(x => x.trim()).filter(Boolean); };
const TOK = /::?[\w-]+(?:\((?:[^()]|\([^()]*\))*\))?|\.[\w-]+|#[\w-]+|\[[^\]]*\]|^[a-z][\w-]*|\*/gi;
const comp = c => { const t = c.match(TOK) || []; return t.join("") === c ? t : null; };
const spec = s => { let a = 0, b = 0, c = 0; const go = x => { for (const t of x.match(/::?[\w-]+(?:\((?:[^()]|\([^()]*\))*\))?|\.[\w-]+|#[\w-]+|\[[^\]]*\]|(?<![\w-])[a-z][\w-]*/gi) || []) { if (/^:where/.test(t)) continue; const m = t.match(/^:(is|not|has)\((.*)\)$/); if (m) { let B = [0, 0, 0]; for (const y of split(m[2], /,/)) { const z = spec(y); if (cmp(z, B) > 0) B = z; } a += B[0]; b += B[1]; c += B[2]; } else if (t[0] === "#") a++; else if (t.startsWith("::") || /^:(before|after)$/.test(t)) c++; else if (/^[.:[]/.test(t)) b++; else c++; } }; go(s); return [a, b, c]; };
const cmp = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
const PARTS = ["padding", "margin", "background", "border", "overflow", "flex", "inset"];
const covers = (t, s) => t === s || (PARTS.includes(t) && s.startsWith(t + "-") && !(t === "border" && /radius|collapse|spacing|image/.test(s)) && !(t === "flex" && /direction|wrap|flow/.test(s)) && s !== "overflow-wrap" && s !== "overflow-anchor");
const pe = c => c.filter(t => /^::|^:(before|after)$/.test(t)).join(), sub = (t, s) => t.every(q => s.includes(q));
/* سلسلة الآباء: null إن كان فيها شقيق (+ أو ~) أو صيغة لا تُقرأ */
const chain = s => { if (/[+~]/.test(s.replace(/\[[^\]]*\]|\([^()]*\)/g, ""))) return null; const c = split(s, /[\s>]/).map(comp); return c.every(Boolean) ? c : null; };
const inside = (T, S, child) => { if (pe(T.at(-1)) !== pe(S.at(-1)) || !sub(T.at(-1), S.at(-1))) return false; if (child) return T.length === S.length && T.every((c, i) => sub(c, S[i])); let j = S.length - 2; for (let i = T.length - 2; i >= 0; i--) { while (j >= 0 && !sub(T[i], S[j])) j--; if (j-- < 0) return false; } return true; };
const beats = (t, d, x) => t.imp !== d.imp ? t.imp : (cmp(t.sp, x.sp) || t.n - x.n || t.a - d.a) > 0;
function scan(files){ const R = (files || order()).flatMap(([f, s]) => rules(blank(only(f, s)), 0, "", f, [])), T = new Map();
  R.forEach((r, n) => { r.n = n; r.D = decls(r); r.ctx = r.k.slice(0, r.k.lastIndexOf("|") + 1); r.S = split(r.k.slice(r.ctx.length), /,/).map(s => ({ s, c:chain(s), sp:spec(s), child:/>/.test(s), n })); });
  /* الغالب: لا يُقبل ما قد لا يفهمه جهاز قديم (قيمة حديثة، أو قائمة فيها محدد غير معتاد يُسقط القاعدة كلها) */
  for (const r of R) if (r.S.every(x => x.c && !/::-|:has\(|:is\(|:where\(|:not\([^)]*,/.test(x.s))) for (const x of r.S) for (const d of r.D) if (!NEW.test(d.v)) { const k = d.n; (T.get(k) || T.set(k, []).get(k)).push({ ...x, ctx:r.ctx, imp:d.imp, a:d.a, d, v:d.v }); }
  const by = p => [p, ...PARTS.filter(q => covers(q, p) && q !== p)].flatMap(q => T.get(q) || []), dead = [];
  for (const r of R) { if (!r.S.every(x => x.c)) continue; for (const d of r.D) { if (d.n.startsWith("--")) continue; const L = by(d.n), W = r.S.map(x => L.find(t => t.d !== d && (!t.ctx || t.ctx === r.ctx) && beats(t, d, x) && inside(t.c, x.c, t.child && (x.child || t.c.length > 1) ? t.s.replace(/[^>\s]+/g, "") === x.s.replace(/[^>\s]+/g, "") || 0 : false) && (!t.child || t.s.replace(/\s*[^>\s]+\s*/g, "_") === x.s.replace(/\s*[^>\s]+\s*/g, "_"))));
      if (W.every(Boolean)) dead.push({ f:r.f, k:r.k, a:d.a, e:d.e, t:d.n + ":" + d.v, by:`${W[0].ctx}${W[0].s}{${d.n}:${W[0].v}}` }); } }
  return dead; }
module.exports = { scan };
if (require.main === module) { const D = scan(), fix = process.argv.includes("--fix"), M = path.join(__dirname, "../src/modules");
  if (fix) for (const [f, s0] of order()) { let s = s0; const L = D.filter(x => x.f === f).sort((a, b) => b.a - a.a); if (!L.length) continue; for (const d of L) s = s.slice(0, d.a) + s.slice(d.e); if (!f.endsWith(".html")) for (let p = ""; p !== s;) { p = s; s = s.replace(/(^|[}\n])[^{}@\/;]*\{\s*\}/g, "$1").replace(/@media[^{}]*\{\s*\}/g, ""); } fs.writeFileSync(path.join(M, f), s.replace(/\n{3,}/g, "\n\n")); }
  else D.slice(0, +process.argv[2] || 40).forEach(d => console.log(d.f, "|", d.k.slice(0, 100), "|", d.t.slice(0, 60), "⇐", d.by.slice(0, 110))); console.log("المجموع", D.length); }
