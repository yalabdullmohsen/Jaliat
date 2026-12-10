/* ARC-03 (v253): كاشف catch الصامت في مسارات الحفظ والجلب.
   صامت = catch {} أو catch (e) {} أو .catch(() => {}) / .catch(() => null) بلا تسجيل.
   مسار حفظ/جلب = كتلة try (أو سلسلة الوعد قبل .catch) فيها sb.from/sb.rpc/rpc/insert/update/upsert/delete/storage/fetch/functions.invoke. */
"use strict";
const fs = require("fs"), path = require("path");
const IO = /\bsb\s*\.\s*(?:from|rpc|storage|functions)\b|\.(?:insert|update|upsert|delete|rpc|invoke|upload|createSignedUrl)\s*\(|\bfetch\s*\(|\b(?:sbAll|rpcAll|rpcList|sbAllOnce)\s*\(|\b[\w$]*(?:[lL]oad|[sS]ave|[sS]ync|[fF]etch|[rR]efresh|[pP]ull|[uU]pload|[pP]ersist|[wW]rite|[sS]ubmit|[sS]end)[\w$]*\s*\(/;
const SILENT_TRY = /catch\s*(?:\(\s*[\w$]*\s*\))?\s*\{\s*\}/g;
const SILENT_P = /(?:\.catch\(|,)\s*(?:\(\s*[\w$]*\s*\)|[\w$]+)\s*=>\s*(?:\{\s*\}|null|undefined|void 0|0|false|\[\])\s*\)/g;
/* يعثر على بداية كتلة try المقابلة لـ catch عند الموضع at */
function tryBlock(s, at){ let i = at - 1; while (i >= 0 && /\s/.test(s[i])) i--; if (s[i] !== "}") return "";
  let d = 0; for (let j = i; j >= 0; j--) { if (s[j] === "}") d++; else if (s[j] === "{") { d--; if (!d) { const head = s.slice(Math.max(0, j - 8), j); return /try\s*$/.test(head) ? s.slice(j, i + 1) : ""; } } } return ""; }
/* سلسلة الوعد: من بداية العبارة حتى .catch */
function chain(s, at){ let d = 0, j = at - 1; for (; j >= 0; j--) { const c = s[j]; if (")]}".includes(c)) d++; else if ("([{".includes(c)) { if (!d) break; d--; } else if (!d && (c === ";" || c === "\n" && /[;{}]\s*$/.test(s.slice(Math.max(0, j - 3), j)))) break; } return s.slice(j + 1, at); }
/* ليست مسار بيانات: الخطوط، الحافظة، عامل الخدمة والمخازن المؤقتة، ومُسجّل الأخطاء نفسه (لا يُسجَّل فشل التسجيل حتى لا يتكرر) */
const NOT_DATA = /document\.fonts|clipboard|serviceWorker|caches\.|"client_errors"/;
const isIO = b => IO.test(b) && !(NOT_DATA.test(b) && !/\bsb\s*\.\s*(?:from|rpc)\b(?![^;]*client_errors)|\bfetch\s*\(/.test(b));
function scan(s){ const out = [];
  for (const m of s.matchAll(SILENT_TRY)) { const b = tryBlock(s, m.index); if (b && isIO(b)) out.push({ at:m.index, kind:"try", line:s.slice(0, m.index).split("\n").length }); }
  for (const m of s.matchAll(SILENT_P)) { let at = m.index;
    if (m[0][0] === ",") { let d = 0; for (at--; at >= 0; at--) { const c = s[at]; if (")]}".includes(c)) d++; else if ("([{".includes(c)) { if (!d) break; d--; } } if (at < 0 || s[at] !== "(" || !/\.then\s*$/.test(s.slice(Math.max(0, at - 8), at))) continue; }
    const c = chain(s, at) + s.slice(at, m.index); if (isIO(c)) out.push({ at:m.index, kind:"promise", line:s.slice(0, m.index).split("\n").length, len:m[0].length }); }
  return out; }
const ROOT = path.join(__dirname, "../..");
/* ARC-03 (v256): تشمل الصفحات المستقلة (البوابة والتحقق والخطيب والدخول والبوابة المختصرة) لا الوحدات وحدها */
const PAGES = ["portal.html", "sermon.html", "verify.html", "auth.html", "bawaba/index.html"];
function files(){ const M = path.join(ROOT, "src/modules"); return [...fs.readdirSync(M).filter(f => /\.js$/.test(f)).map(f => "src/modules/" + f), "src/base/index.html", ...fs.readdirSync(ROOT).filter(f => /^portal.*\.js$/.test(f)), ...PAGES.filter(f => fs.existsSync(path.join(ROOT, f)))]; }
function scanAll(){ const R = {}; for (const f of files()) { const L = scan(fs.readFileSync(path.join(ROOT, f), "utf8")); if (L.length) R[f] = L; } return R; }
module.exports = { scan, scanAll, files, ROOT };
if (require.main === module) { const R = scanAll(); let n = 0; for (const [f, L] of Object.entries(R)) for (const x of L) { n++; console.log(`${f}:${x.line} ${x.kind}`); } console.log("total", n); }
