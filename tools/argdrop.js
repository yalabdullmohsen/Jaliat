/* غلاف يُسقط وسيطًا: دالة أعيد تعريفها وتستدعي نسختها السابقة بوسائط أقل مما تقبله، ويوجد في النظام من يمرّر ذلك الوسيط.
   العطل صامت (v205–v695: «نسخ كنشاط جديد» يفتح نموذجًا فارغًا). node tools/argdrop.js يعرضها، والاختبار tools/tests/argdrop.test.js يمنع عودتها. */
const fs = require("node:fs"), path = require("node:path"), ROOT = path.join(__dirname, ".."), M = path.join(ROOT, "src/modules");
const req = n => { try { return require(n); } catch (_) { return require(path.join(process.env.NPM_TOOLS || "/opt/npm-tools", "node_modules", n)); } };
const acorn = req("acorn"), walk = req("acorn-walk"), num = f => +(/^add(\d*)\./.exec(f) || [])[1] || 0;
function scan(files){ const F = files || [["base", [...fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8").matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0]],
    ...fs.readdirSync(M).filter(f => /^add\d*\.js$/.test(f)).sort((a, b) => num(a) - num(b)).map(f => [f, fs.readFileSync(path.join(M, f), "utf8")])];
  const defs = new Map(), calls = new Map(), saved = new Map(), out = [], add = (n, d) => { if (!defs.has(n)) defs.set(n, []); defs.get(n).push(d); };
  const arity = fn => fn.params.some(p => p.type === "RestElement") ? 99 : fn.params.length;
  for (const [f, src] of F) { const ast = acorn.parse(src, { ecmaVersion:"latest", allowReturnOutsideFunction:true, allowAwaitOutsideFunction:true });
    walk.full(ast, n => {
      if (n.type === "FunctionDeclaration" && n.id) add(n.id.name, { f, fn:n, n:arity(n), decl:true });
      if (n.type === "VariableDeclarator" && n.init?.type === "Identifier" && n.id.type === "Identifier") saved.set(f + ":" + n.id.name, n.init.name);
      if (n.type === "AssignmentExpression" && n.left.type === "Identifier" && /Function/.test(n.right.type)) add(n.left.name, { f, fn:n.right, n:arity(n.right), at:n.start });
      if (n.type === "CallExpression" && n.callee.type === "Identifier") { const k = n.callee.name, c = n.arguments.some(a => a.type === "SpreadElement") ? 0 : n.arguments.length; calls.set(k, Math.max(calls.get(k) || 0, c)); } }); }
  for (const [name, L] of defs) for (let i = 1; i < L.length; i++) { const d = L[i]; if (d.decl) continue; const accept = Math.max(...L.slice(0, i).map(x => x.n)), used = Math.min(accept, calls.get(name) || 0);
    walk.full(d.fn, n => { if (n.type !== "CallExpression" || n.callee.type !== "Identifier" || saved.get(d.f + ":" + n.callee.name) !== name || n.arguments.some(a => a.type === "SpreadElement")) return;
      if (n.arguments.length < used) out.push({ name, f:d.f, passed:n.arguments.length, need:used }); }); }
  return out; }
module.exports = { scan };
if (require.main === module) { const R = scan(); for (const r of R) console.log(`${r.name} ${r.f}: يمرّر ${r.passed} من ${r.need}`); console.log("المجموع", R.length); }
