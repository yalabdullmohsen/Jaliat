// D-01: يقسّم السكربت المصغّر إلى نواة (app.js) وبقية (app-more.js). لا يتغيّر ترتيب التشغيل ولا التغليف:
// كل تعريف يبقى في مكانه، ويُنقل جسم الدالة وحده إن كانت بصمتها في src/cold.txt (لم تُنفَّذ في إقلاع أي دور) ولا تقرأ متغيرًا محليًا من دالة تحيط بها.
// الدالة الجديدة أو المعدَّلة بصمتها غير مسجَّلة فتبقى في النواة. تحديث القائمة: node tools/perf/cold.js
const crypto = require("crypto"), path = require("path");
const NPM = process.env.ESBUILD_PATH ? path.dirname(process.env.ESBUILD_PATH) : "/opt/npm-tools/node_modules";
const acorn = require(path.join(NPM, "acorn"));
const MIN = 60;   /* أصغر من هذا: البديل يساويه حجمًا */
const isFn = n => n.type === "FunctionDeclaration" || n.type === "FunctionExpression" || n.type === "ArrowFunctionExpression";
const kids = n => { const o = []; for (const k in n) { if (k === "type" || k === "start" || k === "end") continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && x.type && o.push(x)); else if (v && typeof v.type === "string") o.push(v); } return o; };
function names(p, out) { if (!p) return; switch (p.type) { case "Identifier": out.add(p.name); break; case "ObjectPattern": p.properties.forEach(x => names(x.type === "RestElement" ? x.argument : x.value, out)); break; case "ArrayPattern": p.elements.forEach(x => names(x, out)); break; case "RestElement": names(p.argument, out); break; case "AssignmentPattern": names(p.left, out); } }
/* أسماء النطاق: var والدوال لكل الدالة، وlet/const/class للكتلة. الزيادة هنا آمنة (تمنع نقلًا)، والنقص لا يجوز */
function declared(node) {
  const s = new Set();
  if (isFn(node)) { node.params.forEach(p => names(p, s)); if (node.id) s.add(node.id.name); if (node.type !== "ArrowFunctionExpression") s.add("arguments"); }
  const fn = isFn(node);
  (function w(n, top) {
    if (n !== node && isFn(n)) { if (n.type === "FunctionDeclaration") s.add(n.id.name); return; }
    if (n.type === "ClassDeclaration" && (fn || top)) s.add(n.id.name);
    if (n.type === "VariableDeclaration") n.declarations.forEach(d => names(d.id, s));
    if (n.type === "CatchClause") names(n.param, s);
    kids(n).forEach(c => w(c, false));
  })(node, true);
  return s;
}
const SCOPE = /^(BlockStatement|For(In|Of)?Statement|CatchClause|SwitchStatement|ClassExpression|ClassDeclaration|StaticBlock)$/;
/* الأسماء الحرة لدالة + هل تستعمل this/super/new.target الخارجي */
function free(root) {
  const out = new Set(), local = []; let outer = false;
  (function w(n, scopes, arrowOnly, parent, key) {
    if (n.type === "Identifier") { if (scopes.some(s => s.has(n.name))) local.push(n); else out.add(n.name); return; }
    if ((n.type === "ThisExpression" || n.type === "MetaProperty") && arrowOnly) outer = true;
    if (n.type === "Super") outer = true;
    let sc = scopes, ao = arrowOnly;
    if (isFn(n)) { sc = [...scopes, fnNames(n)]; if (n.type !== "ArrowFunctionExpression") ao = false; }
    else if (SCOPE.test(n.type)) { const d = blockNames(n); if (d.size) sc = [...scopes, d]; }
    if (n.type === "MemberExpression") { w(n.object, sc, ao); if (n.computed) w(n.property, sc, ao); return; }
    if (n.type === "Property" || n.type === "PropertyDefinition" || n.type === "MethodDefinition") { if (n.computed) w(n.key, sc, ao); if (n.value) w(n.value, sc, ao); return; }
    if (n.type === "LabeledStatement") { w(n.body, sc, ao); return; }
    if (n.type === "BreakStatement" || n.type === "ContinueStatement") return;
    kids(n).forEach(c => w(c, sc, ao));
  })(root, [], true);
  return { names: out, outer, local };
}
/* let/const/class/function المباشرة للكتلة فقط: دقيقة، فلا يُحسب اسم خارجي داخليًا */
function blockNames(n) {
  const s = new Set(), take = d => { if (!d) return; if (d.type === "VariableDeclaration" && d.kind !== "var") d.declarations.forEach(x => names(x.id, s)); if (d.type === "FunctionDeclaration" || d.type === "ClassDeclaration") s.add(d.id.name); };
  if (n.type === "BlockStatement" || n.type === "StaticBlock") n.body.forEach(take);
  if (n.type === "ForStatement") take(n.init); if (n.type === "ForInStatement" || n.type === "ForOfStatement") take(n.left);
  if (n.type === "CatchClause") names(n.param, s); if (n.type === "SwitchStatement") n.cases.forEach(c => c.consequent.forEach(take)); if (/^Class/.test(n.type) && n.id) s.add(n.id.name);
  return s;
}
/* نطاق الدالة الدقيق عند حساب الأسماء الحرة: المعاملات وvar المرفوعة وحدها (أسماء الكتل في blockNames)؛ الزيادة هنا تُخفي متغيرًا خارجيًا */
function fnNames(f) {
  const s = new Set(); f.params.forEach(p => names(p, s));
  if (f.type === "FunctionExpression" && f.id) s.add(f.id.name);
  if (f.type !== "ArrowFunctionExpression") s.add("arguments");
  (function w(n) { if (isFn(n)) return; if (n.type === "VariableDeclaration" && n.kind === "var") n.declarations.forEach(d => names(d.id, s)); kids(n).forEach(w); })(f.body);
  return s;
}
/* مفتاح القائمة لا يعتمد على الأسماء المحلية المختصرة: esbuild يعيد توزيعها كلها مع أي تعديل في أي وحدة */
const key = (code, n, local) => { let o = "", at = n.start; for (const l of [...new Set(local)].sort((a, b) => a.start - b.start)) { if (l.start < at) continue; o += code.slice(at, l.start) + "_"; at = l.end; } return id(o + code.slice(at, n.end)); };
const id = src => crypto.createHash("sha256").update(src).digest("base64").replace(/[+/=]/g, "").slice(0, 7);
/* كل دالة قابلة للنقل: {start,end,id,...}؛ enclosing = أسماء كل النطاقات المحيطة */
function candidates(code) {
  const ast = acorn.parse(code, { ecmaVersion: 2022, sourceType: "script" }), out = [];
  (function w(n, encl, inClass, kind) {
    if (isFn(n)) {
      const f = free(n), blocked = f.outer || inClass || [...f.names].some(x => encl.some(s => s.has(x))) || (n.type === "ArrowFunctionExpression" && encl.length && f.names.has("arguments"));
      out.push({ node: n, method: kind === "method", ok: !blocked && kind !== "accessor", key: key(code, n, f.local) });
      const e2 = [...encl, declared(n)];
      kids(n).forEach(c => w(c, e2, false)); return;
    }
    let e2 = encl; if (SCOPE.test(n.type)) { const d = blockNames(n); if (d.size) e2 = [...encl, d]; }
    if (n.type === "Property") { if (n.computed) w(n.key, e2, inClass); w(n.value, e2, inClass, n.method ? "method" : n.kind !== "init" ? "accessor" : ""); return; }
    kids(n).forEach(c => w(c, e2, inClass || /^Class/.test(n.type)));
  })(ast, [], false);
  return out;
}
/* يُحمَّل app-more.js مع تشغيل النواة. بدء الجلسة (start) ينتظره دائمًا ($P)، فلا تُطلب دالة قبل وصوله ولو كانت البيانات محفوظة على الجهاز.
   شاشة الدخول تظهر قبله في أول زيارة ($R)، وأي ضغطة عليها تُحفظ وتُنفَّذ عند وصوله. بلا eval (سياسة CSP). تعذّر الملف يُظهر رسالة وإعادة محاولة.
   v680: من تأخر ملفه 7 ثوانٍ يُطلب ثانية من الشبكة مباشرة، وبعد 20 ثانية تظهر الرسالة، فلا انتظار بلا حد */
