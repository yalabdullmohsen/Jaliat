const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),p=require('node:path');
const source=fs.readFileSync(p.join(__dirname,'../../src/base/index.html'),'utf8');
const body=source.slice(source.indexOf('async function start(session,'),source.indexOf('function showLogin('));
for(const role of ['admin','editor','viewer']) test('startup has no implicit data initialization for '+role,async()=>{
 const calls=[],S={},n={};
 const ctx={$:id=>n[id]??=( {} ),S,location:{hash:''},TITLES:{home:'home'},applyRole(){},render(){},
 loadAll:async()=>{calls.push('read');return true;},importSeed:async()=>calls.push('write'),derive(){},live(){},loadProfiles:async()=>{},joinPresence(){},loadAudit(){},go:()=>calls.push('ready')};
 vm.runInNewContext(body,ctx);
 await ctx.start({user:{id:'synthetic'}},{data:{active:true,role,name:'Staff'}});
 a.deepEqual(calls,['read','ready']);a.equal(S.canWrite,role!=='viewer');
});
test('read failure displays a startup error without triggering a restore',async()=>{
 const n={},calls=[];
 const c={$:id=>n[id]??=({}),S:{},location:{hash:''},TITLES:{},applyRole(){},render(){},loadAll:async()=>{throw new Error('offline')},importSeed(){calls.push('write')},console:{error(){}}};
 vm.runInNewContext(body,c);await c.start({user:{id:'synthetic'}},{data:{active:true,role:'admin',name:'Staff'}});
 a.match(n['#view'].innerHTML,/تعذّر تحميل البيانات/);a.deepEqual(calls,[]);
});
