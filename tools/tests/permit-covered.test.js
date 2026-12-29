// تصريح ثانٍ لدرس له تصريح ساري يغطيه (واقعة 28/12/2026)
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../../src/modules/add63.js"), "utf8"), i = src.indexOf("const pSame"), f = new Function(src.slice(i, src.indexOf("async function permitIssue0")) + "return pCovered")();
const d = o => ({ sheikh:"محاضر أول", mosque:"مسجد التجربة، السالمية", date:"2026-12-08", days:[2], rep:"weekly", t_from:"17:00", ...o }), P = [{ no:"1", act_id:"a", until:"2027-06-05", data:d() }];
test("المغطّى يُمنع ولو تُرك وقته فارغًا", () => { assert.equal(f(P, d({ date:"2026-12-29", t_from:"" }), "2027-06-05", "a")?.no, "1"); assert.equal(f(P, d({ date:"2026-12-29" }), "2027-03-01", "")?.no, "1");
  assert.equal(f([{ ...P[0], data:d({ mosque:"مسجد التجربة (مصلى النساء)، السالمية ق3" }) }], d({ date:"2026-12-29", t_from:"" }), "2027-06-05", "a")?.no, "1", "وصف بين قوسين للنشاط نفسه"); });
test("ما يضيف شيئًا يصدر", () => { for (const [x, u, m] of [[{ date:"2027-01-05" }, "2027-07-01", "تجديد أطول"], [{ date:"2026-12-29", t_from:"20:00" }, "2027-06-05", "وقت آخر"], [{ date:"2026-12-29", days:[2, 4] }, "2027-06-05", "يوم زائد"],
  [{ date:"2026-12-29", sheikh:"محاضر ثانٍ" }, "2027-06-05", "محاضر آخر"], [{ date:"2026-12-29", rep:"last" }, "2027-06-05", "تكرار آخر"], [{ date:"2026-12-29", days:[] }, "2027-06-05", "بلا أيام"], [{ date:"2026-12-01" }, "2027-06-05", "يبدأ قبله"], [{ date:"2026-12-29", t_to:"20:00" }, "2027-06-05", "نهاية وقت أخرى"], [{ date:"2026-12-29", mosque:"مسجد آخر، السالمية" }, "2027-06-05", "مسجد آخر"]]) assert.equal(f(P, d(x), u, "a"), undefined, m);
  assert.equal(f([{ ...P[0], revoked:true }], d(), "2027-06-05", "a"), undefined, "الملغى لا يمنع");
  assert.equal(f([{ ...P[0], data:d({ t_from:"" }) }], d({ date:"2026-12-29" }), "2027-06-05", "a"), undefined, "القائم بلا وقت لا يمنع ما يضيف وقته");
  assert.equal(f(P, d({ date:"2026-12-29", mosque:"مسجد التجربة، حولي" }), "2027-06-05", "b"), undefined, "الاسم نفسه في منطقة أخرى");
  assert.equal(f([{ ...P[0], data:d({ rep:"free", t_from:"", note:"أول ثلاثاء" }) }], d({ date:"2026-12-29", rep:"free", t_from:"", note:"آخر ثلاثاء" }), "2027-06-05", "a"), undefined, "الموعد في الملاحظة");
  assert.equal(f([{ ...P[0], data:d({ days:[2, 4], time:"كل ثلاثاء وخميس" }) }], d({ date:"2026-12-29", time:"كل ثلاثاء" }), "2027-06-05", "a")?.no, "1", "يوم من أيام القائم"); });
