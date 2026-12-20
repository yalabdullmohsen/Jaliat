const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../../src/modules/add360.js'), 'utf8');
const history = src.slice(src.indexOf('const rd5HistoryAttempt'), src.indexOf('function rd5Build'));
function fixture() {
  const S = { form: { id: 'one' }, me: {id:'actor1'} };
  let dept='com_m';
  const pending = [];
  const el = { isConnected: true, innerHTML: '', nextElementSibling: { innerHTML: 'local history' } };
  const sbAll = (table,opt) => {
    assert.equal(table,'request_log'); assert.equal(opt.select,'id,status,at'); assert.equal(opt.key,'id');
    const filters={}; const q={eq(c,v){filters[c]=v;return this;}}; opt.filter(q);
    assert.deepEqual(filters,{req_id:'one',dept});
    return new Promise((resolve,reject)=>pending.push({resolve,reject}));
  };
  const ctx = vm.createContext({S, sbAll, jlSec:()=>dept, esc:String, rd5Log:(r,entries)=>JSON.stringify(entries)});
  vm.runInContext(history,ctx);
  return {S,el,pending,changeDepartment:()=>{dept="daw_w";},load:()=>ctx.rd5LoadHistory({id:'one'},el)};
}
test('pending automatic read shows progress and keeps existing local history', async () => {
  const f=fixture(); const p=f.load();
  assert.match(f.el.innerHTML,/جارٍ تحميل/); assert.equal(f.el.nextElementSibling.innerHTML,'local history');
  f.pending[0].resolve({data:[],complete:true}); await p;
  assert.equal(f.el.innerHTML,''); assert.equal(f.el.nextElementSibling.innerHTML,'[]');
});
test('database error keeps local history and offers scoped retry without showing server details', async () => {
  const f=fixture(); const p=f.load();
  f.pending[0].resolve({data:null,error:{message:'sensitive message'}}); await p;
  assert.match(f.el.innerHTML,/retry-log/); assert.doesNotMatch(f.el.innerHTML,/sensitive/);
  assert.equal(f.el.nextElementSibling.innerHTML,'local history');
  const retry=f.load();
  f.pending[1].resolve({data:[{status:'مكتمل'}],complete:true}); await retry;
  assert.equal(f.el.innerHTML,''); assert.match(f.el.nextElementSibling.innerHTML,/مكتمل/);
});
test('network rejection returns a useful fallback', async () => {
  const f=fixture(); const p=f.load();
  f.pending[0].reject(new Error('offline')); await p;
  assert.match(f.el.innerHTML,/retry-log/);
});
test('results from a superseded request do not overwrite latest history', async () => {
  const f=fixture(); const first=f.load(), latest=f.load();
  f.pending[1].resolve({data:[{status:'latest'}],complete:true}); await latest;
  f.pending[0].resolve({data:[{status:'stale'}],complete:true}); await first;
  assert.match(f.el.nextElementSibling.innerHTML,/latest/);
  assert.doesNotMatch(f.el.nextElementSibling.innerHTML,/stale/);
});
test('late history does not render after switching to another request or detaching its drawer', async () => {
  for (const stop of [f=>f.S.form.id='two',f=>f.el.isConnected=false]) {
    const f=fixture(); const p=f.load(); stop(f);
    f.pending[0].resolve({data:[{status:'stale'}],complete:true}); await p;
    assert.equal(f.el.nextElementSibling.innerHTML,'local history');
  }
});

test('incomplete history or unknown count must not become a complete timeline',async()=>{
 for(const complete of [false,null,undefined]){const f=fixture(),p=f.load();f.pending[0].resolve({data:[{id:1,status:'partial'}],complete});await p;assert.match(f.el.innerHTML,/retry-log/);assert.equal(f.el.nextElementSibling.innerHTML,'local history');}
});
test('history supports more than 1000 rows and ignores late responses after account or department change',async()=>{
 const f=fixture(),p=f.load();const data=Array.from({length:1250},(_,i)=>({id:i,status:'event'}));f.pending[0].resolve({data,complete:true});await p;assert.equal(JSON.parse(f.el.nextElementSibling.innerHTML).length,1250);
 for(const change of [x=>x.S.me.id='actor2',x=>x.changeDepartment()]){const g=fixture(),q=g.load();change(g);g.pending[0].resolve({data,complete:true});await q;assert.equal(g.el.nextElementSibling.innerHTML,'local history');}
});
