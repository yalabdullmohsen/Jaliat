/* الطبقات الميتة: دالة أعيد تعريفها كاملة في وحدة لاحقة ولا يحتفظ أحد بنسختها السابقة، فلا يمكن الوصول إليها بعد التحميل.
   node tools/deadlayers.js        يعرضها   |   --fix   يحذفها (ويبقي var الاسم إن كان التعريف الأول)
   الدليل لكل حذف: لا قراءة للاسم بين التعريفين (التقاط في متغير أو سجل) ولا استدعاء وقت التحميل. يحتاج acorn (من /opt/npm-tools). */
const fs = require("node:fs"), path = require("node:path"), ROOT = path.join(__dirname, ".."), M = path.join(ROOT, "src/modules");
const req = n => { try { return require(n); } catch (_) { return require(path.join(process.env.NPM_TOOLS || "/opt/npm-tools", "node_modules", n)); } };
const acorn = req("acorn"), walk = req("acorn-walk"), num = f => +(/^add(\d*)\./.exec(f) || [])[1] || 0;
const html = fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8"), base = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
const FILES = [{ f:"base", src:base }, ...fs.readdirSync(M).filter(f => /^add\d*\.js$/.test(f)).sort((a, b) => num(a) - num(b)).map(f => ({ f, src:fs.readFileSync(path.join(M, f), "utf8") }))];
const isFn = n => n && /FunctionExpression$/.test(n.type);
function scan(){ const defs = new Map(), reads = new Map(), add = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  FILES.forEach((F, i) => { let ast; try { ast = acorn.parse(F.src, { ecmaVersion:"latest", allowReturnOutsideFunction:true, allowAwaitOutsideFunction:true }); } catch (e) { F.bad = e.message; return; }
    const own = new Set(); for (const s of ast.body) { if (s.type === "FunctionDeclaration") { add(defs, s.id.name, { i, a:s.start, b:s.end, decl:true }); own.add(s.id); }
      else if (s.type === "ExpressionStatement" && s.expression.type === "AssignmentExpression" && s.expression.operator === "=" && s.expression.left.type === "Identifier" && isFn(s.expression.right)) { add(defs, s.expression.left.name, { i, a:s.start, b:s.end }); own.add(s.expression.left); } }
    walk.ancestor(ast, { Identifier(n, st, anc){ const p = anc[anc.length - 2]; if (own.has(n)) return; const inFn = anc.slice(0, -1).some(x => /Function/.test(x.type)), call = p && p.type === "CallExpression" && p.callee === n;
      if (call && inFn) return; add(reads, n.name, { i, a:n.start, inFn }); }, AssignmentExpression(n){ if (n.left.type === "Identifier" && !own.has(n.left)) add(reads, n.left.name, { i, a:n.left.start }); } }); });
  return { defs, reads }; }
const lt = (x, y) => x.i < y.i || x.i === y.i && x.a < y.a;
function dead(){ const { defs, reads } = scan(), out = []; for (const [n, L] of defs) for (let k = 0; k + 1 < L.length; k++) { const x = L[k], y = L[k + 1], z = x.decl && L.slice(k + 1).find(d => d.decl);
    /* تصريحان بالاسم نفسه في النص الواحد: يرفع المتصفح الأخير قبل أي تنفيذ، فالأول لا يُبلغ أبدًا */
    if (z) { out.push({ n, ...x, twin:true, f:FILES[x.i].f, to:FILES[z.i].f, size:x.b - x.a }); continue; }
    if (y.decl) continue;
    /* قراءة داخل دالة تُنفَّذ بعد التحميل ترى التعريف الأخير؛ القراءة وقت التحميل بين التعريفين وحدها تحتفظ بالسابق */
    if ((reads.get(n) || []).some(r => !r.inFn && lt(x, r) && lt(r, y)) || (reads.get(n) || []).some(r => r.inFn && r.i === x.i && r.a > x.a && r.a < x.b && false)) continue;
    out.push({ n, ...x, f:FILES[x.i].f, to:FILES[y.i].f, size:x.b - x.a }); } return out; }
function fix(L){ const by = new Map(); for (const d of L) { if (!by.has(d.i)) by.set(d.i, []); by.get(d.i).push(d); }
  for (const [i, D] of by) { let s = FILES[i].src; for (const d of D.sort((p, q) => q.a - p.a)) { s = s.slice(0, d.a) + (d.decl && !d.twin ? "var " + d.n + ";" : "") + s.slice(d.b); } const t = s.replace(/^[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n");
    if (FILES[i].f === "base") fs.writeFileSync(path.join(ROOT, "src/base/index.html"), html.split(FILES[i].src).join(t)); else fs.writeFileSync(path.join(M, FILES[i].f), t); } }
module.exports = { dead };
if (require.main === module) { const L = dead(); FILES.filter(F => F.bad).forEach(F => console.log("تعذّر تحليل", F.f, F.bad)); for (const d of L) console.log(d.n.padEnd(18), d.f.padEnd(12), "←", d.to.padEnd(12), d.size); console.log(`طبقات ميتة ${L.length}، ${L.reduce((s, d) => s + d.size, 0)} حرفًا`); if (process.argv.includes("--fix")) fix(L); }
