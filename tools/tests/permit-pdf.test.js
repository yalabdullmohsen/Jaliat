// ورقة التصريح على الخادم (supabase/functions/permit-pdf): الأصول ببصماتها، والحروف متصلة، وصفحة واحدة لا تُقصّ، وحدود الدالة.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const ROOT = path.join(__dirname, "..", ".."), rd = f => fs.readFileSync(path.join(ROOT, f)), IDX = String(rd("supabase/functions/permit-pdf/index.ts"));
test("أصول الورقة منشورة وبصماتها مطابقة لما تطلبه الدالة", () => {
  const L = [...IDX.matchAll(/\["(brand\/[^"]+)", "([0-9a-f]{64})"\]/g)]; assert.equal(L.length, 4);
  for (const [, f, h] of L) assert.equal(crypto.createHash("sha256").update(rd(f)).digest("hex"), h, f);
});
test("النوع والعنوان واتجاه السطر كما في الورقة المعتمدة", async () => {
  const P = await import(path.join(ROOT, "supabase/functions/permit-pdf/paper.mjs"));
  assert.equal(P.kindOf("حلقة قرآن")[0], "تصريح حلقة"); assert.equal(P.kindOf("")[0], "تصريح إلقاء درس"); assert.equal(P.kindOf("محاضرة دينية")[1], "إلقاء محاضرة");
  assert.equal(P.topicOf("طلب تجديد دروس دينية"), "درس ديني"); assert.equal(P.topicOf("شرح العقيدة"), "شرح العقيدة");
  assert.deepEqual(P.runs("رقم 2612-5372 حتى 19/06/2027"), [[1, "رقم "], [0, "2612-5372"], [1, " حتى "], [0, "19/06/2027"]]);
  const D = (o, u) => P.isDated({ until: u || "2027-06-30", data: { date: "2027-01-01", ...o } });
  assert.equal(D({ rep: "weekly", time: "كل جمعة، بعد صلاة الفجر" }), false, "الأسبوعي بلا تاريخ يوم"); assert.equal(D({ rep: "last", time: "آخر جمعة من كل شهر، بعد صلاة المغرب" }), false);
  assert.equal(D({ rep: "once", time: "مرة واحدة 01/01/2027، 5:30 مساءً" }), true); assert.equal(D({ rep: "weekly", time: "كل جمعة، بعد صلاة الفجر" }, "2027-01-01"), true, "يوم واحد"); assert.equal(D({ time: "من 7:30 م إلى 8:30 م" }), true);
  assert.equal(P.kwDay("2026-12-22T21:30:00Z"), "2026-12-23", "تاريخ الإصدار بتوقيت الكويت");
});
test("الدالة: لا مدخلات في مسار البناء، والملكية من القاعدة، والرابط مؤقت", () => {
  assert.match(IDX, /createSignedUrl\(data\.path, 300/); assert.match(IDX, /rpc\("permit_pdf_for", \{ p_s: s, p_id: id \}\)/);
  assert.doesNotMatch(IDX, /console\.\w+\([^)]*(sheikh|p\.data|path)/); assert.match(IDX, /x-cron-key/);
  const cron = IDX.slice(IDX.indexOf("const { data: sec }")); assert.doesNotMatch(cron, /req\.json/);
});
// البناء الفعلي حين تتوفر مكتبات الدالة (NPM_TOOLS أو PDF_LIBS): حروف «ه» بعد «ة» متصلة، والطويل يُرفض ولا يُقصّ
const LIBS = [process.env.PDF_LIBS, "/tmp/pdft/node_modules"].find(d => d && fs.existsSync(path.join(d, "fontkit")));
test("البناء الفعلي: صفحة واحدة، والحروف متصلة، والنص الذي لا يتسع يُرفض", { skip: !LIBS && "مكتبات PDF غير مثبتة هنا" }, async () => {
  const P = await import(path.join(ROOT, "supabase/functions/permit-pdf/paper.mjs")), fontkit = require(path.join(LIBS, "fontkit")), { PDFDocument } = require(path.join(LIBS, "pdf-lib")), qrcode = require(path.join(LIBS, "qrcode-generator"));
  const u = f => new Uint8Array(rd(f)); let last; const spy = { create: b => { const F = fontkit.create(b), o = F.layout.bind(F); F.layout = (...a) => { const r = o(...a); if (a[0] === "هذا") last = r.glyphs.map(g => g.name).join(" "); return r; }; return F; } };
  const make = P.makePaper({ PDFDocument, fontkit: spy, qrcode: qrcode.default || qrcode }, { regular: u("brand/fonts/permit-regular.ttf"), bold: u("brand/fonts/permit-bold.ttf"), logo: u("brand/permit-logo-kw.jpg"), logo2: u("brand/permit-logo-new.jpg") });
  const p = { no: "JL-20270101-001", code: "AAAABBBB", issued_at: "2026-12-22T08:00:00Z", until: "2027-06-19", data: { sheikh: "محاضر تجريبي", mosque: "مسجد الاختبار", time: "كل سبت، بعد صلاة العشاء", head: "رئيس تجريبي" } };
  const d = await PDFDocument.load(await make(p, "https://injazkwt.com/verify.html#x.y")); assert.equal(d.getPageCount(), 1); assert.match(d.getTitle(), /تصريح إلقاء درس/); assert.equal(last, "uni0627 uniFEAC uniFEEB");
  await assert.rejects(() => make({ ...p, data: { ...p.data, note: "شرط طويل جدًا ".repeat(120) } }, "x"), /overflow/);
});
