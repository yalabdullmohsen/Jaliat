import {PUBLIC,validSnapshot,validRun,plan,chooseState} from "./indexnow-public-core.mjs";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

const REPO="yalabdullmohsen/Jaliat",REPO_ID=1424868906;
const ROOT="https://api.github.com/repos/"+REPO,HOST="https://injazkwt.com";
const NS="injaz-indexnow-dry-run-v1",WF=".github/workflows/indexnow-public-dry-run.yml";
const SHA=/^[a-f0-9]{40}$/;
const pos=n=>Number.isSafeInteger(n)&&n>0;
const fail=()=>{throw new Error("public discovery proof unavailable");};
const requireProof=x=>{if(!x)fail();};
const digest=b=>createHash("sha256").update(b).digest("hex");
const utf8=b=>new TextDecoder("utf-8",{fatal:true}).decode(b);
const cap=1024*1024*3;

/** Only GET, never forwards credentials to public URLs or artifact redirect target. */
export function transport(token,fetcher=fetch){
 requireProof(typeof token==="string"&&token.length>0);
 const apiHeaders={Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
 async function get(url,headers={},limit=cap){
  const r=await fetcher(url,{method:"GET",headers,redirect:"manual",signal:AbortSignal.timeout(12000)});
  const declared=r.headers.get("content-length");
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>limit))fail();
  if(r.status!==200)return {status:r.status,headers:r.headers,url:r.url,redirected:r.redirected,bytes:Buffer.alloc(0)};
  requireProof(r.body);
  const reader=r.body.getReader(),parts=[];let n=0;
  try{for(;;){const q=await reader.read();if(q.done)break;n+=q.value.byteLength;if(n>limit)fail();parts.push(Buffer.from(q.value));}}
  finally{await reader.cancel().catch(()=>{});}
  return {status:r.status,headers:r.headers,url:r.url,redirected:r.redirected,bytes:Buffer.concat(parts)};
 }
 async function api(path){
  requireProof(typeof path==="string"&&/^\/(?:actions\/|contents\/|git\/ref\/)/.test(path)&&!path.includes(".."));
  const u=ROOT+path,r=await get(u,apiHeaders);
  requireProof(r.status===200&&r.url===u&&r.redirected===false);
  return {data:JSON.parse(utf8(r.bytes)),link:r.headers.get("link")||""};
 }
 async function publicGet(url){
  requireProof(Object.values(PUBLIC).includes(url)||url===HOST+"/about/sitemap.xml"||new RegExp("^"+HOST.replace(/\./g,"\\.")+"/about/[a-f0-9]{32}\\.txt$").test(url));
  const r=await get(url,{},cap);
  return {status:r.status,url:r.url,redirected:r.redirected,bytes:r.bytes,xRobots:r.headers.get("x-robots-tag")||""};
 }
 async function download(id){
  requireProof(pos(id));
  const apiUrl=ROOT+"/actions/artifacts/"+id+"/zip";
  const r=await get(apiUrl,apiHeaders,65536);
  if(r.status===200){requireProof(r.url===apiUrl&&r.redirected===false);return r.bytes;}
  requireProof(r.status===302&&r.url===apiUrl&&r.redirected===false);
  const loc=new URL(r.headers.get("location"));
  requireProof(loc.protocol==="https:"&&!loc.username&&!loc.password&&!loc.port&&(/^[a-z0-9-]+\.blob\.core\.windows\.net$/.test(loc.hostname)||/^[a-z0-9.-]+\.actions\.githubusercontent\.com$/.test(loc.hostname)));
  const z=await get(loc.toString(),{},65536);
  requireProof(z.status===200&&z.url===loc.toString()&&z.redirected===false);
  return z.bytes;
 }
 return {api,publicGet,download};
}
/** No ZIP extraction, single tiny marker.json only, authenticated digest checked. */
export function parseMarker(zip,meta){
 requireProof(Buffer.isBuffer(zip)&&zip.length<=65536&&zip.length===meta.size_in_bytes&&/^sha256:[a-f0-9]{64}$/.test(meta.digest)&&"sha256:"+digest(zip)===meta.digest);
 const py="import sys,io,zipfile,json\nz=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))\na=z.infolist()\nassert len(a)==1 and a[0].filename=='marker.json' and not a[0].is_dir() and a[0].file_size<=2048\nwith z.open(a[0]) as f: b=f.read(2049)\nassert len(b)<=2048\nprint(json.dumps(json.loads(b)))";
 const b=execFileSync("python3",["-c",py],{input:zip,maxBuffer:4096,timeout:5000,stdio:["pipe","pipe","ignore"]});
 return JSON.parse(utf8(b));
}
/** All pages, exact count and no duplicate IDs. GitHub's 1000 run search ceiling is held, not treated as complete. */
export async function all(api,path,key,max=1000){
 let out=[],total=null;
 for(let page=1;page<=10;page++){
  const sep=path.includes("?")?"&":"?";
  const {data,link}=await api(path+sep+"per_page=100&page="+page);
  requireProof(Number.isSafeInteger(data.total_count)&&data.total_count>=0&&data.total_count<max&&Array.isArray(data[key])&&data[key].length<=100);
  if(total===null)total=data.total_count; else requireProof(total===data.total_count);
  out.push(...data[key]);
  requireProof(out.length<=total);
  const next=/<[^>]+>;\s*rel="next"/.test(link);
  if(!next){requireProof(out.length===total&&out.every(x=>pos(x.id))&&new Set(out.map(x=>x.id)).size===out.length);return out;}
  requireProof(data[key].length===100&&out.length<total);
 }
 fail();
}
const getData=async(api,path)=>(await api(path)).data;
const identity=r=>r?.repository?.id===REPO_ID&&r?.head_repository?.id===REPO_ID&&r.repository.full_name===REPO&&r.head_repository.full_name===REPO;
async function mainSha(api){
 const x=await getData(api,"/git/ref/heads/main");
 requireProof(x.ref==="refs/heads/main"&&x.object?.type==="commit"&&SHA.test(x.object.sha));
 return x.object.sha;
}
async function deployed(api,id,sha){
 requireProof(pos(id)&&SHA.test(sha));
 const r=await getData(api,"/actions/runs/"+id);
 const jobs=await all(api,"/actions/runs/"+id+"/jobs","jobs",100);
 requireProof(identity(r)&&r.id===id&&validRun({...r,jobs},sha));
 return {...r,jobs};
}
async function latestDeployment(api,sha){
 const {data}=await api("/actions/runs?event=dynamic&per_page=100&page=1");
 requireProof(Array.isArray(data.workflow_runs)&&data.workflow_runs.every(x=>pos(x.id)));
 const match=data.workflow_runs.filter(x=>x.workflow_id===388816507&&x.path==="dynamic/pages/pages-build-deployment"&&x.event==="dynamic"&&x.head_branch==="main"&&x.status==="completed"&&x.conclusion==="success").sort((a,b)=>b.id-a.id)[0];
 requireProof(match&&match.head_sha===sha&&identity(match));
 return deployed(api,match.id,sha);
}
async function file(api,path,sha){
 requireProof(SHA.test(sha)&&typeof path==="string"&&(Object.hasOwn(PUBLIC,path)||["about/sitemap.xml",".nojekyll"].includes(path)||/^about\/[a-f0-9]{32}\.txt$/.test(path)));
 const x=await getData(api,"/contents/"+path+"?ref="+sha);
 requireProof(x.type==="file"&&x.path===path&&x.encoding==="base64"&&typeof x.content==="string"&&Number.isSafeInteger(x.size)&&x.size>=0&&x.size<=cap);
 const b=Buffer.from(x.content,"base64");
 requireProof(b.length===x.size);
 return b;
}
async function snapshot(api,sha){
 requireProof((await file(api,".nojekyll",sha)).length===0);
 const bytes={},texts={};
 for(const p of [...Object.keys(PUBLIC),"about/sitemap.xml"]){bytes[p]=await file(api,p,sha);texts[p]=utf8(bytes[p]);}
 requireProof(validSnapshot(texts));
 return {bytes,texts};
}
async function proveCurrent(t,sha,s){
 const {api,publicGet}=t;
 const listing=await getData(api,"/contents/about?ref="+sha);
 requireProof(Array.isArray(listing));
 const keys=listing.filter(x=>x.type==="file"&&/^about\/[a-f0-9]{32}\.txt$/.test(x.path));
 requireProof(keys.length===1);
 const keyPath=keys[0].path,sourceKey=await file(api,keyPath,sha);
 requireProof(utf8(sourceKey).trim()===keyPath.slice(6,-4));
 const verify=async(url,expected)=>{
  const r=await publicGet(url);
  requireProof(r.status===200&&r.url===url&&r.redirected===false&&Buffer.isBuffer(r.bytes)&&digest(r.bytes)===digest(expected)&&!/(?:noindex|none)/i.test(r.xRobots||""));
  return r;
 };
 await verify(HOST+"/"+keyPath,sourceKey);
 await verify(HOST+"/about/sitemap.xml",s.bytes["about/sitemap.xml"]);
 const proof={};
 for(const [path,url] of Object.entries(PUBLIC)){
  const r=await verify(url,s.bytes[path]);proof[url]={status:r.status,url:r.url,redirected:r.redirected,body:utf8(r.bytes),xRobots:r.xRobots};
 }
 return proof;
}
function runIdentity(r,ctx,workflowId){
 return identity(r)&&pos(r.id)&&r.workflow_id===workflowId&&r.path===WF&&r.head_branch==="main"&&r.event==="workflow_dispatch"&&r.run_attempt===1&&SHA.test(r.head_sha);
}
async function history(t,ctx,current){
 const {api,download}=t,allRuns=await all(api,"/actions/workflows/"+current.workflow_id+"/runs","workflow_runs");
 requireProof(allRuns.filter(r=>r.id===ctx.id).length===1&&allRuns.every(r=>runIdentity(r,ctx,current.workflow_id)));
 requireProof(pos(current.run_number)&&allRuns.length===current.run_number&&allRuns.every(r=>pos(r.run_number))&&new Set(allRuns.map(r=>r.run_number)).size===allRuns.length&&allRuns.every(r=>r.run_number<=current.run_number)&&allRuns.find(r=>r.id===ctx.id).run_number===current.run_number);
 const priorRuns=allRuns.filter(r=>r.id!==ctx.id);
 requireProof(priorRuns.every(r=>r.status==="completed"&&r.id<ctx.id));
 const records=[];
 for(const r of priorRuns){
  const arts=await all(api,"/actions/runs/"+r.id+"/artifacts","artifacts",100);
  requireProof(arts.length===1);
  const a=arts[0];
  requireProof(a.name===NS+"-"+r.id+"-1"&&a.expired===false&&a.workflow_run?.id===r.id&&a.workflow_run.repository_id===REPO_ID&&a.workflow_run.head_repository_id===REPO_ID&&a.workflow_run.head_branch==="main"&&a.workflow_run.head_sha===r.head_sha&&a.size_in_bytes>0&&a.size_in_bytes<=65536);
  const marker=parseMarker(await download(a.id),a);
  requireProof(marker.namespace===NS&&marker.kind==="baseline"&&marker.observerId===r.id&&marker.runAttempt===1&&marker.sha===r.head_sha&&pos(marker.deploymentId)&&Object.keys(marker).sort().join(",")==="deploymentId,kind,namespace,observerId,runAttempt,sha");
  // Verify the historical deployed run independently, not from marker text.
  await deployed(api,marker.deploymentId,marker.sha);
  records.push({...marker,artifactId:a.id,artifactRunId:r.id,artifactRunAttempt:1,artifactRepository:REPO});
 }
 return {records,priorRuns,complete:true,paginated:true,expired:false,truncated:false,historyMissing:false,bootstrapProven:priorRuns.length===0&&current.run_number===1};
}
/** Dry-run only: produces a proof cursor marker, never a receipt or actual request. */
export async function runDry(t,ctx){
 requireProof(ctx?.repository===REPO&&ctx.ref==="refs/heads/main"&&ctx.workflowRef===REPO+"/"+WF+"@refs/heads/main"&&ctx.event==="workflow_dispatch"&&ctx.attempt===1&&pos(ctx.id)&&SHA.test(ctx.sha)&&typeof ctx.bootstrap==="boolean");
 const {api}=t,current=await getData(api,"/actions/runs/"+ctx.id);
 requireProof(runIdentity(current,ctx,current.workflow_id)&&pos(current.workflow_id)&&current.id===ctx.id&&current.status==="in_progress"&&current.head_sha===ctx.sha);
 const sha=await mainSha(api);requireProof(sha===ctx.sha);
 const deployment=await latestDeployment(api,sha);
 const h=await history(t,ctx,current);
 const state=chooseState(h,{id:deployment.id,sha},{workflowId:current.workflow_id,namespace:NS,repository:REPO,explicitBootstrap:ctx.bootstrap});
 requireProof(state.status!=="hold");
 const after=await snapshot(api,sha),proof=await proveCurrent(t,sha,after);
 let urls=[];
 if(state.status==="compare"){
  const previous=h.records.filter(x=>x.kind==="baseline").sort((a,b)=>b.observerId-a.observerId)[0];
  requireProof(previous&&previous.sha!==sha);
  const before=await snapshot(api,previous.sha);
  const p=plan(before.texts,after.texts,deployment,sha,proof,{mode:"dry-run",mainSha:sha,deploymentSha:deployment.head_sha,keyVerified:true,sitemapVerified:true});
  requireProof(["ready","unchanged"].includes(p.status));urls=p.urls;
 }
 requireProof(await mainSha(api)===sha&&(await latestDeployment(api,sha)).id===deployment.id);
 return {status:state.status,urls,marker:{kind:"baseline",namespace:NS,observerId:ctx.id,runAttempt:1,deploymentId:deployment.id,sha}};
}
async function cli(){
 const e=process.env;
 const ctx={repository:e.GITHUB_REPOSITORY,ref:e.GITHUB_REF,workflowRef:e.GITHUB_WORKFLOW_REF,event:e.GITHUB_EVENT_NAME,attempt:Number(e.GITHUB_RUN_ATTEMPT),id:Number(e.GITHUB_RUN_ID),sha:e.GITHUB_SHA,bootstrap:e.BOOTSTRAP==="true"};
 try{
  const r=await runDry(transport(e.GITHUB_TOKEN),ctx);
  writeFileSync("marker.json",JSON.stringify(r.marker),{flag:"wx",mode:0o600});
  console.log("Dry-run only: "+r.status+"; "+r.urls.length+" eligible public URL(s); no notifications sent.");
  for(const u of r.urls)console.log(u);
 }catch{console.error("Dry-run held: public proof or cursor history incomplete; no notifications sent.");process.exitCode=1;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await cli();
