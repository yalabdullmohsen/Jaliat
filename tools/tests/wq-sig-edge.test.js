// D-03: حالات حدية لتوقيع طلبات وثيقة (wq_sig): الحقول الناقصة، الانحراف الزمني، الرقم الفريد، تدوير الرموز، العبث بالجسم
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const SIG = () => import(path.join(__dirname, "..", "..", "supabase/functions/_shared/wq_sig.ts"));
const NOW = Date.parse("2026-12-21T12:00:00Z"), NONCE = "abcdefghijklmnop0123";
const iso = (d = 0) => new Date(NOW + d).toISOString();

test("الحقول الناقصة تُرفض بسبب missing", async () => {
  const { verifySig } = await SIG();
  for (const h of [{}, { ts: iso(), nonce: NONCE }, { ts: iso(), sig: "aa" }, { nonce: NONCE, sig: "aa" }, { ts: "", nonce: NONCE, sig: "aa" }])
    assert.deepEqual(await verifySig(["k"], h, "{}", NOW), { ok: false, why: "missing" });
});

test("الانحراف الزمني: داخل 300 ثانية يُقبل، وخارجها (ماضيًا أو مستقبلًا) يُرفض", async () => {
  const { verifySig, signBody, MAX_SKEW_MS } = await SIG();
  assert.equal(MAX_SKEW_MS, 300_000);
  const ok = async d => { const ts = iso(d); return (await verifySig(["k"], { ts, nonce: NONCE, sig: await signBody("k", ts, NONCE, "b") }, "b", NOW)).ok; };
  assert.equal(await ok(-299_000), true); assert.equal(await ok(299_000), true);
  assert.equal(await ok(-301_000), false); assert.equal(await ok(301_000), false);
  assert.equal((await verifySig(["k"], { ts: "ليس تاريخًا", nonce: NONCE, sig: "aa" }, "b", NOW)).why, "skew");
});

test("الطابع بالثواني (10 أرقام) وبالمللي ثانية (13) يُقبلان", async () => {
  const { verifySig, signBody } = await SIG();
  for (const ts of [String(Math.floor(NOW / 1000)), String(NOW)]) {
    const r = await verifySig(["k"], { ts, nonce: NONCE, sig: await signBody("k", ts, NONCE, "b") }, "b", NOW);
    assert.equal(r.ok, true, ts);
  }
});

test("صيغة الرقم الفريد: أقصر من 16 أو بحرف غير مسموح تُرفض قبل فحص التوقيع", async () => {
  const { verifySig, signBody } = await SIG();
  for (const n of ["short", "has space has space!!", "x".repeat(81), "غير-لاتيني-غير-لاتيني"]) {
    const ts = iso(); assert.equal((await verifySig(["k"], { ts, nonce: n, sig: await signBody("k", ts, n, "b") }, "b", NOW)).why, "nonce", n);
  }
});

test("التوقيع الخاطئ، والعبث بالجسم أو الطابع أو الرقم، كلها sig", async () => {
  const { verifySig, signBody } = await SIG();
  const ts = iso(), sig = await signBody("k", ts, NONCE, "الجسم");
  assert.equal((await verifySig(["k"], { ts, nonce: NONCE, sig }, "الجسم", NOW)).ok, true);
  assert.equal((await verifySig(["k"], { ts, nonce: NONCE, sig }, "الجسم!", NOW)).why, "sig");
  assert.equal((await verifySig(["k"], { ts: iso(1000), nonce: NONCE, sig }, "الجسم", NOW)).why, "sig");
  assert.equal((await verifySig(["k"], { ts, nonce: NONCE + "x", sig }, "الجسم", NOW)).why, "sig");
  assert.equal((await verifySig(["other"], { ts, nonce: NONCE, sig }, "الجسم", NOW)).why, "sig");
  assert.equal((await verifySig(["k"], { ts, nonce: NONCE, sig: sig.slice(0, -2) + "00" }, "الجسم", NOW)).why, "sig");
});

test("التدوير المزدوج: يُقبل أي رمز من القائمة، وقائمة فارغة تُرفض دائمًا", async () => {
  const { verifySig, signBody } = await SIG();
  const ts = iso(), sigNext = await signBody("next", ts, NONCE, "b");
  assert.equal((await verifySig(["old", "next"], { ts, nonce: NONCE, sig: sigNext }, "b", NOW)).ok, true);
  assert.equal((await verifySig(["next", "old"], { ts, nonce: NONCE, sig: sigNext }, "b", NOW)).ok, true);
  assert.equal((await verifySig([], { ts, nonce: NONCE, sig: sigNext }, "b", NOW)).why, "sig");
});

test("التوقيع بأحرف كبيرة يُقبل، وsameHex يرفض اختلاف الطول", async () => {
  const { verifySig, signBody, sameHex } = await SIG();
  const ts = iso(), sig = await signBody("k", ts, NONCE, "b");
  assert.equal((await verifySig(["k"], { ts, nonce: NONCE, sig: sig.toUpperCase() }, "b", NOW)).ok, true);
  assert.equal(sameHex("abcd", "abc"), false); assert.equal(sameHex("abc", "abcd"), false); assert.equal(sameHex("", ""), true); assert.equal(sameHex("ab", "ac"), false);
});
