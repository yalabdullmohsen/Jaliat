const fs=require('node:fs'), http=require('node:http'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require(process.env.PW || 'playwright');
const root=path.resolve(__dirname,'../..'), output=process.env.EVIDENCE;
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
(async()=>{
 const srv=http.createServer((q,r)=>{
  const u=new URL(q.url,'http://127.0.0.1');
  const name=path.resolve(root,'.'+u.pathname);
  if(!name.startsWith(root+path.sep)) {r.writeHead(404);return r.end();}
  if (/\/(vendor\/supabase-js@[^/]+\/supabase\.js)$/.test(u.pathname)){r.writeHead(200,{'Content-Type':mime['.js']});return r.end('');}
  fs.readFile(name,(e,b)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'Content-Type':mime[path.extname(name)]||'application/octet-stream'});
   r.end(/\.html$/.test(name)?String(b).replace(/ integrity="[^"]*"/g,''):b);});
 });
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
 const base='http://127.0.0.1:'+srv.address().port;let b;
 try{
 b=await chromium.launch();
 for(const w of [390,1440]){
  const ctx=await b.newContext({viewport:{width:w,height:900},serviceWorkers:'block',locale:'ar',timezoneId:'Asia/Kuwait'});
  await ctx.route(u=>u.origin!==base,rt=>rt.fulfill({status:200,contentType:/css|fonts\.googleapis/.test(rt.request().url())?'text/css':'application/javascript',body:''}));
  await ctx.addInitScript(()=>{localStorage.setItem('uid','u1');localStorage.setItem('start91:u1','1');sessionStorage.setItem('sri-retry','1');});
  for(const f of ['seed.js','fake.js'])await ctx.addInitScript({path:path.join(__dirname,f)});
  const p=await ctx.newPage();const runtime=[];p.on('pageerror',e=>runtime.push(e.message));
  await p.goto(base+'/index.html');
  await p.waitForFunction(()=>typeof rd5Build==='function' && !!S.me?.active,undefined,{timeout:15000});
  await p.evaluate(async()=>{
   document.getElementById('tg')?.remove();
   const seeded={id:101,dept:'com_m',status:'جديد',created_at:'2026-12-20T09:00:00Z',data:{src:'portal',kind:'استفسار',comm:'جالية تجريبية',subj:'طلب اختبار اصطناعي'}};
   window.__DB.requests.push(seeded);S.reqs=[seeded];window.__DB.missingTables=['request_log'];await reqForm(seeded.id);
  });
  const log=p.locator('[data-rd5="log"]'),retry=log.getByRole('button',{name:'إعادة تحميل السجل'});
  await retry.waitFor();assert.equal(await retry.isEnabled(),true);
  assert.match(await log.getByRole('status').innerText(),/المعلومات التالية من الطلب نفسه فقط/);
  assert.equal(await log.getByText('أرسل المنسق الطلب',{exact:true}).count(),1);
  await retry.focus();assert.equal(await retry.evaluate(el=>el===document.activeElement),true);
  if(output){fs.mkdirSync(output,{recursive:true});await log.screenshot({path:path.join(output,`integrated-history-${w}.png`)});}
  await p.evaluate(()=>{window.__DB.missingTables=[];window.__DB.request_log=[{id:1,dept:jlSec(),req_id:S.form.id,status:'حالة اختبار مؤكدة',at:'2026-12-20T10:00:00Z'}];});
  await retry.press('Enter');await log.getByText('الحالة: حالة اختبار مؤكدة',{exact:true}).waitFor();
  assert.equal(await retry.count(),0);assert.deepEqual(runtime,[]);
  await p.goto(base+'/portal.html');
  assert.equal(await p.locator('html').getAttribute('dir'),'rtl');
  assert.equal(await p.locator('input[type=password]').count()>0,true);
  if(output)await p.screenshot({path:path.join(output,`coordinator-sign-in-${w}.png`)});
  console.log('PASS Chromium',w,'staff request recovery via keyboard and coordinator sign-in page markup');
  await ctx.close();
 }
 }finally{try{if(b)await b.close();}finally{await new Promise(ok=>srv.close(ok));}}
})().catch(e=>{console.error(e);process.exitCode=1});
