const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),{createHash}=require("node:crypto"),{execFileSync}=require("node:child_process");
const base="07f510dcd3280e6ff7db4788e8b966ee42207c82",sha="5e26d0dbdba4ad27e4edce01afccc76fc815f780";
const repo="yalabdullmohsen/Jaliat",repository={id:1424868906,full_name:repo},ns="injaz-indexnow-dry-run-v1";
const workflow=".github/workflows/indexnow-public-dry-run.yml",keyPath="about/"+"1".repeat(32)+".txt";
const host="https://injazkwt.com",identity={repository,head_repository:repository,head_branch:"main"};
const run=(id,ref,n,status="completed")=>({...identity,id,head_sha:ref,run_number:n,run_attempt:1,status,conclusion:status==="completed"?"success":null,event:"workflow_dispatch",path:workflow,workflow_id:111});
const pageRun=(id,ref)=>({...identity,id,head_sha:ref,status:"completed",conclusion:"success",event:"dynamic",path:"dynamic/pages/pages-build-deployment",workflow_id:388816507,name:"pages build and deployment"});
const jobs=["build","deploy","report-build-status"].map((name,i)=>({id:i+1,name,status:"completed",conclusion:"success"}));
const ctx=(id=101,bootstrap=true)=>({repository:repo,ref:"refs/heads/main",workflowRef:repo+"/"+workflow+"@refs/heads/main",event:"workflow_dispatch",attempt:1,id,sha,bootstrap});
const page=(key,values)=>({data:{total_count:values.length,[key]:values},link:""});
async function fixture(previous=false){
 const {PUBLIC}=await import("../indexnow-public-core.mjs");
 const after=Object.fromEntries([...Object.keys(PUBLIC),"about/sitemap.xml"].map(p=>[p,fs.readFileSync(p)]));
 after[keyPath]=Buffer.from("1".repeat(32));after[".nojekyll"]=Buffer.alloc(0);
 const before={...after};
 for(const p of ["about/introducing-islam/index.html","about/jaliyat-women/index.html"]){
  const txt=after[p].toString("utf8").replace(/<meta property="og:image:alt" content="[^"]+">\n/,"");
  assert.notEqual(txt,after[p].toString("utf8"));before[p]=Buffer.from(txt);
 }
 const current=run(101,sha,previous?2:1,"in_progress"),prior=run(100,base,1);
 const deployment=pageRun(201,sha),priorDeploy=pageRun(200,base);
 const marker={kind:"baseline",namespace:ns,observerId:100,runAttempt:1,deploymentId:200,sha:base};
 const zip=execFileSync("python3",["-c","import io,json,sys,zipfile\nb=io.BytesIO()\nwith zipfile.ZipFile(b,'w',zipfile.ZIP_DEFLATED) as z:z.writestr('marker.json',sys.stdin.read())\nsys.stdout.buffer.write(b.getvalue())"],{input:JSON.stringify(marker)});
 const art={id:301,name:ns+"-100-1",expired:false,size_in_bytes:zip.length,digest:"sha256:"+createHash("sha256").update(zip).digest("hex"),workflow_run:{id:100,repository_id:repository.id,head_repository_id:repository.id,head_branch:"main",head_sha:base}};
 const calls=[];
 const f={current,prior,runs:previous?[current,prior]:[current],deployment,priorDeploy,arts:previous?[art]:[],jobs,after,before,zip,calls,proofFails:new Map(),main:sha,mainCalls:0};
 f.api=async p=>{
  calls.push(["api",p]);
  if(p==="/actions/runs/101")return {data:f.current};
  if(p==="/git/ref/heads/main"){f.mainCalls++;return {data:{ref:"refs/heads/main",object:{type:"commit",sha:f.main}}};}
  if(p.startsWith("/actions/runs?event=dynamic"))return {data:{workflow_runs:[f.deployment]}};
  if(p==="/actions/runs/201")return {data:f.deployment};
  if(p==="/actions/runs/200")return {data:f.priorDeploy};
  if(/^\/actions\/runs\/(?:201|200)\/jobs\?/.test(p))return page("jobs",f.jobs);
  if(p.startsWith("/actions/workflows/111/runs?"))return page("workflow_runs",f.runs);
  if(p.startsWith("/actions/runs/100/artifacts?"))return page("artifacts",f.arts);
  if(p==="/contents/about?ref="+sha)return {data:[{type:"file",path:keyPath}]};
  const m=/^\/contents\/(.+)\?ref=([a-f0-9]{40})$/.exec(p);
  if(m){const b=(m[2]===sha?f.after:f.before)[m[1]];assert.ok(b,"unexpected source path");return {data:{type:"file",path:m[1],encoding:"base64",size:b.length,content:b.toString("base64")}};}
  assert.fail("unexpected API path");
 };
 f.download=async id=>{calls.push(["download",id]);assert.equal(id,301);return f.zip;};
 f.publicGet=async url=>{
  calls.push(["public",url]);
  const p=Object.keys(PUBLIC).find(p=>PUBLIC[p]===url)||url.slice(host.length+1);
  assert.ok(Object.hasOwn(f.after,p),"unknown public path");
  const response={status:200,url,redirected:false,bytes:f.after[p],xRobots:""};
  return {...response,...(f.proofFails.get(url)||{})};
 };
 return f;
}
test("explicit first dry-run proves all eight pages, sitemap, key, then rechecks deployment",async()=>{
 const {runDry}=await import("../indexnow-public-observer.mjs"),f=await fixture();
 const result=await runDry(f,ctx());
 assert.equal(result.status,"seed");assert.deepEqual(result.urls,[]);assert.equal(result.marker.kind,"baseline");
 assert.equal(f.calls.filter(([t])=>t==="public").length,10);assert.equal(f.mainCalls,2);
 assert.ok(!JSON.stringify(result).includes("1".repeat(32)));
});
test("existing authenticated cursor selects exactly two changed public metadata pages",async()=>{
 const {runDry}=await import("../indexnow-public-observer.mjs"),f=await fixture(true);
 const result=await runDry(f,ctx(101,false));
 assert.equal(result.status,"compare");assert.deepEqual(result.urls,[host+"/about/jaliyat-women/",host+"/about/introducing-islam/"]);
 assert.equal(result.marker.deploymentId,201);assert.ok(f.calls.some(([t,v])=>t==="api"&&v==="/actions/runs/200"));
});
test("first dry-run without explicit bootstrap holds",async()=>{
 const {runDry}=await import("../indexnow-public-observer.mjs"),f=await fixture();
 await assert.rejects(runDry(f,ctx(101,false)));assert.equal(f.calls.filter(([t])=>t==="public").length,0);
});
test("deleted history, stale pages, key mismatch, redirect, private sitemap, provenance problems hold",async()=>{
 const {runDry}=await import("../indexnow-public-observer.mjs");
 const scenarios=[
  ["lost history",true,f=>{f.runs=[f.current]}],
  ["expired marker",true,f=>{f.arts[0].expired=true}],
  ["orphan prior run",true,f=>{f.arts=[]}],
  ["foreign artifact",true,f=>{f.arts[0].workflow_run.head_repository_id=1}],
  ["archive digest mismatch",true,f=>{f.arts[0].digest="sha256:"+"0".repeat(64)}],
  ["wrong prior deployment",true,f=>{f.priorDeploy.head_sha=sha}],
  ["bad current deployment job",false,f=>{f.jobs=f.jobs.filter(j=>j.name!=="deploy")}],
  ["stale main",false,f=>{f.main=base}],
  ["HTTP403",false,f=>{f.proofFails.set(host+"/about/",{status:403})}],
  ["key mismatch",false,f=>{f.proofFails.set(host+"/"+keyPath,{bytes:Buffer.from("wrong")})}],
  ["redirect",false,f=>{f.proofFails.set(host+"/about/",{redirected:true})}],
  ["stale bytes",false,f=>{f.proofFails.set(host+"/about/",{bytes:Buffer.from("stale")})}],
  ["noindex header",false,f=>{f.proofFails.set(host+"/about/",{xRobots:"noindex"})}],
  ["private sitemap",false,f=>{f.after["about/sitemap.xml"]=Buffer.from(f.after["about/sitemap.xml"].toString().replace("</urlset>","<url><loc>"+host+"/portal.html</loc></url></urlset>"))}],
 ];
 for(const [name,previous,alter] of scenarios){const f=await fixture(previous);alter(f);await assert.rejects(runDry(f,ctx(101,!previous)),undefined,name);}
});
test("actual transport uses only GET and does not forward API token to public endpoint",async()=>{
 const {transport}=await import("../indexnow-public-observer.mjs");
 const requests=[];
 const mock=async (url,o)=>{
  requests.push([url,o]);const resp=new Response(JSON.stringify({ok:true}),{status:200});Object.defineProperty(resp,"url",{value:url});return resp;
 };
 const t=transport("fixture-token",mock);
 await t.api("/git/ref/heads/main");await t.publicGet(host+"/about/");
 assert.equal(requests.length,2);assert.ok(requests.every(([_,o])=>o.method==="GET"&&o.redirect==="manual"));
 assert.equal(requests[0][1].headers.Authorization,"Bearer fixture-token");assert.deepEqual(requests[1][1].headers,{});
 await assert.rejects(t.publicGet(host+"/portal.html"));assert.equal(requests.length,2);
});
test("pagination completeness: exact counts, duplicate IDs, truncation and changed totals",async()=>{
 const {all}=await import("../indexnow-public-observer.mjs");
 const rows=Array.from({length:101},(_,i)=>({id:i+1}));
 const api=async p=>p.endsWith("page=1")?{data:{total_count:101,rows:rows.slice(0,100)},link:'<https://api.github.com/test?page=2>; rel="next"'}:{data:{total_count:101,rows:rows.slice(100)},link:""};
 assert.equal((await all(api,"/example","rows")).length,101);
 for(const x of [
  async()=>({data:{total_count:1000,rows:[]},link:""}),
  async()=>({data:{total_count:2,rows:[{id:1}]},link:""}),
  async()=>({data:{total_count:2,rows:[{id:1},{id:1}]},link:""}),
  async p=>p.endsWith("page=1")?api(p):{data:{total_count:102,rows:rows.slice(100)},link:""},
 ])await assert.rejects(all(x,"/example","rows"));
});
test("workflow stays manual, read-only and isolated",()=>{
 const y=fs.readFileSync(workflow,"utf8");
 assert.match(y,/workflow_dispatch:/);assert.doesNotMatch(y,/^\s*(?:schedule|workflow_run|push|pull_request):/m);assert.match(y,/contents: read/);assert.match(y,/actions: read/);assert.doesNotMatch(y,/:\s*write\b/);
 const s=fs.readFileSync("tools/indexnow-public-observer.mjs","utf8");
 assert.match(s,/method:"GET"/);assert.doesNotMatch(s,/method:\s*["']POST["']/);assert.doesNotMatch(s,/api\.indexnow\.org/);
});

test("cursor rejects orphan acceptance, conflicting duplicates and all incomplete history states",async()=>{
 const {chooseState}=await import("../indexnow-public-core.mjs");
 const settings={workflowId:111,namespace:ns,repository:repo,explicitBootstrap:true};
 const next={id:201,sha};
 const previousRun=run(100,base,1),completed=run(101,sha,2);
 const marker=(kind,r,dep,art)=>({kind,namespace:ns,observerId:r.id,runAttempt:1,deploymentId:dep,sha:r.head_sha,artifactId:art,artifactRunId:r.id,artifactRunAttempt:1,artifactRepository:repo});
 const b=marker("baseline",previousRun,200,301),a=marker("attempted",completed,201,302),ok=marker("accepted",completed,201,303);
 const h=(records=[],priorRuns=[],extras={})=>({records,priorRuns,complete:true,paginated:true,expired:false,truncated:false,historyMissing:false,bootstrapProven:true,...extras});
 assert.equal(chooseState(h(),next,settings).status,"seed");
 assert.equal(chooseState(h([b],[previousRun]),next,settings).status,"compare");
 assert.equal(chooseState(h([b,a,ok],[previousRun,completed]),next,settings).status,"unchanged");
 for(const x of [
  h([b,ok],[previousRun,completed]),h([b,a],[previousRun,completed]),h([b,a,{...ok,sha:base}],[previousRun,completed]),h([b,{...ok,sha:base},a],[previousRun,completed]),
  h([{...b,observerId:0}],[previousRun]),h([{...b,deploymentId:-1}],[previousRun]),h([],[previousRun]),h([],[],{historyMissing:true}),h([],[],{paginated:false}),h([],[],{truncated:true}),h([],[],{expired:true}),h([],[],{bootstrapProven:false}),
  h([b],[{...previousRun,run_attempt:2}]),h([b],[{...previousRun,workflow_id:666}]),h([{...b,artifactRunId:1}],[previousRun]),
 ])assert.equal(chooseState(x,next,settings).status,"hold");
});
