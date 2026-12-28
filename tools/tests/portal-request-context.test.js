const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const PN=require('../../portal-nav.js');
const html=fs.readFileSync(path.join(__dirname,'../../portal.html'),'utf8');
const source=html.slice(html.indexOf('/* v385:'),html.indexOf('/* الرئيسية */'));
const make=(opts={})=>{
 const app={set innerHTML(_){this.firstElementChild={get isConnected(){return app.firstElementChild===this;}};}};
 const c=vm.createContext({e:s=>String(s??'').replace(/[&<>"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x])),_t:(s,...a)=>s.replace(/\{(\d+)\}/g,(_,i)=>a[i]),fd:s=>s||"", t12:()=>"", waCard:()=>"", LG:"ar", console:{warn(){}}, $:()=>app,...opts});
 new vm.Script('const JR_D={},JR_I=[];'+source).runInContext(c);
 return c;
};
const rows=[{mosque:'مسجد البيان',lecturer:'أحمد سالم',title:'درس العقيدة'},{mosque:'مسجد النور',lecturer:'محمد حسن',title:'درس الفقه'}];
const q={no:891,kind:'جديد',stage:'قيد الدراسة',subj:'طلب درس',reply:'أرفق الملف',activity_context:rows};
test('رقم ثابت وسياق كل نشاط قبل رد القسم، بلا خلط بين الطلبات',()=>{
 const c=make(), out=c.reqRow(q);
 assert.match(out,/ط-891/);
 assert.match(out,/مسجد البيان[^]*أحمد سالم[^]*مسجد النور[^]*محمد حسن[^]*أرفق الملف/);
 const other=c.reqRow({...q,no:892,activity_context:[{mosque:'مسجد السالم'}]});
 assert.match(other,/ط-892[^]*مسجد السالم[^]*—/);
 assert.doesNotMatch(other,/أحمد سالم|مسجد البيان/);
});
test('رد القسم يبقى ظاهرًا داخل الرحلة العادية أو إذا تعذّر تحميلها',()=>{
 const c=make();
 for (const j of [null,{cur:0,stages:[{t:'استلم الطلب',at:'2026-12-21'},{t:'بانتظار الاستكمال'}]},{rejected:true,stages:[{t:'استلم الطلب'},{t:'رفض'}]}]){
  const out=c.vJourney(q,j); assert.match(out,/ط-891[^]*مسجد البيان[^]*أرفق الملف/);
  assert.equal(out.split('أرفق الملف').length,2);
 }
});
test('لا تخمين عند غياب الحقول، وتهريب النص الشخصي',()=>{
 const c=make();
 assert.equal(c.reqContext({}),"");
 assert.equal(c.reqContext({activity_context:"not an array"}),"");
 const out=c.reqRow({...q,reply:'<img src=x>',activity_context:[null,{mosque:'<script>',lecturer:'<b>'}]});
 assert.doesNotMatch(out,/<script>|<img src=x>/); assert.match(out,/&lt;script&gt;[^]*&lt;b&gt;[^]*&lt;img/);
});
test('البحث برقم الطلب أو المسجد أو المحاضر ورفض خلط صفين داخل الطلب',()=>{
 const D={requests:[q,{...q,no:892,activity_context:[{mosque:'مسجد السالم',lecturer:'سعد'}]}]};
 assert.equal(PN.search('ط-٨٩١',D)[0].id,891);
 assert.equal(PN.search('891',D)[0].id,891);
 assert.equal(PN.search('مسجد النور',D)[0].id,891);
 assert.equal(PN.search('محمد حسن',D)[0].id,891);
 assert.equal(PN.search('سعد',D)[0].id,892);
 assert.deepEqual(PN.search('البيان محمد حسن',D),[]);
});
test('لا يُعرض ردّ متأخر بعد تبديل الجلسة أو فتح طلب آخر',async()=>{
 const pending=[],rendered=[],c=make({I:{requests:[q,{...q,no:892}]},S_:'first',rpc:()=>new Promise(r=>pending.push(r)),draw:x=>rendered.push(x)});
 const first=c.openJourney(891), second=c.openJourney(892);
 const j={stages:[{t:'تم'},{t:'التالي'}]};
 pending[1](j); await second; pending[0](j); await first;
 assert.equal(rendered.length,1);assert.match(rendered[0],/ط-892/);
 const third=c.openJourney(891); c.S_='next';pending[2](j);await third;assert.equal(rendered.length,1);
});
test('الاستفسارات والقاعات واستبدال الخطيب تفاصيل مستقلة ولا تستدعي مسار المساجد', async()=>{
 const kinds=['استفسار','حجز قاعة','استبدال خطيب'];
 const requests=kinds.map((kind,i)=>({...q,kind,no:900+i,status:'قيد المراجعة',stage:'أُرسل إلى إدارة المساجد'}));
 const out=[],c=make({I:{requests},S_:'session',rpc:()=>assert.fail('no journey RPC'),draw:h=>out.push(h)});
 for(const req of requests) await c.openJourney(req.no);
 for(const [i,h] of out.entries()){
  assert.match(h,new RegExp(kinds[i]+'[^]*قيد المراجعة[^]*أرفق الملف'));
  assert.doesNotMatch(h,/رحلة الطلب|إدارة المساجد|jr-bar/);
  assert.doesNotMatch(c.reqRow(requests[i]),/إدارة المساجد/);
 }
});
