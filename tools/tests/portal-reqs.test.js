// JL-LINK: «طلباتي» في البوابة بكل أنواع الطلبات وحالاتها. بيانات وهمية فقط.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const PR = require("../../portal-reqs.js");
const rd = p => fs.readFileSync(require.resolve("../../" + p), "utf8");

test("الدمج: الطلبات العامة والبقية في قائمة واحدة، الأحدث أولًا، وثمانية حدًا", () => {
  const R = [{ no: 5, at: "2026-11-25T08:00:00Z" }, { no: 6, date: "2026-11-30" }];
  const X = [{ k: "renew", id: "2026-0001", at: "2026-11-28T08:00:00Z", st: "w" }, { k: "creport", id: 3, at: "2026-11-29T08:00:00Z", st: "ok" }];
  assert.deepEqual(PR.merge(R, X).map(x => x.k + (x.q ? x.q.no : "")), ["request6", "creport", "renew", "request5"]);
  assert.equal(PR.merge(Array.from({ length: 12 }, (_, i) => ({ no: i, at: "2026-11-0" + (i % 9 + 1) }))).length, 8);
});

test("الحالة الموحّدة لكل نوع", () => {
  assert.deepEqual(PR.pill({ k: "profile", st: "w" }), ["قيد المراجعة", null, "w"]);
  assert.deepEqual(PR.pill({ k: "creport", st: "w" }), ["بانتظار اطّلاع القسم", null, "w"]);
  assert.deepEqual(PR.pill({ k: "renew", st: "ok", no: 41 }), ["أُحيل إلى الطلب {0}", 41, ""]);
  assert.deepEqual(PR.pill({ k: "profile", st: "no" }), ["مرفوض", null, "no"]);
  assert.deepEqual(PR.pill({ k: "profile", st: "mu" }), ["ملغى", null, "mu"]);
  assert.equal(PR.pending([{ st: "w" }, { st: "ok" }, { st: "w" }]), 2);
});

test("العنوان: التجديد وعدمه بالموافقة، وتحديث بياناتي بالحقول", () => {
  assert.deepEqual(PR.title({ k: "renew", id: "2026-0001", answer: "نعم" }), ["تجديد الموافقة {0}", "2026-0001"]);
  assert.deepEqual(PR.title({ k: "renew", id: "2026-0001", answer: "لا" }), ["عدم تجديد الموافقة {0}", "2026-0001"]);
  assert.deepEqual(PR.title({ k: "profile", fields: ["phone", "iban"] }), ["تحديث بياناتي", null, ["رقم الهاتف", "الآيبان"]]);
});

