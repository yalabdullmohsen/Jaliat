// ENJ-SEC-06: تنقية رسائل الأخطاء قبل إرسالها إلى client_errors (لا أرقام مدنية ولا آيبانات ولا هواتف ولا رموز)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "../../src/modules/add212.js"), "utf8");
const src84 = fs.readFileSync(path.join(__dirname, "../../src/modules/add84.js"), "utf8");
const sent = [];
/* ceLog صار تعريفًا واحدًا في add84 ويستدعي ceClean من add212 (دُمج الغلاف في D-02) */
const sbStub = { rpc: () => Promise.resolve({}), from: () => ({ insert: r => { sent.push([r.msg, r.stack]); return { then() {} }; } }) };
const win = { addEventListener() {} };
const M = new Function("sb", "window", "S", src84 + "\n" + src + "; return { ceClean, ceLog, logErr };")(sbStub, win, { me: 1, view: "x" });

test("يخفي الرقم المدني والآيبان والهاتف والرموز", () => {
  const s = M.ceClean("cid 299999999990 iban KW00TEST0000000000000000000000 tel 50000000 +96560000000 jwt eyJhbGciOiJIUzI1.eyJyb2xlIjoiYW5v.abcDEF123 key inz_0123456789abcdef url /x?p_s=abc&n=1");
  for (const bad of ["299999999990", "KW00TEST", "50000000", "60000000", "eyJhbGci", "inz_0123", "p_s=abc"]) assert.ok(!s.includes(bad), bad);
  assert.match(s, /<cid>.*<iban>.*<tel>.*<tel>.*<jwt>.*<key>.*p_s=<redacted>&n=1/);
});

test("لا يمس النص العادي والتواريخ والأرقام القصيرة", () => {
  assert.equal(M.ceClean("تعذّر الحفظ 2026-12-09 رقم 1234"), "تعذّر الحفظ 2026-12-09 رقم 1234");
});

test("ceLog المغلّف ينقّي الرسالة والمكدس", () => {
  M.ceLog("فشل 299999999990", "at x KW00TEST0000000000000000000000");
  assert.deepEqual(sent.at(-1), ["فشل <cid>", "at x <iban>"]);
});

test("خطأ المخزن الذي رسالته «{}» يُسجَّل باسمه لا فارغًا", () => {
  sent.length = 0; M.logErr("wq_att", { message:"{}", name:"StorageUnknownError", stack:"" });
  assert.match(sent[0][0], /\[wq_att\] StorageUnknownError/);
});
