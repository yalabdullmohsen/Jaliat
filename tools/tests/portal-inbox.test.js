// JL-LINK: «طلبات البوابة» صندوق واحد للموظف + مزامنة بيانات الشخص في قاعدة البيانات. بيانات وهمية فقط.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");
const SRC = rd("src/modules/add188.js");
const PIN = new Function("module", require("./kw-time.js") + SRC.slice(SRC.indexOf("/*PIN>*/"), SRC.indexOf("/*<PIN*/")) + "\nreturn PIN;")({});
const MIG = rd("docs/migrations/2026-12-01_central_link.sql");
const DOWN = rd("docs/migrations/2026-12-01_central_link.down.sql");
const T = "2026-12-01";
const it = (k, at, o = {}) => ({ k, id: k + at + (o.pk || ""), at: at + "T08:00:00Z", comm: "جالية تجريبية", pk: "p1", sum: {}, ...o });

test("الترتيب: الموافقة المنتهية أو القريبة أولًا، ثم الأقدم انتظارًا، والتقارير بعد الطلبات", () => {
  const L = PIN.rank([
    it("creport", "2026-11-01"),
    it("signup", "2026-11-30"),
    it("renew", "2026-11-28", { due: "2026-12-05" }),
    it("profile", "2026-11-20", { pk: "p2" }),
  ], T);
  assert.deepEqual(L.map(x => x.k), ["renew", "profile", "creport", "signup"]);
  assert.equal(L[0].score, 92, "تنتهي بعد 4 أيام");
  assert.equal(L[1].age, 11);
});

test("التكرار: طلبان معلّقان من النوع نفسه للشخص نفسه، والتقارير لا تُعد تكرارًا", () => {
  const L = PIN.rank([it("profile", "2026-11-29"), it("profile", "2026-11-30"), it("creport", "2026-11-29"), it("creport", "2026-11-30")], T);
  assert.equal(L.filter(x => x.k === "profile" && x.dup).length, 2);
  assert.equal(L.filter(x => x.k === "creport" && x.dup).length, 0);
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
  assert.deepEqual(PIN.link({ k: "renew", id: "9", sum: { doc: "2612-1" } }), { open: "#doc:2612-1" });
  assert.deepEqual(PIN.link({ k: "creport" }), { pvt: "reps" });
  assert.deepEqual(PIN.link({ k: "creport" }), { pvt: "reps" });
});

test("الرئيسية: عدد الطلبات يفتح «طلبات المنسقين»، وعدد الحسابات يفتح البوابة", () => {
  assert.match(SRC, /hookOn\("priorities", P0 => \{ const P = P0\.filter\(p => p\.act\?\.go !== "portal"\)/);
  assert.match(SRC, /\{ go:"inbox", l:"فتح الطلبات" \}[\s\S]*\{ go:"portal", f:\{ pvt:"" \}/);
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

test("كل طلب منسق مستقل حتى مع تطابق الجالية والنوع والموضوع أو مرجع التجديد", () => {
  const req = { sum: { kind:"جديد", subj:"درس ديني" } };
  const ren = { sum: { doc:"2605-4218" } };
  const original = [
    it("request", "2026-11-29", { ...req, id:"lesson-1", no:51 }),
    it("request", "2026-11-30", { ...req, id:"lesson-2", no:52 }),
    it("renew", "2026-11-29", { ...ren, id:"renew-1" }),
    it("renew", "2026-11-30", { ...ren, id:"renew-2" }),
  ];
  const L = PIN.rank(original, T);
  assert.equal(L.length, 4);
  assert.ok(L.every(x => !x.dup));
  assert.deepEqual(L.filter(x => x.k === "request").map(x => [x.no, PIN.link(x).open]), [[51, "#req:lesson-1"], [52, "#req:lesson-2"]]);
});

test("المنجزة تتبع الحفظ الفعلي؛ تحفظ التفريق بين الرد والموافقة", () => {
  const r=(id,status,kind,reply,done,dept="com_m",src="portal",at="2026-12-18")=>({id,dept,status,updated_at:at,data:{src,kind,reply,done}});
  const requests=[
     r("no-answer","جديد","استفسار","  "),
     r("legacy","جديد","استفسار","جواب مرئي بالبوابة"),
     r("completed","مكتمل","استفسار","جواب جديد"),
     r("waiting","بانتظار الموافقة","جديد","رُفع",( {at:"2026-12-18"} )),
     r("pending","جديد","حجز قاعة","نراجع مع الجهة"),
     r("rejected","مرفوض","حجز قاعة",""),
     r("cross-dept","مكتمل","استفسار","لا يظهر",null,"com_w"),
     r("staff-only","مكتمل","استفسار","لا يظهر",null,"com_m","staff"),
     r("old","مكتمل","استفسار","أقدم من العرض",null,"com_m","portal","2026-08-01"),
  ];
  const box=requests.filter(x=>x.dept==="com_m"&&x.data.src==="portal").map(x=>({k:"request",id:x.id,sum:{status:x.status}}));
  box.push({k:"pin",id:"other",stage:"set"});
  const v=PIN.partition(box,[{id:"sent",stage:"sent"},{id:"not-sent",stage:"tell"}],requests,"com_m","2026-09-21");
  assert.deepEqual(v.open.map(x=>x.id),["no-answer","other"]);
  assert.deepEqual(v.rep.map(x=>x.id),["pending"]);
  requests[4].data.portal_edit_at="2026-12-19";   // عدّل المنسق بعد الرد: يعود إلى ما لم يُرد عليه
  assert.equal(PIN.replied(requests[4]),false);
  delete requests[4].data.portal_edit_at;
  assert.deepEqual(v.done.map(x=>x.id),["legacy","completed","rejected"], "المرفوع للإدارة ليس مكتملًا (ط-47، 29/12/2026)");
  assert.deepEqual(v.followDone.map(x=>x.id),["sent"]);
  assert.match(PIN.requestState(requests[0]), /لم يُسجّل/);
  assert.match(PIN.requestState(requests[3]), /بانتظار الموافقة/);
  assert.match(PIN.requestState(requests[4]), /الإجراء لم يكتمل/);
  assert.match(PIN.requestState(requests[5]), /لا رد نصّي/);
});

test("تنبيه الاستلام ورسالة الرفع الآلية لا تُعدّان ردًا على الاستفسار",()=>{
 const r={status:"قيد المراجعة",data:{src:"portal",kind:"استفسار",reply:"تم استلام طلبكم، وجاري عمل اللازم."}};
 assert.equal(PIN.hasReply(r),false);
 assert.equal(PIN.requestDone(r),false);
 r.data.reply="رد كتبه الموظف";
 assert.equal(PIN.requestDone(r),true);
});
