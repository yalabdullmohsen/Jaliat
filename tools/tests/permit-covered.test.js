// تصريح ثانٍ لدرس له تصريح ساري يغطيه (واقعة 28/12/2026)
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../../src/modules/add63.js"), "utf8"), i = src.indexOf("const pSame"), f = new Function(src.slice(i, src.indexOf("async function permitIssue0")) + "return pCovered")();
const d = o => ({ sheikh:"محاضر أول", mosque:"مسجد التجربة، السالمية", date:"2026-12-08", days:[2], rep:"weekly", t_from:"17:00", ...o }), P = [{ no:"1", act_id:"a", until:"2027-06-05", data:d() }];
test("المغطّى يُمنع ولو تُرك وقته فارغًا", () => { assert.equal(f(P, d({ date:"2026-12-29", t_from:"" }), "2027-06-05", "a")?.no, "1"); assert.equal(f(P, d({ date:"2026-12-29" }), "2027-03-01", "")?.no, "1"); });
test("ما يضيف شيئًا يصدر", () => { for (const [x, u, m] of [[{ date:"2027-01-05" }, "2027-07-01", "تجديد أطول"], [{ date:"2026-12-29", t_from:"20:00" }, "2027-06-05", "وقت آخر"], [{ date:"2026-12-29", days:[2, 4] }, "2027-06-05", "يوم زائد"],
  [{ date:"2026-12-29", sheikh:"محاضر ثانٍ" }, "2027-06-05", "محاضر آخر"], [{ date:"2026-12-29", rep:"last" }, "2027-06-05", "تكرار آخر"], [{ date:"2026-12-29", days:[] }, "2027-06-05", "بلا أيام"], [{ date:"2026-12-01" }, "2027-06-05", "يبدأ قبله"]]) assert.equal(f(P, d(x), u, "a"), undefined, m);
  assert.equal(f([{ ...P[0], revoked:true }], d(), "2027-06-05", "a"), undefined, "الملغى لا يمنع"); });
