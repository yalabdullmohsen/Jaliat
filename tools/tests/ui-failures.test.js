// v831 (مراجعة 29/12/2026): الفشل يُقال ولا يُعرض نجاحًا، وإعادة المحاولة لا تكرر، والتحديث المباشر لا يفرغ سجلًا. الكود نفسه من المصدر بخادم وهمي
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const src = f => fs.readFileSync(path.join(__dirname, "../../src", f), "utf8").split("\n");
/* من أول سطر يطابق إلى ما قبل التصريح التالي */
const grab = (f, ...starts) => starts.map(s => { const L = src(f), i = L.findIndex(l => l.startsWith(s)); assert.ok(i >= 0, f + ": " + s); let j = i + 1; while (j < L.length && !/^(const|let|async function|function|hookOn|document|linkOn|\/\*|if|S\.)/.test(L[j])) j++; return L.slice(i, j).join("\n"); }).join("\n");
const mk = (o, code) => { const c = vm.createContext({ console, setTimeout, clearTimeout, crypto:globalThis.crypto, logs:[], toasts:[], render(){}, esc:String, icon:() => "", arCount:(n, w) => n + " " + w, ...o }); c.logErr = k => c.logs.push(k); c.toast = t => c.toasts.push(t); vm.runInContext(code, c); return c; }, run = (c, s) => vm.runInContext(s, c), BASE = "base/index.html";

test("«مزامنة» التصاريح: الفشل لا يُعرض «لا شيء معلّق»، وخطأ عابر لا يوقف اللوحة", async () => { let bad = {};
  const c = mk({ S:{ view:"permits", canWrite:true }, $:() => ({ hidden:true }), canPermit:() => true, loadPermits:async () => {}, PAU_LIVE:["review", "waiting", "excluded"],
    sb:{ rpc:async () => bad.rpc ? { error:{ code:"57014" } } : { data:{ issued:0 } }, from:() => ({ select:() => ({ order:() => ({ limit:async () => bad.a ? { data:null, error:{ code:bad.a } } : { data:[{ id:9, state:"issued" }] } }) }) }) },
    sbAll:async () => bad.b ? { data:[], error:{ message:"timeout" }, complete:false } : { data:[{ id:1, state:"review" }, { id:2, state:"waiting" }], error:null } }, grab("modules/add443.js", "const PAU ", "async function pauLoad", "async function pauReview").replace("const PAU", "var PAU"));
  for (const b of [{ rpc:1 }, { b:1 }, { a:"503" }]) { bad = {}; run(c, "PAU.at = 0"); await run(c, "pauReview(true)"); assert.match(c.PAU.msg, /بقي 2/); bad = b; assert.equal(await run(c, "pauReview(true)"), false); assert.match(c.PAU.msg, /تعذّرت/); assert.equal(c.PAU.L.length, 3, "ما قُرئ يبقى"); assert.equal(c.PAU.off, false); }
  bad = { a:"42501" }; run(c, "PAU.at = 0"); await run(c, "pauLoad()"); assert.equal(c.PAU.off, true); assert.equal(c.PAU.err, false); });

test("استيراد عدة أنشطة: إعادة المحاولة بعد فشل أحدها لا تكرر المحفوظ", async () => { const db = new Map(); let ok = false; const box = [0, 1, 2].map(n => ({ checked:true, dataset:{ oc:n } }));
  const c = mk({ S:{ ocr:{ from:"x", acts:[{ comm:"A", time:"1" }, { comm:"A", time:"2" }, { comm:"A", time:"" }] }, acts:new Map() }, docBy:{}, drawerNow:() => () => {}, writeFail(){}, $:() => ({}), document:{ querySelectorAll:() => box },
    T:{ put:async (t, id, b, nid) => { assert.match(nid, /^a[0-9a-f]{32}$/); assert.ok(!("nid" in b)); if (!b.time && !ok) throw Error("ناقص"); db.set(nid, b); } } }, grab(BASE, "const newId", "const NIDS") + "\n" + grab("modules/add3.js", "async function ocrAddAll"));
  await run(c, "ocrAddAll()"); assert.equal(db.size, 2); ok = true; await run(c, "ocrAddAll()"); assert.equal(db.size, 3); });
