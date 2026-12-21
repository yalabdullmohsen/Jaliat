const {test}=require("node:test"), assert=require("node:assert/strict"), fs=require("node:fs");
const source=fs.readFileSync("src/modules/add340.js","utf8");
const chunk=source.slice(source.indexOf("const RQ340_DONE"),source.indexOf("function rq340Flow"));
const row=(id,user,extra={})=>({id,no:66,status:"جديد",dept:"com_m",...extra,data:{owner:{id:user,at:"2026-12-21T16:00:00Z"},kind:"حجز قاعة",...extra.data}});
function fixture(){
 const storage=new Map(),S={me:{id:"a"},reqLoadedScope:"a:com_m",reqs:[]};
 const ctx={S,reqAccountScope:()=>S.me.id+":com_m",jlSec:()=>"com_m",document:{addEventListener(){}},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},rqNo:r=>"ط-"+r.no,
  esc:v=>String(v).replace(/</g,"&lt;").replace(/"/g,"&quot;")};
 return { S, api:new Function(...Object.keys(ctx),chunk+"return {rq340Tasks,rq340TaskCards,rq340Notices,rq340NoticeRead,rq340NoticeHtml};")(...Object.values(ctx)) };
}
test("الطلب المسند يظهر مرة واحدة لصاحبه فقط وفي القسم الحالي",()=>{
 const {api,S}=fixture();S.reqs=[row("a1","a"),row("a1","a"),row("b1","b"),row("d","a",{dept:"com_w"}),row("done","a",{status:"مرفوض"}),row("done2","a",{data:{done:{at:"today"}}})];
 assert.deepEqual(api.rq340Tasks().map(x=>x.id),["a1"]);
 assert.deepEqual(api.rq340Tasks("b").map(x=>x.id),["b1"]);
 assert.match(api.rq340TaskCards(api.rq340Tasks()),/data-jl-assigned-open="a1"/);
 assert.doesNotMatch(api.rq340NoticeHtml(true),/b1/);
});
test("إعادة الإسناد والإغلاق تزيلان المهمة، ولا تقرأ الواجهة دفعة حساب سابق",()=>{
 const {S,api}=fixture();S.reqs=[row("a1","a")];assert.equal(api.rq340Tasks().length,1);
 S.reqs=[row("a1","b")];assert.equal(api.rq340Tasks().length,0);
 S.me.id="b";assert.equal(api.rq340Tasks().length,0);
 S.reqLoadedScope="b:com_m";assert.equal(api.rq340Tasks().length,1);
 S.reqs[0].status="معتمد";assert.equal(api.rq340Notices().length,0);
});
test("قراءة إشعار الإسناد لا تغلق الطلب؛ الإسناد مجددًا يظهر كجديد",()=>{
 const {S,api}=fixture();S.reqs=[row("a1","a")];
 assert.equal(api.rq340Notices()[0].unread,true);
 api.rq340NoticeRead(S.reqs);assert.equal(api.rq340Notices()[0].unread,false); assert.equal(api.rq340Tasks().length,1);
 S.reqs[0].data.owner.at="2026-12-21T16:15:00Z";assert.equal(api.rq340Notices()[0].unread,true);
});
