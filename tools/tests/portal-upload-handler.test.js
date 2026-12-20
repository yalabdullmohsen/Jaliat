const assert = require('node:assert/strict');
const { test } = require('node:test');
const { stripTypeScriptTypes } = require('node:module');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { runInNewContext } = require('node:vm');
const src = readFileSync(path.join(__dirname, '../../supabase/functions/portal-upload/index.ts'), 'utf8');
const code = stripTypeScriptTypes(src.replace(/^import \{ createClient \} from "[^"]+";$/m,''));
const doc = {s:'synthetic-session',type:'application/pdf',size:72};
const audio = {...doc,type:'audio/webm; codecs=opus'};
function setup(o={}) {
  const calls=[];
  let handler;
  const success = {data:{signedUrl:'https://fixture.invalid/signed',token:'fixture-upload'},error:null};
  const fixtures = {
    portal_sessions:o.session ?? {data:{account_id:'fixture',expires:'2099-01-01T10:00:00Z'},error:null},
    portal_accounts:o.account ?? {data:{id:'fixture',active:true,role:o.role||'منسق'},error:null}
  };
  const fake = {
    from(table) { calls.push(table); return {select(){return this},eq(){return this},async maybeSingle(){return fixtures[table];}}; },
    async rpc(name,args) { calls.push(name); assert.equal(args.p_acc,'fixture'); return o.gate ?? {data:null,error:null}; },
    storage:{from(bucket){assert.equal(bucket,'requests');return {async createSignedUploadUrl(p){calls.push('sign'); assert.match(p,/^portal\/fixture\//); return o.storage ?? success;}};}}
  };
  runInNewContext(code,{ createClient:()=>{calls.push('client');return fake;},Deno:{env:{get(){return 'synthetic';}},serve(fn){handler=fn;}},Request,Response,crypto });
  return {calls, async send(body=doc,method='POST',raw=false) { return handler(new Request('https://fixture.invalid/',{method, ...(method==='POST'?{body:raw?body:JSON.stringify(body)}:{})})); }};
}
for(const [name,body,ext] of [['PDF',doc,'pdf'],['video',{...doc,type:'video/quicktime',size:50*1024*1024},'mov'],['audio',audio,'webm']]) test('valid '+name,async()=>{
  const f=setup(),r=await f.send(body);assert.equal(r.status,200);
  const j=await r.json();assert.equal(j.ok,true);assert.ok(j.path.endsWith('.'+ext));assert.equal(j.token,'fixture-upload');
});
test('CORS preflight succeeds and other methods are refused',async()=>{
  const f=setup();assert.equal((await f.send(doc,'OPTIONS')).status,200);
  const r=await f.send(doc,'GET');assert.equal(r.status,405);assert.equal(r.headers.get('Allow'),'POST, OPTIONS');assert.deepEqual(f.calls,[]);
});
test('malformed input, empty file or unsupported format cannot request a signing link',async()=>{
  const f=setup();
  for(const b of [null,[],{}, {...doc,size:0}, {...doc,type:'text/plain'}, {...doc,size:10*1024*1024+1}]) {
    if(b && !Array.isArray(b) && Object.keys(b).length===0) { assert.equal((await f.send(b)).status,401);continue; }
    assert.equal((await f.send(b)).status,400);
  }
  assert.equal((await f.send('{','POST',true)).status,400);assert.deepEqual(f.calls,[]);
});
for(const [name,session] of [['missing',{data:null,error:null}],['expired',{data:{account_id:'fixture',expires:'2020-01-01T00:00:00Z'}}],['invalid clock',{data:{account_id:'fixture',expires:null}}]]) test(name+' session requests reauthentication',async()=>{
 const f=setup({session});assert.equal((await f.send()).status,401);assert.ok(!f.calls.includes('sign'));
});
test('disabled account cannot continue',async()=>{
 const f=setup({account:{data:{id:'fixture',active:false}}}); assert.equal((await f.send()).status,403);assert.ok(!f.calls.includes('sign'));
});
test('recorders may upload audio only',async()=>{
 const f=setup({role:'مسجّل'});assert.equal((await f.send()).status,403);
 assert.equal((await f.send(audio)).status,200);
 assert.deepEqual(f.calls.filter(x=>x==='sign'||x==='rec_upload_gate'),['rec_upload_gate','sign']);
});
test('quota reached gets clear retry-later message and no link',async()=>{
 const f=setup({role:'مسجّل',gate:{data:'وصلت إلى حد التسجيلات اليوم، حاول غدًا',error:null}});const r=await f.send(audio);
 assert.equal(r.status,429);assert.match((await r.json()).msg,/حاول غدًا/);assert.ok(!f.calls.includes('sign'));
});
for(const service of ['session','account','gate','storage']) test(service+' unavailable returns temporary error and never leaks internal details',async()=>{
 const o={data:null,error:{message:'private provider details'}},f=setup({role:'مسجّل',[service]:o});
 const r=await f.send(audio);assert.equal(r.status,503);
 const j=await r.json();assert.equal(j.ok,false);assert.doesNotMatch(j.msg,/private/);assert.equal('token' in j,false);
 if(service!=='storage') assert.ok(!f.calls.includes('sign'));
});
test('unexpected quota response or incomplete signing result are temporary failures',async()=>{
 const f=setup({role:'مسجّل',gate:{data:undefined,error:null}});
 assert.equal((await f.send(audio)).status,503);assert.ok(!f.calls.includes('sign'));
 const g=setup({storage:{data:{},error:null}});assert.equal((await g.send()).status,503);
});