const LOADER = `const $C=Object.create(null),$U=document.currentScript?.dataset.more||"app-more.js";let $D=0;
function $M(){$D=0;return new Promise(r=>{let n=0;const no=()=>{if(!$D){$D=2;r(!1)}},go=()=>{const s=document.createElement("script");s.src=$U+(n++?"&r=1":"");s.async=!0;s.onload=()=>{$D=1;r(!0)};s.onerror=no;document.head.appendChild(s)};go();setTimeout(()=>{if(!$D)go()},7e3);setTimeout(no,2e4)})}
function $L(k){if($C[k])return $C[k];performance.mark("app-more:"+k);if($D)showStartupAssetError(void 0,()=>{$P=$M()});throw Error("app-more.js غير متاح")}
let $P=$M(),$R=navigator.serviceWorker?.controller?$P:null;
for(const t of["click","submit"])addEventListener(t,e=>{if($D||!e.isTrusted)return;e.preventDefault();e.stopImmediatePropagation();const x=e.target,b=e.submitter;$P.then(()=>t==="submit"?x.requestSubmit(b||void 0):(x.closest?.("button,a,label,summary,input")||x).click?.())},!0);
`;
function split(code, cold) {
  const list = candidates(code).filter(c => c.ok && cold.has(c.key) && c.node.end - c.node.start >= MIN).sort((a, b) => a.node.start - b.node.start || b.node.end - a.node.end);
  let core = "", at = 0; const more = new Map();
  for (const { node: n, method } of list) {
    if (n.start < at) continue;   /* داخل دالة نُقلت كاملة */
    const src = code.slice(n.start, n.end), k = id((method ? "m" : n.type[0]) + src), pn = Array.from({ length: Math.max(0, n.params.findIndex(p => p.type !== "Identifier") < 0 ? n.params.length : n.params.findIndex(p => p.type !== "Identifier")) }, (_, i) => "a" + i).join(",");
    core += code.slice(at, n.start); at = n.end;
    const call = `return $L("${k}").apply(this,arguments)`;
    if (n.type === "ArrowFunctionExpression") core += `(...a)=>$L("${k}")(...a)`;
    else if (method) core += `(${pn}){${call}}`;
    else core += `function${n.id ? " " + n.id.name : ""}(${pn}){${call}}`;
    /* التعريف المسمّى يُنقل بلا اسمه: نداؤه لنفسه يجب أن يصل إلى آخر طبقة غلّفته لا إلى جسمه الأصلي */
    const anon = n.type === "FunctionDeclaration" ? (n.async ? "async " : "") + "function" + (n.generator ? "*" : "") + src.slice(src.indexOf("(")) : src;
    const body = method ? `${n.async ? "async " : ""}function${n.generator ? "*" : ""}${src}` : anon;
    if (more.has(k) && more.get(k) !== body) throw new Error("تصادم بصمة في التقسيم: " + k);
    more.set(k, body);
  }
  core += code.slice(at);
  if (!core.startsWith('"use strict";')) throw new Error("بداية app.js غير متوقعة");
  core = '"use strict";' + LOADER + core.slice(13);
  return { core, more: '"use strict";Object.assign($C,{\n' + [...more].map(([k, v]) => `"${k}":${v}`).join(",\n") + "\n});\n", moved: more.size };
}
module.exports = { candidates, split, MIN };
