// Executes the real Edge handler with an in-memory Supabase/Web Push adapter. Never sends network requests.
const {stripTypeScriptTypes}=require("node:module");
const {readFileSync}=require("node:fs"), assert=require("node:assert/strict");
const src=readFileSync(require.resolve("../../supabase/functions/portal-push/index.ts"),"utf8")
  .replace(/^import .*;$/gm,"");
const js=typeof stripTypeScriptTypes==="function" ? stripTypeScriptTypes(src) : require(process.env.ESBUILD_PATH||"esbuild").transformSync(src,{loader:"ts",target:"node20"}).code;
const ID="00000000-0000-4000-8000-000000000010"; const cm="com_m", w="com_w";
const accounts=[{id:1,dept:cm,comm:"same",role:"منسق",active:true},{id:2,dept:cm,comm:"other",role:"نائب",active:true},
 {id:3,dept:w,comm:"same",role:"منسق",active:true},{id:4,dept:cm,comm:"same",role:"شيخ",active:true},
 {id:5,dept:cm,comm:"same",role:"منسق",active:false},{id:6,dept:cm,comm:"same",role:"منسق",active:true}];
const table={
 app_secrets:[{k:"hook",v:"fixture-hook"},{k:"vapid_public",v:"fixture"},{k:"vapid_private",v:"fixture"}],
 decisions:[{id:ID,dept:cm,kind:"تعميم",aud:"portal",cancelled:false,title:"private title",body:"private body"}],
 portal_accounts:accounts, portal_push:accounts.map(a=>({account_id:a.id,portal_accounts:a,dept:a.id===6?w:a.dept,endpoint:"fixture:"+a.id,p256dh:"fixture",auth:"fixture"})),
};
let handler, sends=[];
const get=(o,p)=>p.split(".").reduce((a,k)=>a?.[k],o);
const sb={from(name){let rows=table[name],single=false,sort=null;
 const query={
  select(){return query}, delete(){return query},
  eq(k,v){rows=rows.filter(r=>get(r,k)===v);return query},
  in(k,v){rows=rows.filter(r=>v.includes(get(r,k)));return query},
  gt(k,v){rows=rows.filter(r=>get(r,k)>v);return query},
  order(k){sort=k; return query},limit(n){if(sort)rows=[...rows].sort((a,b)=>String(get(a,sort)).localeCompare(String(get(b,sort)))); rows=rows.slice(0,n);return query},
  maybeSingle(){single=true;return query},then(res,rej){return Promise.resolve({data:single?rows[0]||null:rows,error:null}).then(res,rej)}
 };return query
}};
const webpush={setVapidDetails(){},sendNotification(a,s){sends.push([a.endpoint,JSON.parse(s)]);return Promise.resolve()}};
const safeEq=async(a,b)=>typeof a==="string"&&typeof b==="string"&&!!a&&a===b;
new Function("webpush","createClient","Deno","safeEq",js)(webpush,()=>sb,{env:{get:()=>"fixture"},serve:f=>handler=f},safeEq);
const dispatch=(body,key="fixture-hook")=>handler(new Request("https://fixture.invalid",{method:"POST",headers:{"x-hook":key},body:JSON.stringify(body)}));
(async()=>{
 assert.equal((await dispatch({mode:"circular",circular_id:ID},"bad")).status,403);
 assert.equal((await dispatch({mode:"other",comm:"same",title:"fake"})).status,400);
 assert.equal((await dispatch({mode:"circular",circular_id:"bad"})).status,400);
 let r=await dispatch({mode:"circular",circular_id:ID,dept:w,body:"malicious injected body"});
 assert.deepEqual(await r.json(),{sent:2});
 assert.deepEqual(sends.map(x=>x[0]).sort(),["fixture:1","fixture:2"]);
 for(const [,x] of sends){assert.equal(x.tag,"portal-circ-"+ID);assert.match(x.link,/^portal\.html#/);assert.doesNotMatch(JSON.stringify(x),/private|injected/)}
 sends=[];table.decisions[0].cancelled=true;
 assert.deepEqual(await (await dispatch({mode:"circular",circular_id:ID})).json(),{sent:0});
 table.decisions[0].cancelled=false;table.decisions[0].aud="staff";
 assert.deepEqual(await (await dispatch({mode:"circular",circular_id:ID})).json(),{sent:0});
 assert.equal(sends.length,0);
 assert.deepEqual(await (await dispatch({comm:"same",title:"legacy",body:"ordinary notice"})).json(),{sent:3});
 assert.deepEqual(sends.map(x=>x[0]).sort(),["fixture:1","fixture:3","fixture:6"],"الخطيب لا يصله إشعار الجالية");
 // v788: المستقبلون من القاعدة بأعيانهم، والرابط الإشعار نفسه وحده
 accounts[3].id="00000000-0000-4000-8000-000000000004"; table.portal_push[3].account_id=accounts[3].id; sends=[];
 assert.deepEqual(await (await dispatch({comm:"same",title:"sermon",accounts:[accounts[3].id,"x"],link:"portal.html#n/"+ID})).json(),{sent:1}); assert.equal(sends[0][1].link,"portal.html#n/"+ID);
 sends=[]; await dispatch({comm:"same",title:"x",accounts:[accounts[3].id],link:"https://evil.invalid/#n/"+ID}); assert.equal(sends[0][1].link,"portal.html"); assert.deepEqual(await (await dispatch({comm:"same",title:"x",accounts:[]})).json(),{sent:0});
 console.log("PASS real Edge handler with synthetic adapters: hook, circular scope, stable tag, legacy branch");
})().catch(e=>{console.error(e);process.exit(1)});
