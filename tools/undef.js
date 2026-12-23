/* الأسماء غير المعرّفة في نظام الموظفين: اسم يُستعمل ولا تعريف له في أي وحدة ولا في المتصفح (عطل وقت التشغيل لا يكشفه البناء).
   node tools/undef.js   واختبار tools/tests/undef.test.js يمنع عودتها. */
const fs = require("node:fs"), path = require("node:path"), ROOT = path.join(__dirname, "..");
const lib = n => { for (const d of [process.env.ESBUILD_PATH && path.join(process.env.ESBUILD_PATH, "..", n), (process.env.NPM_TOOLS || "/tmp/eb") + "/node_modules/" + n, "/opt/npm-tools/node_modules/" + n, n]) if (d) try { return require(d); } catch (e) { if (e.code !== "MODULE_NOT_FOUND") throw e; } throw new Error(n + " غير مثبت"); };
/* واجهات المتصفح والمكتبات المحمّلة عند الحاجة */
const HOST = new Set(`window document navigator location history screen console performance localStorage sessionStorage indexedDB caches crypto fetch alert confirm prompt open close print matchMedia getComputedStyle requestAnimationFrame cancelAnimationFrame requestIdleCallback cancelIdleCallback
 setTimeout clearTimeout setInterval clearInterval queueMicrotask structuredClone atob btoa escape unescape encodeURIComponent decodeURIComponent encodeURI decodeURI parseInt parseFloat isNaN isFinite undefined NaN Infinity globalThis self arguments scrollTo scrollY scrollX innerWidth innerHeight devicePixelRatio event name isSecureContext addEventListener removeEventListener dispatchEvent postMessage getSelection visualViewport top parent frames opener
 Object Array String Number Boolean Symbol BigInt Math Date JSON RegExp Map Set WeakMap WeakSet WeakRef Promise Proxy Reflect Intl Error TypeError RangeError SyntaxError Function ArrayBuffer Uint8Array Uint8ClampedArray Uint16Array Uint32Array Int16Array Int32Array Float32Array Float64Array DataView AbortController AbortSignal
 Blob File FileReader FormData Headers Request Response URL URLSearchParams Image Audio Event CustomEvent ErrorEvent KeyboardEvent MouseEvent PointerEvent PromiseRejectionEvent DOMParser XMLSerializer Node Element HTMLElement HTMLInputElement HTMLSelectElement HTMLTextAreaElement NodeFilter CSS TextEncoder TextDecoder Notification BroadcastChannel MessageChannel Worker MutationObserver IntersectionObserver ResizeObserver PerformanceObserver ClipboardItem DOMException OffscreenCanvas createImageBitmap DecompressionStream CompressionStream ReadableStream WebSocket Path2D DataTransfer SpeechRecognition webkitSpeechRecognition SpeechSynthesisUtterance speechSynthesis MediaRecorder
 HTMLCanvasElement HTMLFormElement Option module
 XLSX Tesseract pdfjsLib msal supabase html2canvas QRCode L PDFLib qrcode $R $P $D UPCHK KWMAP CHANGELOG`.split(/\s+/));
function pat(p, out){ if (!p) return; if (p.type === "Identifier") out.push(p.name); else if (p.type === "ObjectPattern") p.properties.forEach(x => pat(x.value || x.argument, out)); else if (p.type === "ArrayPattern") p.elements.forEach(x => pat(x, out)); else if (p.type === "AssignmentPattern") pat(p.left, out); else if (p.type === "RestElement") pat(p.argument, out); }
function scan(code, where, A){ const T = A.parse(code, { ecmaVersion:"latest", locations:true, allowReturnOutsideFunction:true, allowAwaitOutsideFunction:true }), refs = [];
  const fnNode = n => /Function/.test(n.type);
  const decl = (n, S) => { (function v(x, top, blk){ if (!x || typeof x !== "object") return; if (Array.isArray(x)) return x.forEach(y => v(y, top, blk));
      if (x.type === "FunctionDeclaration" || x.type === "ClassDeclaration") { if (x.id) S.add(x.id.name); return; } if (fnNode(x) || x.type === "ClassExpression") return;
      if (x.type === "VariableDeclaration" && (x.kind === "var" || !blk)) x.declarations.forEach(d => { const o = []; pat(d.id, o); o.forEach(i => S.add(i)); });
      const inner = blk || (x !== top && /^(BlockStatement|For\w*Statement|SwitchStatement)$/.test(x.type)); for (const k in x) if (k !== "loc" && x[k] && typeof x[k] === "object") v(x[k], top, inner); })(n, n, false); };
  (function v(n, C, par, key){ if (!n || typeof n !== "object") return; if (Array.isArray(n)) return n.forEach(x => v(x, C, par, key)); if (!n.type) return;
    if (n.type === "Identifier") { if (!C.some(s => s.has(n.name))) refs.push({ n:n.name, l:n.loc.start.line, soft:par.type === "UnaryExpression" && par.operator === "typeof" }); return; }
    if (n.type === "MemberExpression") { v(n.object, C, n); if (n.computed) v(n.property, C, n); return; }
    if (n.type === "Property" || n.type === "MethodDefinition" || n.type === "PropertyDefinition") { if (n.computed) v(n.key, C, n); if (n.value) v(n.value, C, n); return; }
    if (/^(LabeledStatement|BreakStatement|ContinueStatement)$/.test(n.type)) { if (n.body) v(n.body, C, n); return; } if (n.type === "MetaProperty") return;
    let D = C;
    if (fnNode(n)) { const S = new Set(["arguments"]), o = []; n.params.forEach(p => pat(p, o)); o.forEach(i => S.add(i)); if (n.id) S.add(n.id.name); decl(n.body, S); D = [S, ...C]; }
    else if (n.type === "CatchClause") { const o = []; pat(n.param, o); D = [new Set(o), ...C]; }
    else if (/^(BlockStatement|For\w*Statement|SwitchStatement)$/.test(n.type)) { const S = new Set(); decl(n, S); D = [S, ...C]; }
    else if (n.type === "ClassExpression" && n.id) D = [new Set([n.id.name]), ...C];
    for (const k in n) if (k !== "loc" && n[k] && typeof n[k] === "object") v(n[k], D, n, k); })(T, [new Set()], { type:"" });
  const top = new Set(); decl(T, top); return { top, refs:refs.map(r => ({ ...r, where })) }; }
function undef(){ const A = lib("acorn"), M = path.join(ROOT, "src/modules"), base = fs.readFileSync(path.join(ROOT, "src/base/index.html"), "utf8"), P = [];
  for (const m of base.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) P.push(scan(m[1].replace(/__[A-Z_]+__/g, "0"), "index.html", A));
  for (const f of fs.readdirSync(M).filter(f => f.endsWith(".js"))) P.push(scan(fs.readFileSync(path.join(M, f), "utf8"), f, A));
  const G = new Set(HOST); P.forEach(p => p.top.forEach(x => G.add(x)));
  const src = P.length && [base, ...fs.readdirSync(M).filter(f => f.endsWith(".js")).map(f => fs.readFileSync(path.join(M, f), "utf8"))].join("\n"); for (const m of src.matchAll(/window\.([A-Za-z_$][\w$]*) *=(?!=)/g)) G.add(m[1]);
  return P.flatMap(p => p.refs).filter(r => !G.has(r.n)); }
module.exports = { undef };
if (require.main === module) for (const r of undef()) console.log(r.soft ? "typeof" : "خطأ  ", r.where + ":" + r.l, r.n);
