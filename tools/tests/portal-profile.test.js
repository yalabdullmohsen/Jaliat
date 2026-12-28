// JL-PROFILE: «تحديث بياناتي» للشيخ والخطيب في البوابة (طلب يعتمده القسم). بيانات وهمية فقط.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const PP = require("../../portal-profile.js");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");
const MIG = rd("docs/migrations/2026-12-01_portal_profile_update.sql");
// آيبان المثال المنشور في سجل IBAN لدولة الكويت (ليس حسابًا حقيقيًا)
const IBAN = "KW81CBKU0000000000001234560101";

test("الرقم المدني 12 رقمًا، ويقبل الأرقام العربية", () => {
  assert.equal(PP.civilOk("999000000001"), true);
  assert.equal(PP.civilOk("٩٩٩٠٠٠٠٠٠٠٠١"), true);
  assert.equal(PP.civilOk("99900000000"), false, "11 رقمًا");
  assert.equal(PP.civilOk("9990000000011"), false, "13 رقمًا");
});

test("الآيبان الكويتي: KW + 28 خانة (30) مع تحقق باقي القسمة على 97", () => {
  assert.equal(PP.ibanOk(IBAN), true);
  assert.equal(PP.ibanOk("kw81 cbku 0000 0000 0000 1234 5601 01"), true, "المسافات والأحرف الصغيرة");
  assert.equal(PP.ibanOk("KW82CBKU0000000000001234560101"), false, "رقم التحقق خطأ");
  assert.equal(PP.ibanOk("KW81CBKU000000000000123456010"), false, "29 خانة");
  assert.equal(PP.ibanOk("SA0380000000608010167519"), false, "ليس كويتيًا");
});

test("الهاتف الكويتي 8 أرقام، ويُحذف 965", () => {
  assert.equal(PP.phoneOk("55500001"), true);
  assert.equal(PP.phoneOk("+965 6000 0001"), true);
  assert.equal(PP.phone("00965 9000 0001"), "90000001");
  assert.equal(PP.phoneOk("12345678"), false, "لا يبدأ رقم كويتي بـ1");
  assert.equal(PP.phoneOk("5550000"), false, "7 أرقام");
});

test("الاسم عربي أو لاتيني بلا أرقام", () => {
  assert.equal(PP.nameOk("محمد عبد الله"), true);
  assert.equal(PP.nameOk("Test Sheikh"), true);
  assert.equal(PP.nameOk("Ab12 cd"), false);
  assert.equal(PP.nameOk("أبو"), false, "قصير");
  assert.equal(PP.nameOk("     "), false);
});

test("الطلب: الحقول المتغيرة فقط، والشيخ لا يُرسل آيبانًا", () => {
  const cur = { name: "Test Sheikh", phone: "55500001" };
  assert.deepEqual(PP.build({ name: "Test Sheikh", phone: "55500001" }, cur, false), { err: "لم تغيّر أي بيان" });
  assert.deepEqual(PP.build({ phone: "+965 6000 0001" }, cur, false), { p: { phone: "60000001" } });
  assert.deepEqual(PP.build({ iban: IBAN }, cur, false), { err: "الآيبان للخطيب فقط" }, "الشيخ: الآيبان مرفوض");
  assert.deepEqual(PP.build({ iban: IBAN.toLowerCase() }, cur, true), { p: { iban: IBAN } }, "الخطيب: مقبول");
  assert.equal(PP.build({ civil: "123" }, cur, true).err, "الرقم المدني 12 رقمًا");
  assert.equal(PP.build({ iban: "KW00" }, cur, true).err, "الآيبان غير صحيح: KW ثم 28 خانة (30 خانة)");
});

test("الخادم: الفحص نفسه، والآيبان مرفوض لغير الخطيب، والجدول مغلق على anon، والاعتماد لـadmin/editor", () => {
  assert.match(MIG, /if n \? 'iban' and not p_khatib then return 'الآيبان للخطيب فقط'/);
  assert.match(MIG, /if not kh then return jsonb_build_object\('ok', false, 'msg', 'الآيبان للخطيب فقط'\)/);
  assert.match(MIG, /\^KW\[0-9\]\{2\}\[A-Z\]\{4\}\[A-Z0-9\]\{22\}\$/);
  assert.match(MIG, /'\^\[0-9\]\{12\}\$'/);
  assert.match(MIG, /enable row level security/);
  assert.match(MIG, /revoke all on table public\.portal_profile_requests from anon, authenticated/);
  assert.match(MIG, /not in \('admin', 'editor'\) or not dept_ok\('com_m'\) then raise exception 'غير مصرح'/);
  assert.doesNotMatch(MIG.replace(/\$f\$[\s\S]*?\$f\$/g, ""), /\b(drop|truncate|delete from|alter table (?!public\.portal_profile_requests))\b|^\s*(update|insert)\b/im, "إضافية فقط خارج أجسام الدوال");
  assert.ok(fs.existsSync(require.resolve("../../docs/migrations/2026-12-01_portal_profile_update.down.sql")));
  // البوابة تعيد المدني والآيبان مخفيين
  assert.match(MIG, /'civil', pa_mask\(a\.civil\)/);
});

test("الربط: البوابة تحمّل الوحدة، وإنجاز يبني add187، ولا أرقام مدنية حقيقية في الملفات الجديدة", () => {
  assert.match(rd("portal.html"), /<script defer src="portal-profile\.js\?v=\d+"><\/script>/);
  assert.match(rd("src/build.py"), /\badd187\b/);
  assert.match((rd("app.js") + rd("app-more.js")), /staff_profile_decide/);
  for (const f of ["portal-profile.js", "src/modules/add187.js", "tools/tests/portal-profile.test.js"]) {
    const ids = (rd(f).match(/\b\d{12}\b/g) || []).filter(x => !x.startsWith("999"));
    assert.deepEqual(ids, [], f);
  }
});
