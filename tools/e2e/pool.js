// مشغّل اختبارات المتصفح بالتوازي (برنامج السرعة، 26/12/2026). لكل اختبار مهلة، ولكل تشغيل أزمنة مسجلة، ولا انتظار مفتوح.
//   node tools/e2e/pool.js                          كل الاختبارات
//   node tools/e2e/pool.js ci-smoke boot-hang@PART=1234   اختبارات بعينها (@VAR=قيمة;VAR2=قيمة)
//   PROCS=3 SHARD=2/8 OUT=<مجلد السجلات>            عدد العمليات، وحصة هذا الخادم من القائمة
// الفاشل يُعاد مرة واحدة وحده ويُعلن «غير مستقر» إن نجح. والنواة الإلزامية لا تُعاد أبدًا: عطل يظهر أحيانًا في الفتح أو الصلاحيات عطل حقيقي.
const { spawn } = require("node:child_process"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const OUT = process.env.OUT || "/tmp/e2e", LIM = +process.env.LIMIT || 420, N = +process.env.PROCS || Math.max(1, os.cpus().length - (os.cpus().length > 2 ? 1 : 0)); fs.mkdirSync(OUT, { recursive:true });
/* مقارنات تحتاج بناءً قديمًا، وقائمة أجهزة ليست اختبارًا */
const part = (u, n) => Array.from({ length:n }, (_, i) => `ROLES=${u};SKIP_EXTRA=1;SLICE=${i + 1}/${n}`);   /* الطويل يُقسَّم لأن النشر ينتظر أطول اختبار (v733) */
const SKIP = new Set(["same-views", "same-style", "same-layout"]), SPLIT = { "boot-hang":["PART=0", "PART=1234", "PART=58", "PART=79", "PART=6"], fit:[320, 360, 375, 393, 430, 768, 844, 1024].map(w => "WS=" + w), functional:[...part("u1", 4), ...["u5", "u6", "u7"].flatMap(u => part(u, 3)), ...["empty", "error", "partial", "rest"].map(x => "ROLES=-;EXTRA=" + x)], sections:["SLICE=1/3", "SLICE=2/3", "SLICE=3/3"], "quiet-render":["WS=395", "WS=1280"], "req-board":["WS=395", "WS=820", "WS=1440"] };
const all = () => fs.readdirSync(__dirname).filter(f => f.endsWith(".e2e.js")).map(f => f.slice(0, -7)).filter(t => !SKIP.has(t)).sort();
const expand = L => L.flatMap(t => t.includes("@") || !SPLIT[t] ? [t] : SPLIT[t].map(v => t + "@" + v));
let TIME = {}; try { TIME = JSON.parse(fs.readFileSync(path.join(__dirname, "times.json"), "utf8")); } catch (_) { /* أول تشغيل */ }
const CORE = new Set(["boot-hang", "ci-smoke", "ci-smoke-negative", "role-matrix"]), live = new Set();
const killAll = p => { try { process.kill(-p, "SIGKILL"); } catch (_) { /* انتهى */ } }; for (const g of ["SIGINT", "SIGTERM"]) process.on(g, () => { live.forEach(killAll); process.exit(130); });
const sec = t => TIME[t] || 30;
/* التوزيع: الأطول أولًا على أقل حصة حملًا، فتنتهي الحصص معًا وتبقى القائمة كاملة بلا تكرار */
const shard = (L, i, n) => { const S = Array.from({ length:n }, () => ({ s:0, L:[] })); for (const t of [...L].sort((a, b) => sec(b) - sec(a) || a.localeCompare(b))) { const m = S.reduce((x, y) => y.s < x.s ? y : x); m.L.push(t); m.s += sec(t); } return S[i - 1].L; };
/* عدد الخوادم من مجموع الأزمنة المقيسة لا من عدد الاختبارات: نحو دقيقة لكل خادم، و15 على الأكثر (حد GitHub المجاني 20 وظيفة معًا، و4 منها للنواة) */
const servers = L => Math.min(15, L.length, Math.ceil(L.reduce((n, t) => n + sec(t), 0) / 180));
module.exports = { all, expand, shard, servers, SKIP, CORE };
const run = t => new Promise(done => { const [name, v = ""] = t.split("@"), env = { ...process.env }; for (const k of ["SHARD", "PROCS", "LIMIT", "OUT"]) delete env[k]; for (const p of v.split(";").filter(Boolean)) { const i = p.indexOf("="); env[p.slice(0, i)] = p.slice(i + 1); }
  const log = path.join(OUT, t.replace(/[^\w.-]+/g, "_") + ".log"), fd = fs.openSync(log, "w"), at = Date.now(), args = [path.join(__dirname, name + ".e2e.js")]; if (name === "functional") args.push(path.join(OUT, "func-" + v.replace(/\W+/g, "_")));
  const c = spawn(process.execPath, args, { env, stdio:["ignore", fd, fd], detached:true }), kill = setTimeout(() => { killAll(c.pid); fs.appendFileSync(log, `\nتجاوز المهلة ${LIM} ث`); }, LIM * 1000);
  live.add(c.pid); c.on("exit", () => { killAll(c.pid); live.delete(c.pid); });   /* لا متصفح متروك بعد اختبار تعطل */
  c.on("close", code => { clearTimeout(kill); fs.closeSync(fd); done({ t, ok:code === 0, s:Math.round((Date.now() - at) / 1000), log }); }); });
const tail = f => fs.readFileSync(f, "utf8").trim().split("\n").slice(-12).join("\n").slice(-1800);
if (require.main === module) (async () => { const [i, n] = (process.env.SHARD || "1/1").split("/").map(Number), args = process.argv.slice(2), L = shard(expand(args.length ? args : all()), i, n), at = Date.now(), R = [], q = [...L];
  await Promise.all(Array.from({ length:Math.min(N, q.length) }, async () => { while (q.length) { const r = await run(q.shift()); R.push(r); console.log(`${r.ok ? "PASS" : "أول محاولة فاشلة"} ${r.t} ${r.s}ث`); } }));
  const bad = []; for (const r of R.filter(x => !x.ok)) { const first = tail(r.log), z = CORE.has(r.t.split("@")[0]) ? r : await run(r.t); if (z.ok) console.log(`PASS (غير مستقر، نجح في الإعادة) ${r.t} ${z.s}ث\n${first}`); else { bad.push(r.t); console.log(`FAIL ${r.t} ${z.s}ث\n${tail(z.log)}`); } }
  fs.writeFileSync(path.join(OUT, `times-${i}.json`), JSON.stringify(Object.fromEntries(R.map(r => [r.t, r.s])))); console.log(`${bad.length ? "FAIL" : "PASS"} المجموعة ${i}/${n}: ${L.length} اختبارًا، ${N} معًا، ${Math.round((Date.now() - at) / 1000)}ث${bad.length ? "؛ الفاشل: " + bad.join("، ") : ""}`); process.exit(bad.length ? 1 : 0); })();
