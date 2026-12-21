const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../../src/modules',n),'utf8');
const ib=read('add231.js'), deleteSrc=ib.slice(ib.indexOf('const IB_DISCARD_BUSY'),ib.indexOf('function ibPupd'));
const staff=read("add11.js"), writeSrc=staff.slice(staff.indexOf("async function rqDeleteInquiry"),staff.indexOf("async function rqApprove"));
const nt=read('add150.js'), notice=nt.slice(nt.indexOf('const ntReqId'),nt.indexOf('const ntPushOff'));
const link=read('add14.js'), openReq=link.slice(link.indexOf('async function openNoticeRequest'),link.indexOf('window.addEventListener("hashchange"'));
const id='aaaaaaab-aaaa-4aaa-aaaa-aaaaaaaaaaaa', other='bbbbbbbc-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
const candidate={id,no:54,status:'قيد المراجعة',dept:'com_m',updated_at:'2026-12-21T03:30:00Z',data:{src:'portal',kind:'استفسار',subj:'دعوة تجريبية'}};
function discard({confirmed=true, response={id}, write=true}={}){
 const calls=[], events=[],r={...candidate};
 const t={disabled:false,isConnected:true},S={me:{id:'actor'},canWrite:write,reqs:[r,{id:other}],pin:[{k:'request',id},{k:'request',id:other}]};
 const q={delete(){calls.push('delete');return this},eq(...args){calls.push(args);return this},is(...args){calls.push(args);return this},select(){return this},async maybeSingle(){return {data:response}}};
 const c=vm.createContext({S,uiConfirm:async()=>confirmed,reqAccountScope:()=>S.me?.id||"",sb:{from:n=>{calls.push(n);return q}},rqNo:r=>'ط-'+r.no,toast:x=>events.push(x),render:()=>events.push('render'),ibBadges:()=>{},writeFail:()=>events.push('error'),OB:{list:[{kind:'request_reply',view:'inbox',ref:'ط-54'},{kind:'request_reply',view:'portal',ref:'ط-54'}]},RD:{list:[{kind:'coord_request',view:'inbox',ref:id}]},TX:{all:[{ref:'rq:'+id},{ref:'rq:'+other}],list:[]}});
 vm.runInContext(writeSrc+deleteSrc,c);return {c,calls,events,t,r};
}
test('الحذف السريع لا يشمل إجراءً قائمًا أو حجزًا أو نشاطًا، ويطلب تأكيدًا', async()=>{
 const m=discard({confirmed:false});assert.equal(m.c.ibCanDiscard(candidate),true);
 for(const f of [{src:'staff'},{kind:'جديد'},{kind:'حجز قاعة'},{doc:'ref'},{act_ref:'ref'},{acts:[{}]},{permits:['id']}])assert.equal(m.c.ibCanDiscard({...candidate,data:{...candidate.data,...f}}),false);
 for(const status of ['معتمد','مكتمل','بانتظار الموافقة','مرفوض'])assert.equal(m.c.ibCanDiscard({...candidate,status}),false);
 await m.c.ibDiscardRequest(id,m.t);assert.deepEqual(m.calls,[]);
 assert.equal(m.c.ibCanDiscard({...candidate,data:{...candidate.data,reply:"رد سابق"}}),true);
 assert.equal(m.c.ibCanDiscard({...candidate,files:["fixture.pdf"]}),false);
 const v=discard({write:false});await v.c.ibDiscardRequest(id,v.t);assert.deepEqual(v.calls,[]);
});
test('يحذف السجل المحدد فقط بعد عودة تأكيد الخادم ويزيله من قوائم العمل',async()=>{
 const m=discard();await m.c.ibDiscardRequest(id,m.t);
 for(const [key,value] of [['id',id],['status',candidate.status],['updated_at',candidate.updated_at],['dept',candidate.dept],['data->>kind','استفسار']])
  assert.ok(m.calls.some(x=>Array.isArray(x)&&x[0]===key&&x[1]===value));
 assert.equal(m.c.S.reqs.length,1);assert.equal(m.c.S.pin.length,1);
 assert.equal(m.c.OB.list.length,1);assert.equal(m.c.OB.list[0].view,'portal');
 assert.equal(m.c.RD.list.length,0);assert.equal(m.c.TX.all.length,1);
 const conflict=discard({response:null});await conflict.c.ibDiscardRequest(id,conflict.t);
 assert.equal(conflict.c.S.reqs.length,2);assert.ok(!conflict.events.includes('render'));
});
function makeNtf(){
 const scope='authorized:dept', old='2026-12-20T10:00:00Z';
 const c=vm.createContext({S:{reqs:[{id,no:54}],reqLoadedScope:scope,reqLoadedAt:Date.parse("2026-12-21T00:00:00Z")},reqAccountScope:()=>scope,arAgo:()=>"",esc:s=>String(s),nKind:()=>["","i-inbox"],rqNo:r=>"ط-"+r.no,arCount:(n,k)=>n+" "+k});
 vm.runInContext(notice+'\nthis.fn={ntReqId,ntVisible,ntActionLabel,ntMerge,ntGroup,ntCard};',c);
 return {c,api:c.fn,row:{id:1,kind:'request_new',title:'طلب وارد جديد',link:'#req:'+id,created_at:old}};
}
test('الإشعار يفتح الطلب الصحيح برقم واضح ولا يدمج طلبات مختلفة',()=>{
 const {api,row}=makeNtf(), row2={...row,id:2,link:'#req:'+other};
 assert.equal(api.ntMerge([row,row2]).length,2);
 assert.match(api.ntCard(row,'--gold'),/data-nlink="#req:aaaaaaab[^]*ط-54[^]*فتح الطلب/);
 assert.equal(api.ntActionLabel({link:'#inbox'}),'عرض الطلبات');
 assert.equal(api.ntActionLabel({link:'#req:invalid'}),'');
 assert.match(api.ntGroup([{...row,kind:'request_waiting',link:'#inbox',body:'وصف متكرر'},{...row,id:2,kind:'request_waiting',link:'#inbox',body:'وصف متكرر'}],'--gold').split('</summary>')[0],/طلبات تنتظر المراجعة/);
});
test('إشعار طلب محذوف لا يظهر بعد التحميل، والإشعار الجديد الذي سبق جلب البيانات يبقى متاحًا',()=>{
 const {api,row,c}=makeNtf();
 assert.equal(api.ntVisible(row),true);
 assert.equal(api.ntVisible({...row,link:'#req:'+other}),false);
 assert.equal(api.ntVisible({...row,link:'#req:'+other,created_at:'2026-12-21T01:00:00Z'}),true);
 c.S.reqLoadedScope='old-account';
 assert.equal(api.ntVisible({...row,link:'#req:'+other}),true);
});
test('الرابط لا يفتح نموذجًا شبحًا ولا يفتح طلبًا تحت حساب تبدّل أثناء التحميل',async()=>{
 let scope='account-A',later;const opened=[],S={reqs:[],view:'home'};
 const c=vm.createContext({S,reqAccountScope:()=>scope,loadReqs:()=>new Promise(r=>{later=r}),go:x=>opened.push(x),reqForm:x=>opened.push(x),toast:x=>opened.push(x)});
 vm.runInContext(openReq,c);
 const busy=c.openNoticeRequest(id);scope='account-B';S.reqs=[{id}];later(true);await busy;
 assert.deepEqual(opened,[]);
 await c.openNoticeRequest(id);assert.deepEqual(opened,['inbox',id]);
 S.reqs=[];const gone=c.openNoticeRequest(other);later(true);await gone;assert.match(opened.at(-1),/الطلب غير متاح/);
});
