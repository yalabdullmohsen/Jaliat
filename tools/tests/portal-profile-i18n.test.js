// JL-PROFILE-I18N: صياغة «تحديث بياناتي» في 12 لغة موحّدة مع مصطلحات التدقيق (مخاطبة الجمع المهذبة، «القسم» باسمه، حسابي).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const dir = require.resolve("../../portal-i18n/en.json").replace(/en\.json$/, "");
const L = Object.fromEntries(fs.readdirSync(dir).map(f => [f.replace(".json", ""), JSON.parse(fs.readFileSync(dir + f, "utf8"))]));
const K = ["اكتبوا الجديد فقط واتركوا ما لم يتغيّر فارغاً. يراجع القسم طلبكم قبل اعتماده.", "طلب تحديث بياناتكم قيد المراجعة لدى القسم", "يراجعه القسم ويعتمده، وتظهر حالته في «حسابي».", "إرسال للقسم", "لم تغيّروا أي بيان", "لديكم طلب تحديث قيد المراجعة، ألغوه أولاً لتقديم طلب جديد", "الرقم المدني الجديد", "رقم الهاتف الجديد"];
const vals = l => K.map(k => L[l][k]);

test("كل مفاتيح الميزة مترجمة في كل اللغات", () => {
  for (const l in L) for (const k of K) assert.ok(L[l][k], l + ": " + k);
});

test("اسم القسم كما في بقية البوابة: Section وBagian وSeksyon و社区部", () => {
  const term = { en: "Section", id: "Bagian", tl: "Seksyon", zh: "社区部" };
  for (const [l, t] of Object.entries(term)) {
    const withSection = vals(l).filter((v, i) => /القسم|للقسم/.test(K[i]));
    for (const v of withSection) assert.ok(v.includes(t), l + ": " + v);
    assert.ok(!vals(l).some(v => /\bsection\b|\bbagian\b|\bseksyon\b|部门/.test(v)), l + " بلا صيغة صغيرة أو بديلة");
  }
});

test("«حسابي» بالاسم نفسه الظاهر في القائمة، والمخاطبة المهذبة", () => {
  const acc = "يراجعه القسم ويعتمده، وتظهر حالته في «حسابي».";
  for (const l in L) assert.ok(L[l][acc].includes(L[l]["حسابي"]), l + ": " + L[l][acc] + " ≠ " + L[l]["حسابي"]);
  assert.ok(!vals("tl").some(v => /\b(ka|iyong|mo)\b/.test(v)), "tl: kayo/ninyo لا ka/mo");
  assert.equal(L.en["الرقم المدني الجديد"], "New Civil ID number");
  assert.equal(L.fa["رقم الهاتف الجديد"], "شمارهٔ تلفن جدید");
});
