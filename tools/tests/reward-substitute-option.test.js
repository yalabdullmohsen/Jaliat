const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const source = fs.readFileSync("src/modules/add9.js", "utf8");
const part = source.slice(source.indexOf("const srRecordingKey"), source.indexOf("function srProposal(fri"));
const name = { pri:"الخطيب الأول", bak:"الخطيب الثاني", sub:"خطيب <بديل>" };
const id = { pri:"000000000001", bak:"000000000002", sub:"000000000003" };
const F = ["2026-02-27","2026-03-06","2026-03-20"];
const friday = F[1], dept = "com_m", mosque = "مسجد تجريبي", comm = "جالية تجريبية";
const kh = { mosque, comm, pri:name.pri, pid:id.pri, bak:name.bak, bid:id.bak };
const swap = (fri, x={}) => ({ req_id:"req1", dept, kh_id:"kh", fri, sub_name:name.sub, sub_cid:id.sub, ...x });
const req = (x={}) => ({ id:"req1",status:"معتمد",source:"portal",kind:"استبدال خطيب",...x });
const rec = (n=name.pri,cid=id.pri,x={}) => ({dept,fri:friday,mosque,comm,khatib:n,path:"portal/synthetic/audio.m4a",secs:90,proof:{uploaded:"2026-03-06",bytes:90000,civil:cid},...x});
const fixture = (db = {}) => {
  const pending = [], writes = [], toast = [], errors=[];
  const data = { swap:[swap(friday)], request:[req()], ...db };
  const S={ me:{id:"staff"}, khatibs:new Map([["kh", {...kh}]]), canWrite:true };
  const SR = {pop:{dataset:{key:friday+"|kh"},querySelector:()=>null}};
  const $scope = () => dept;
  const sb={from(tbl){ const filters={}; return { select(){return this;},eq(k,v){ filters[k]=v;return this; },maybeSingle(){pending.push({tbl,filters});return Promise.resolve({data:data[tbl === "requests" ? "request" : "swap"][0]});} }; }};
  const ctx={S, SR, TODAY:"2026-04-03", jlSec:$scope, fmt:x=>x,nkey:s=>String(s||"").trim(),fsName:s=>String(s||"").replace(/^الشيخ /,"").trim(),
    icon:s=>s,esc:s=>String(s).replace(/</g,"&lt;").replace(/>/g,"&gt;"),sb,toasts:toast,toast:s=>toast.push(s),writeFail:e=>errors.push(e),
    srSet:(...a)=>writes.push(a),srPopClose:()=>{SR.pop=null;}};
  const X = new Function(...Object.keys(ctx),part+"\nreturn {SR_REC,SR_SUB,srSubRows,srAudioStatus,srSubOption,srConfirmApproved};")(...Object.values(ctx));
  X.SR_REC.key="staff|com_m|2026-03-06";
  X.SR_SUB.key="staff|com_m|2026-03-06";
  return {X,S,data,pending,writes,toast,errors};
};
test("البديل من اعتماد البوابة فقط؛ تحفظ الجمع القديمة وتستبعد الجمعة خارج المدة أو خارج القسم",()=>{
  const {X}=fixture();
  const rows=F.map(f=>swap(f));
  const manual=swap("2026-03-13",{req_id:null}), other=swap(friday,{dept:"daw_w",req_id:"other"}), revoked=swap("2026-03-27",{req_id:"revoked"});
  X.SR_SUB.rows=X.srSubRows([rows[1],manual,other,revoked],[...rows,manual,other,revoked], [req(),req({id:"other"}),req({id:"revoked",status:"ملغى"})], dept);
  assert.equal(X.SR_SUB.rows.size,1);
  assert.deepEqual(X.SR_SUB.rows.get(friday+"|kh"),{...rows[1],count:3,index:2,from:F[0],until:F[2]});
  const h=X.srSubOption(friday,"kh"); assert.match(h,/خطيب &lt;بديل&gt;/); assert.match(h,/2 من 3/); assert.match(h,/انتهت المدة/);
  assert.doesNotMatch(h,/selected|checked|disabled|000000000003/);
  assert.doesNotMatch(X.srSubOption("2026-03-13","kh"),/data-srw="approved"/);
});
test("إثبات الصوت مستقل عن الحضور؛ بيانات الصوت القديمة والمراجعة والغموض لها حالات مميزة",()=>{
  const {X,S}=fixture(), sub=swap(friday);
  X.SR_REC.data=[rec(),rec(name.bak,id.bak,{dept:"daw_w"}),rec(name.sub,id.sub,{proof:{},secs:55})];
  assert.equal(X.srAudioStatus(friday,"kh","pri",sub)[0],"yes");
  assert.equal(X.srAudioStatus(friday,"kh","bak",sub)[0],"no");
  assert.equal(X.srAudioStatus(friday,"kh","approved",sub)[0],"review");
  X.SR_REC.data=[rec(name.pri,id.pri,{proof:{uploaded:"2026-03-06",bytes:100,civil:id.pri,ref:"out"}})];
  assert.equal(X.srAudioStatus(friday,"kh","pri",sub)[0],"review");
  X.SR_REC.data=[rec()];
  S.khatibs.set("other",{...kh});
  assert.equal(X.srAudioStatus(friday,"kh","pri",sub)[0],"unknown");
  S.khatibs.set("other",{...kh,comm:"جالية مختلفة"});
  assert.equal(X.srAudioStatus(friday,"kh","pri",sub)[0],"yes");
  X.SR_REC.err=true;
  assert.equal(X.srAudioStatus(friday,"kh","pri",sub)[0],"unknown");
});
test("يحفظ الموظف البديل يدويًا فقط بعد إعادة التحقق من اعتماد الجمعة نفسها",async()=>{
  const s=swap(friday,{id:"slot"});
  const {X,writes,pending}=fixture({swap:[s]});
  X.SR_SUB.rows=X.srSubRows([s],[s],[req()],dept);
  assert.deepEqual(writes,[]);
  await X.srConfirmApproved(friday+"|kh",{disabled:false});
  assert.deepEqual(pending[0].filters,{id:"slot",dept,kh_id:"kh",fri:friday,req_id:"req1"});
  assert.deepEqual(writes,[[friday+"|kh","other",{name:name.sub,pid:id.sub}]]);
});
test("لا حفظ إذا أُلغي الاعتماد أو تبدل البديل منذ فتح القائمة",async()=>{
  const s=swap(friday,{id:"slot"});
  const {X,writes,toast}=fixture({swap:[s],request:[req({status:"ملغى"})]});
  X.SR_SUB.rows=X.srSubRows([s],[s],[req()],dept);
  await X.srConfirmApproved(friday+"|kh",{disabled:false,blur(){}});
  assert.equal(writes.length,0); assert.match(toast[0],/تغيّر اعتماد/);
});

test("ملف مفقود وهوية غير مؤكدة وشهر سابق لا تظهر كإثبات مطابق",()=>{
  const {X}=fixture(), sub=swap(friday);
  X.SR_REC.data=[rec(name.pri,id.pri,{proof:{uploaded:"2026-03-06",bytes:100,civil:id.pri,audio_gone:true}})];
  assert.equal(X.srAudioStatus(friday,"kh","pri",sub)[0],"no");
  X.SR_REC.data=[rec(name.pri,id.pri,{proof:{uploaded:"2026-03-06",bytes:100}})];
  assert.equal(X.srAudioStatus(friday,"kh","pri",sub)[0],"review");
  X.SR_REC.data=[rec()]; X.SR_REC.key="staff|com_m|2026-02-06";
  assert.equal(X.srAudioStatus(friday,"kh","pri",sub)[0],"unknown");
});