test("التحميل: الفشل يظهر شريط «غير محدّث» ولا يُبتلع، والتحديث حي كل 60 ثانية", () => {
  const S = rd("portal-reqs.js");
  assert.match(S, /catch \(x\) \{\s*if \(active\(state\)\) staleSet\("reqs", x/);
  assert.match(S, /setInterval\(\(\) => \{ if \(S_ && !document\.hidden && tab === "home"\) load\(true\); \}, 60e3\)/);
  assert.match(rd("portal.html"), /<script defer src="portal-reqs\.js\?v=9"><\/script>/);
  assert.match(rd("tools/check-portal-i18n.py"), /'portal-reqs\.js'/);
});

test("الشارة «قيد المراجعة» (.pill.w) لا ترث حشو حاوية الصفحة .w", () => {
  const css = rd("portal.html") + rd("portal-nav.css");
  assert.doesNotMatch(css, /(^|[}\s,])\.w\{/m, "حاوية الصفحة main.w فقط");
  assert.match(css, /main\.w\{max-width:680px/);
});

test("صف الطلب القابل للضغط (.rowb) بعرض البطاقة كاملًا", () => {
  assert.match(rd("portal.html"), /\.rowb\{all:unset;display:block;width:100%;box-sizing:border-box;cursor:pointer\}/);
});

test("التجديد: إذا أكّد الموظف الطلب يرى المنسق «جاري عمل اللازم»، وقبله «قيد المراجعة»", () => {
  assert.equal(PR.pill({ k: "renew", answer: "نعم", st: "w", staff: "جاري عمل اللازم" })[0], "جاري عمل اللازم");
  assert.equal(PR.pill({ k: "renew", answer: "نعم", st: "w" })[0], "قيد المراجعة");
});

test("عرض الكل يسترجع الطلبات الأقدم المتاحة، والمرشح لا يعد الرد الفارغ", () => {
  const R = Array.from({length:12}, (_, i)=>({ no:i+1, date:"2026-12-"+String(i+1).padStart(2,"0"), reply:i===0?"رد على طلب أقدم":i===11?"  ":"" }));
  const X=[{k:"profile",at:"2026-12-02",reason:"رد على تحديث البيانات"}];
  assert.equal(PR.list(R,X).rows.length,8);
  assert.equal(PR.list(R,X,{all:true}).rows.length,13);
  const L=PR.list(R,X,{replies:true});
  assert.equal(L.total,13);
  assert.equal(L.replies,2);
  assert.deepEqual(L.rows.map(x=>x.k),["profile","request"]);
  assert.equal(L.rows[1].q.no,1);
});

function mounting() {
  const vm=require("node:vm"), waits=[],req=[],stale=[],listeners={},refresh=[];
  const button=key=>({dataset:{mrFilter:key},setAttribute(k,v){this[k]=v;}});
  const all=button("all"), replies=button("replies");
  const els={"mr-card":{innerHTML:""}, "mr-tools":{querySelector:q=>q.includes('"all"')?all:replies}};
  const c=vm.createContext({
    window:{}, vHome:()=>"",vHomeSh:()=>"",SH:()=>false,I:{requests:[]},S_:"fixture-A",tab:"home",
    document:{hidden:false,addEventListener:(k,f)=>{listeners[k]=f;}},setInterval:(f)=>{listeners.tick=f;},setTimeout:f=>waits.push(f),
    $:k=>els[k],_t:k=>k,e:v=>String(v),fd:()=>"", reqRow:x=>'<row>'+x.no+':'+(x.reply||"")+'</row>',
    rpc:(f,p)=>new Promise((resolve,reject)=>req.push({session:p.p_s,resolve,reject})),
    reload:()=>new Promise(resolve=>refresh.push({session:c.S_,resolve})),
    staleOk:()=>{},staleSet:(_,e)=>stale.push(e.message)
  });
  vm.runInContext(rd("portal-reqs.js"),c);
  const display=()=>{c.vHome();return waits.shift()();};
  const click=b=>listeners.click({target:{closest:()=>b}});
  return {c,req,els,display,stale,click,all,replies,listeners,refresh};
}
test("الرد المتأخر من الحساب السابق لا يظهر ولا يعطّل تحميل الحساب الجديد", async () => {
  const m=mounting(), a=m.display();
  m.c.S_="fixture-B";m.c.I={requests:[{no:11,reply:"رد الحساب الحالي"}]};const b=m.display();
  assert.deepEqual(m.req.map(x=>x.session),["fixture-A","fixture-B"]);
  m.req[1].resolve({ok:true,items:[{k:"profile",reason:"بيان الحساب الحالي"}]});await b;
  m.req[0].resolve({ok:true,items:[{k:"profile",reason:"رد الحساب السابق"}]});await a;
  assert.match(m.els["mr-card"].innerHTML,/رد الحساب الحالي/);
  assert.match(m.els["mr-card"].innerHTML,/بيان الحساب الحالي/);
  assert.doesNotMatch(m.els["mr-card"].innerHTML,/رد الحساب السابق/);
  assert.deepEqual(m.stale,[]);
});
test("المرشح يفتح الردود الأقدم ولا ينتقل إلى حساب آخر، ولا طلب شبكة داخل التفاصيل", async () => {
  const m=mounting();
  m.c.I={requests:Array.from({length:10},(_,i)=>({no:i+1,date:"2026-12-"+String(i+1).padStart(2,"0"),reply:i===0?"رد قديم":""}))};
  const done=m.display();m.req[0].resolve({ok:true,items:[]});await done;
  assert.doesNotMatch(m.els["mr-card"].innerHTML,/رد قديم/);
  m.click(m.all);
  assert.equal(m.all["aria-pressed"],"true");
  assert.match(m.els["mr-card"].innerHTML,/رد قديم/);
  m.click(m.replies);
  assert.equal(m.replies["aria-pressed"],"true");
  assert.match(m.els["mr-card"].innerHTML,/رد قديم/);
  assert.equal((m.els["mr-card"].innerHTML.match(/<row>/g)||[]).length,1);
  delete m.els["mr-card"];
  m.listeners.tick();
  assert.equal(m.req.length,1);
  m.els["mr-card"]={innerHTML:""};
  m.c.S_="other";m.c.I={requests:[{no:20}]};const next=m.display();
  m.req[1].resolve({ok:true,items:[]});await next;
  assert.equal(m.replies["aria-pressed"],"false");
  assert.match(m.els["mr-card"].innerHTML,/<row>20:/);
  assert.doesNotMatch(m.els["mr-card"].innerHTML,/رد قديم/);
});

test("عند الرجوع للبوابة يتحدث رد الطلب العادي دون فقدان المرشح أو طلبات مكررة", async () => {
  const m=mounting();
  m.c.I={requests:[{no:77,reply:""},{no:78,reply:"رد سابق"}]};
  const first=m.display();m.req[0].resolve({ok:true,items:[]});await first;
  m.click(m.replies);
  assert.equal(m.replies["aria-pressed"],"true");
  const task=m.listeners.visibilitychange();
  await m.listeners.visibilitychange();
  assert.equal(m.refresh.length,1);
  m.c.I={requests:[{no:77,reply:"رد جديد"},{no:78,reply:"رد سابق"}]};
  m.refresh[0].resolve();
  await new Promise(setImmediate);
  assert.equal(m.req.length,2);
  assert.match(m.els["mr-card"].innerHTML,/رد جديد/);
  m.req[1].resolve({ok:true,items:[]});await task;
  assert.equal(m.replies["aria-pressed"],"true");
  assert.match(m.els["mr-card"].innerHTML,/رد جديد/);
  await m.listeners.visibilitychange();assert.equal(m.refresh.length,1);
});
test("لا يحدث العرض إذا غادر المنسق الشاشة أو بدّل حسابه أثناء التحديث", async () => {
  const m=mounting(), task=m.listeners.visibilitychange();
  assert.equal(m.refresh.length,1);
  m.c.S_="another";
  delete m.els["mr-card"];
  m.refresh[0].resolve();await task;
  assert.equal(m.req.length,0);
});
