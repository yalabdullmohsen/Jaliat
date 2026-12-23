// «المطلوب منك الآن» (v676، أمر يوسف 23/12/2026): قراءة الكتاب ورده، وفحص الإجراءات، والتحديث المقترح. بيانات اصطناعية.
const { test } = require("node:test"), assert = require("node:assert/strict"), src = require("node:fs").readFileSync(require.resolve("../../src/modules/add450.js"), "utf8"), WC = new Function(src.slice(src.indexOf("/*WC>*/"), src.indexOf("/*<WC*/")) + ";return WC")();
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], fmt = s => s.split("-").reverse().join("/");
const base = { DAYS, fmt, linked:true, yes:true };
test("وقت الإرسال والوصول من حركات وثيقة، بنظام 12 ساعة", () => {
  const t = WC.times("جديد أ ب 2026/12/17 09:25 ملاحظة | قيد المعالجة ب ج 2026/12/23 08:05", ""); assert.equal(WC.hour(t.sent), "9:25 ص"); assert.equal(t.back, "2026-12-23T08:05");
  assert.deepEqual(WC.times("", "2026/12/22 14:34"), { sent:"", back:"2026-12-22T14:34" }); assert.equal(WC.hour("2026-12-22T14:34"), "2:34 م"); assert.equal(WC.hour("2026-12-22T00:05"), "12:05 ص");
});
test("إضافة محاضر: يُعرف الدرس المسجّل باليوم، ولا يُنشأ درس جديد", () => {
  const acts = [4, 0].map((d, i) => ({ id:"a" + i, n:10 + i, lect:"سالم ناصر التجريبي / بدر علي المثال", mosName:"أحمد الاختبار", area:"الفحيحيل", days:[d], time:"بعد صلاة المغرب" }));
  const C = WC.analyze({ ...base, acts, out:{ no:"1", subj:"طلب إضافة محاضر إلى درس ديني", body:"" }, inn:{ no:"1-02", subj:"", body:"لا مانع شريطة التنسيق مع أئمة المساجد والالتزام بتعاميم الوزارة", date:"2026-12-22" }, rows:[{ n:1, lect:"فهد عمر الجديد (إضافة) / سالم ناصر التجريبي / بدر علي المثال", mosque:"أحمد عبد الله الاختبار", area:"الفحيحيل (ق8)", day:"الخميس", time:"بعد صلاة المغرب" }] });
  assert.equal(C.k, "add"); assert.equal(C.target.id, "a0"); assert.deepEqual(C.neu, ["فهد عمر الجديد"]); assert.equal(C.fixes[0].patch.lect, "سالم ناصر التجريبي / بدر علي المثال / فهد عمر الجديد"); assert.deepEqual(C.conds, ["التنسيق مع إمام المسجد", "الالتزام بتعاميم الوزارة ولوائحها"]);
});
test("تجديد: درس بعد العشاء يخالف شرط الرد، ويوم تغيّر يُقترح تحديثه، والمدة من تاريخ الموافقة", () => {
  const rows = [{ n:1, lect:"ناصر عبد الكريم", mosque:"مسجد الأول", area:"السالمية", day:"الجمعة", time:"بعد صلاة المغرب" }, { n:2, lect:"أبو سعد عبد الرحيم", mosque:"الثاني الكبير", area:"السالمية", day:"الجمعة", time:"بعد صلاة العشاء" }];
  const acts = [{ id:"a1", n:1, lect:"ناصر عبدالكريم", mosName:"الأول", area:"السالمية", days:[2] }, { id:"a2", n:2, lect:"ابو سعد عبد الرحيم", mosName:"الثاني الكبير", area:"السالمية", days:[5] }];
  const C = WC.analyze({ ...base, acts, rows, rows2:rows, prev:{ end:"2026-11-17" }, out:{ no:"5", subj:"طلب تجديد دروس دينية", body:"لمدة 6 أشهر من 15/12/2026 م إلى 14/06/2027 م" }, inn:{ no:"5-02", body:"لا مانع على أن ينتهي الدرس مع أذان صلاة العشاء إعتبارا من تاريخ الموافقة ولمدة ستة أشهر", date:"2026-12-20" } });
  assert.deepEqual(C.bad, [1]); assert.deepEqual(C.fixes.map(f => [f.id, f.patch]), [["a1", { days:[5] }]]); const s = C.chk.map(x => x.s + ":" + x.t);
  for (const x of ["bad:درس أبو سعد عبد الرحيم وقته يخالف الرد", "warn:يوم درس ناصر عبد الكريم تغيّر", "info:المدة تُحسب من تاريخ الموافقة", "info:الموافقة السابقة انتهت قبل هذا التجديد", "ok:جدول الرد مطابق لطلبنا"]) assert.ok(s.includes(x), x + "\n" + s.join("\n"));
});
test("تعدد الدروس المتشابهة بلا يوم يرجّح = لا حكم", () => {
  const acts = [1, 2].map(d => ({ id:"x" + d, n:d, lect:"سالم ناصر التجريبي", mosName:"المسجد التجريبي", days:[d] })); assert.equal(WC.match({ lect:"سالم ناصر التجريبي", mosque:"التجريبي", day:"الجمعة" }, acts, DAYS), null);
});
