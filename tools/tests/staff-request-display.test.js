const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.join(__dirname,'../../src/modules',n),'utf8');
const s=read('add360.js');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function model({kind='جديد',value='المرفق المطلوب لم يصل',fail=false,canWrite=true}={}){
 const item={id:'example',status:'جديد',updated_at:'2026-12-20',data:{kind,src:'portal',previous:true}};
 const writes=[],filters=[],notices=[], input={value,focus(){notices.push('focus')}}, send={dataset:{rd5:'send'}};
 const button={dataset:{rd5:'no'},closest:()=>({querySelectorAll:()=>[button,send]})};
 send.closest=button.closest;
 const result={id:item.id,data:null,status:null,updated_at:''};
 const query={update(data){writes.push(data);Object.assign(result,data);return this;},eq(...f){filters.push(f);return this;},select(){return this;},async maybeSingle(){return {data:fail?null:result};}};
 const c=vm.createContext({esc,S:{reqs:[item],form:{id:item.id},canWrite},$:()=>input,rqKind:x=>x.data.kind,rq5Inq:x=>x.data.kind==='استفسار',rq5Open:()=>item.status==='جديد',sb:{from:()=>query},toast:x=>notices.push(x),render(){},closeDrawer(){},reqForm(){},writeFail(){notices.push('error')}});
 new vm.Script(s.slice(s.indexOf('const rd5WhoList'),s.indexOf('/* التجديد'))+s.slice(s.indexOf('async function rd5Reply'),s.indexOf('document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-rd5]")'))+'\nthis.renderWho=rd5WhoList;').runInContext(c);
 return {c,item,writes,filters,notices,button,send};
}
test('زر الرفض يحفظ الحالة والسبب معًا من أول ضغطة ويحمي من تعارض الحفظ',async()=>{
 const {c,item,writes,filters,button}=model();
 await c.rd5Reply(button);
 assert.equal(writes.length,1);assert.equal(writes[0].status,'مرفوض');assert.equal(writes[0].data.reply,'المرفق المطلوب لم يصل');
 assert.equal(writes[0].data.previous,true);assert.equal(item.status,'مرفوض');
 assert.deepEqual(filters,[['id','example'],['status','جديد'],['updated_at','2026-12-20']]);
});
test('لا رفض بلا سبب أو صلاحية أو عبر مسار القاعة المخصص',async()=>{
 for(const config of [{value:'  '},{canWrite:false},{kind:'حجز قاعة'},{kind:'استبدال خطيب'},{kind:'استفسار'}]){
  const {c,writes,button}=model(config);await c.rd5Reply(button);assert.equal(writes.length,0);
 }
});
test('الرد على الاستفسار يغلقه في الحفظ نفسه',async()=>{
 const {c,item,writes,send}=model({kind:'استفسار'});await c.rd5Reply(send);
 assert.equal(writes.length,1);assert.equal(writes[0].status,'مكتمل');assert.equal(item.data.reply,'المرفق المطلوب لم يصل');
});
test('الإخفاق يعيد الزرين، والرد العادي لا يرفض الطلب',async()=>{
 let t=model({fail:true});await t.c.rd5Reply(t.button);assert.equal(t.item.status,'جديد');assert.equal(t.button.disabled,false);assert.equal(t.send.disabled,false);
 t=model();await t.c.rd5Reply(t.send);assert.equal(t.writes[0].status,undefined);assert.equal(t.item.data.reply,'المرفق المطلوب لم يصل');assert.ok(!t.notices.includes('error'));
});
test('حقول مقدم الطلب أسطر مستقلة، والهاتف معزول الاتجاه والنص مهرب',()=>{
 const {c}=model(); const h=c.renderWho([['الاسم','اسم عربي مركّب'],['الهاتف','+000 12 34'],['الموضوع','<عنوان>']]);
 assert.match(h,/<div><dt>الاسم<\/dt><dd><bdi dir="auto">اسم عربي مركّب/);
 assert.match(h,/<div><dt>الهاتف<\/dt><dd><bdi dir="ltr" class="rd5-who-tel">\+000 12 34/);
 assert.match(h,/&lt;عنوان&gt;/);
 const css=read('add360.css');assert.match(css,/\.rd5-who-tel\{white-space:nowrap/);
 assert.doesNotMatch(s,/who\.classList\.add\("two"\)/);
});
test('لوحة الموظف لا تطلب مسار إدارة المساجد للأنواع الثلاثة',()=>{
 const h=read('add43.js');const c=vm.createContext({});
 const src=h.slice(h.indexOf('const staffReqHasJourney'),h.indexOf('reqFormHook(async function(id)',h.indexOf('const staffReqHasJourney')));
 new vm.Script(src+'\nthis.check=staffReqHasJourney;').runInContext(c);
 for (const kind of ['استفسار','حجز قاعة','استبدال خطيب'])assert.equal(c.check({data:{kind}}),false);
 assert.equal(c.check({data:{kind:'جديد'}}),true);
 assert.match(h,/!staffReqHasJourney\(r\)\) return;\s*const \{ data \} = await sb\.rpc\("req_journey"/);
});