test("كل إضافة نشاط ضمن دفعة بمعرّف ثابت", () => { for (const f of fs.readdirSync(path.join(__dirname, "../../src/modules")).filter(f => f.endsWith(".js"))) for (const l of src("modules/" + f)) for (const m of l.matchAll(/T\.put\("acts", null, /g)) assert.match(l.slice(m.index), /nidOf\(|\.nid \|\|=|nid/, f); });

test("التحديث المباشر: عمود لم يصل يبقى كما كان، والحذف يحذف", () => { const c = mk({}, grab(BASE, "const liveRows") + "\nvar f = liveRows;"), L = [{ id:"r", status:"جديد", data:{ kind:"حجز قاعة" } }, { id:"z" }];
  const a = c.f(L, { eventType:"UPDATE", new:{ id:"r", status:"ملغى", data:undefined } }); assert.equal(a[0].status, "ملغى"); assert.equal(a[0].data.kind, "حجز قاعة"); assert.equal(a.length, 2);
  assert.equal(c.f(L, { eventType:"DELETE", new:{}, old:{ id:"r" } }).length, 1); assert.equal(c.f(L, { eventType:"INSERT", new:{ id:"n" } }).length, 3); });

test("العودة بعد سكون الجهاز تقرأ الطلبات والتصاريح والمهام والحجوزات، والكتب بعد 10 دقائق", async () => { let h, now = 1e12; const calls = [], f = n => async () => { calls.push(n); }, doc = { hidden:true, addEventListener:(e, x) => h = x }, names = ["loadAll", "live", "schedule", "loadAudit", "loadProfiles", "joinPresence", "loadReqs", "loadTasks", "loadNtf", "loadBks", "loadPermits", "loadWq", "bellRefresh", "navBadge"];
  mk({ document:doc, Date:{ now:() => now }, S:{ ready:true }, ...Object.fromEntries(names.map(n => [n, f(n)])) }, grab("modules/add.js", "let hiddenAt", "document.addEventListener(\"visibilitychange\""));
  const back = async ms => { calls.length = 0; doc.hidden = true; await h(); now += ms; doc.hidden = false; await h(); return [...calls]; };
  assert.deepEqual(await back(6e4), []); const a = await back(18e4); for (const n of ["loadReqs", "loadPermits", "loadTasks", "loadBks", "loadNtf"]) assert.ok(a.includes(n), n); assert.ok(!a.includes("loadWq")); assert.ok((await back(36e5)).includes("loadWq")); });

test("تعذّر بطاقة القرار يُقال، ولا يظهر زر الاعتماد العام مكانها", async () => { const c = mk({ S:{ canWrite:true }, sb:{ rpc:async () => ({ error:{ message:"timeout" } }) }, rqKind:r => r.data.kind, isSubst:r => r.data.kind === "استبدال خطيب", rq5Open:() => true }, grab("modules/add354.js", "const isEdit354") + "\n" + grab("modules/add360.js", "const RD5_ERR", "async function rd5Decision", "function rd5Foot"));
  for (const kind of ["تعديل", "إيقاف", "استبدال خطيب"]) { c.r = { id:"q", status:"جديد", data:{ kind, edit:{ ed:"edit" }, act_ref:"a1", acts:[] } }; c.d = await run(c, "rd5Decision(r, null)"); assert.match(c.d, /تعذّر تحميل/, kind); assert.match(c.d, /data-rd5="again"/); assert.ok(!/data-rqapprove/.test(run(c, "rd5Foot(r, d)")), kind); }
  assert.match(require("fs").readFileSync(require("path").join(__dirname, "../../src/modules/add360.js"), "utf8"), /card \|\| dec === RD5_ERR \? "" : part\(rqDoneBox, r\)/, "لا يُغلق الطلب من تحت بطاقة متعذرة بلا تطبيق التعديل"); });

test("تعذّر قراءة الحجز ليس «لا يوجد حجز»", async () => { const c = mk({ S:{ bks:[], canWrite:false }, bkOfReq:() => null, sb:{ from:() => ({ select:() => ({ eq:() => ({ limit:() => Promise.resolve({ data:null, error:{} }) }) }) }) } }, grab("modules/add328.js", "const hallRead")); c.r = { no:5 }; await run(c, "hallRead(r)"); assert.equal(c.r.bkErr, true); assert.equal(c.logs.length, 1); });

test("حركات الكتب تُطلب من جديد بعد فشل قراءتها", async () => { let n = 0; const w = { id:"7" }, c = mk({ S:{ view:"watheqa" }, $:() => ({ hidden:true }), w, wqById:() => w, sb:{ from:() => ({ select:() => ({ in:async () => n++ ? { data:[{ id:"7", actions:"x" }] } : { data:null, error:{} } }) }) } }, grab("modules/add465.js", "const WPL", "async function wpLoad"));
  await run(c, "wpLoad([w])"); await run(c, "wpLoad([w])"); assert.equal(n, 2); assert.equal(w.actions, "x"); });

test("فتح حسابين متتاليين: الأخير وحده، ولا يحل محل نموذج فُتح أثناء القراءة", async () => { const q = {}, c = mk({ S:{ accs:[{ id:"A", name:"A" }, { id:"B", name:"B" }], portal:[] }, acEdit:() => true, acWho:() => "", acState:() => ["", ""], PF_ROLE:{}, fld:() => "", writeFail(){}, opened:[], sb:{ rpc:(f, { p_id }) => new Promise(r => q[p_id] = () => r({ data:{ name:p_id } })) } }, "var DRWN = 0;" + grab("modules/add466.js", "const acFind", "let acN", "async function acOpen")); c.openDrawer = () => { c.opened.push(c.S.form.id); run(c, "DRWN++"); };
  let a = run(c, "acOpen('A')"), b = run(c, "acOpen('B')"); q.A(); await a; q.B(); await b; assert.deepEqual([...c.opened], ["B"]); a = run(c, "acOpen('A')"); run(c, "DRWN++"); c.S.form = { kind:"note" }; q.A(); await a; assert.equal(c.S.form.kind, "note"); });

test("الشهر في المهام بتوقيت الكويت لا بتاريخ الخادم", () => { const t = src("modules/add14.js").join("\n"); assert.ok(!/\((t|x)\.(done|created)_at \|\| ""\)\.(startsWith|slice)/.test(t)); });
test("إعادة قراءة الكتب لا تُسقط حركاتها، وما تجددت مزامنته يُطلب من جديد", async () => { const L = [{ id:"1", synced_at:"a" }, { id:"2", synced_at:"b" }], c = mk({ wqOn:() => true, latest:() => () => true, WQ_COLS:"id", sbAll:async () => ({ data:L.map(x => ({ ...x })) }), S:{ wq:[{ id:"1", synced_at:"a", actions:"x" }, { id:"2", synced_at:"a", actions:"y" }] }, sb:{ from:() => ({ select:() => ({ eq:() => ({ maybeSingle:async () => ({}) }) }) }) } }, grab("modules/add17.js", "async function loadWqBase"));
  await run(c, "loadWqBase()"); assert.deepEqual([...run(c, "S.wq")].map(w => w.actions), ["x", undefined]); });
