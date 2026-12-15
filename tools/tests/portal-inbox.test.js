// JL-LINK: «طلبات البوابة» صندوق واحد للموظف + مزامنة بيانات الشخص في قاعدة البيانات. بيانات وهمية فقط.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");
const SRC = rd("src/modules/add188.js");
const PIN = new Function("module", SRC.slice(SRC.indexOf("/*PIN>*/"), SRC.indexOf("/*<PIN*/")) + "\nreturn PIN;")({});
const MIG = rd("docs/migrations/2026-12-01_central_link.sql");
const DOWN = rd("docs/migrations/2026-12-01_central_link.down.sql");
const T = "2026-12-01";
const it = (k, at, o = {}) => ({ k, id: k + at + (o.pk || ""), at: at + "T08:00:00Z", comm: "جالية تجريبية", pk: "p1", sum: {}, ...o });

test("الترتيب: الموافقة المنتهية أو القريبة أولًا، ثم الأقدم انتظارًا، والتقارير بعد الطلبات", () => {
  const L = PIN.rank([
    it("sreport", "2026-11-01"),
    it("signup", "2026-11-30"),
    it("renew", "2026-11-28", { due: "2026-12-05" }),
    it("profile", "2026-11-20", { pk: "p2" }),
  ], T);
  assert.deepEqual(L.map(x => x.k), ["renew", "profile", "sreport", "signup"]);
  assert.equal(L[0].score, 92, "تنتهي بعد 4 أيام");
  assert.equal(L[1].age, 11);
});

test("التكرار: طلبان معلّقان من النوع نفسه للشخص نفسه، والتقارير لا تُعد تكرارًا", () => {
  const L = PIN.rank([it("profile", "2026-11-29"), it("profile", "2026-11-30"), it("sreport", "2026-11-29"), it("sreport", "2026-11-30")], T);
  assert.equal(L.filter(x => x.k === "profile" && x.dup).length, 2);
  assert.equal(L.filter(x => x.k === "sreport" && x.dup).length, 0);
});

test("التعارض: حساب وتحديث للشخص نفسه، و«تجديد» مع «إيقاف» من الجالية نفسها", () => {
  const L = PIN.rank([
    it("signup", "2026-11-29"), it("profile", "2026-11-29"),
    it("request", "2026-11-29", { pk: "c:x", sum: { kind: "تجديد" } }), it("request", "2026-11-30", { pk: "c:x", sum: { kind: "إيقاف" } }),
  ], T);
  assert.ok(L.every(x => x.clash), L.map(x => x.k + ":" + x.clash).join(" | "));
  const ok = PIN.rank([it("signup", "2026-11-29"), it("profile", "2026-11-29", { pk: "p9" })], T);
  assert.ok(ok.every(x => !x.clash && !x.dup));
});

test("ما الذي تغيّر: الحالي ← الجديد بأسماء الحقول، والمدني مخفي كما يرسله الخادم", () => {
  const w = PIN.what({ k: "profile", sum: { ch: [{ f: "phone", from: "55500001", to: "55500002" }, { f: "civil", from: "••••••••0001", to: "••••••••0002" }] } });
  assert.equal(w, "الهاتف: 55500001 ← 55500002 · الرقم المدني: ••••••••0001 ← ••••••••0002");
});

test("كل نوع يفتح شاشة اعتماده القائمة", () => {
  assert.deepEqual(PIN.link({ k: "signup" }), { pvt: "sign" });
  assert.deepEqual(PIN.link({ k: "profile" }), { pvt: "upd" });
  assert.deepEqual(PIN.link({ k: "request", id: "u1" }), { open: "#req:u1" });
  assert.deepEqual(PIN.link({ k: "renew" }), { go: "renew" });
  assert.deepEqual(PIN.link({ k: "sreport" }), { pvt: "sermr" });
  assert.deepEqual(PIN.link({ k: "creport" }), { pvt: "reps" });
});

test("الرئيسية: عدد واحد لطلبات البوابة يحل محل البنود المتفرقة", () => {
  assert.match(SRC, /hookOn\("priorities", P0 => \{ const P = P0\.filter\(p => p\.act\?\.go !== "portal"\)/);
  assert.match(SRC, /act:\{ go:"portal", f:\{ pvt:"inbox" \}/);
});

test("الخادم: مزامنة الشخص بمحفّز من حساب البوابة إلى الحسابات الأخرى وkhatibs وkhatib_bank وrefs.coords", () => {
  assert.match(MIG, /create trigger pa_person_sync after insert or update of name, phone, civil on public\.portal_accounts/);
  for (const t of ["update portal_accounts set name", "update khatibs set data", "update khatib_bank set cid = new.civil", "update refs set data = jsonb_set(data, '{list}', L) where id = 'coords'"]) assert.ok(MIG.includes(t), t);
  assert.match(MIG, /pg_trigger_depth\(\) > 1/, "بلا تكرار لانهائي");
  const dec = MIG.slice(MIG.indexOf("function public.staff_profile_decide"), MIG.indexOf("$f$;", MIG.indexOf("function public.staff_profile_decide")));
  assert.doesNotMatch(dec, /update khatibs/, "النسخ إلى كشف الخطباء صار في المحفّز وحده");
  assert.match(dec, /if my_role\(\) is null or not dept_ok\('com_m'\)/, "كل موظفي القسم (JL-PROFILE-ALL)");
});

test("الخادم: الصندوق للموظف فقط، وطلباتي لجلسة البوابة، وبلا رقم مدني صريح", () => {
  assert.match(MIG, /grant execute on function public\.staff_portal_inbox\(\) to authenticated;/);
  assert.doesNotMatch(MIG, /grant execute on function public\.staff_portal_inbox\(\) to [^;]*anon/);
  assert.match(MIG, /portal_me_requests\(p_s text\)[\s\S]*pa_acc\(p_s, true\)/);
  assert.doesNotMatch(MIG.slice(MIG.indexOf("function public.staff_portal_inbox")), /'civil', [a-z]\.civil/);
  assert.match(MIG, /create trigger sr_notify after insert on public\.sermon_reports/);
  for (const d of ["drop trigger if exists pa_person_sync", "drop trigger if exists sr_notify", "drop function if exists public.staff_portal_inbox()", "drop function if exists public.portal_me_requests(text)"]) assert.ok(DOWN.includes(d), d);
  assert.doesNotMatch(DOWN, /drop table|drop column|delete from/i);
});

test("التكرار واضح: تجديد موافقتين مختلفتين للجالية نفسها ليس تكرارًا، والموافقة نفسها مرتين تكرار بنص مفهوم", () => {
  const a = it("renew", "2026-11-29", { sum: { doc: "2605-4218" } }), b = it("renew", "2026-11-30", { sum: { doc: "2605-4217" } });
  assert.ok(PIN.rank([a, b], T).every(x => !x.dup));
  const L = PIN.rank([a, it("renew", "2026-11-30", { sum: { doc: "2605-4218" } })], T);
  assert.ok(L.every(x => /مكرر: .+ تجديد للموافقة 2605-4218 نفسها/.test(x.dup)));
});
