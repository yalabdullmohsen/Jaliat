const PUBLIC={"about/index.html":"https://injazkwt.com/about/","about/en/index.html":"https://injazkwt.com/about/en/","about/jaliyat-men/index.html":"https://injazkwt.com/about/jaliyat-men/","about/jaliyat-women/index.html":"https://injazkwt.com/about/jaliyat-women/","about/introducing-islam/index.html":"https://injazkwt.com/about/introducing-islam/","about/en/jaliyat-men/index.html":"https://injazkwt.com/about/en/jaliyat-men/","about/en/jaliyat-women/index.html":"https://injazkwt.com/about/en/jaliyat-women/","about/en/introducing-islam/index.html":"https://injazkwt.com/about/en/introducing-islam/"};
const expected=Object.values(PUBLIC);
function validSnapshot(s) {
  if(!s||typeof s["about/sitemap.xml"]!=="string") return false;
  const xml=s["about/sitemap.xml"];
  if(/<!DOCTYPE|<!ENTITY/i.test(xml)) return false;
  const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  if(urls.length!==expected.length||new Set(urls).size!==expected.length||expected.some(u=>!urls.includes(u))) return false;
  for(const [p,u] of Object.entries(PUBLIC)) {
    const h=s[p]; if(typeof h!=="string"||!h.includes('</head>')) return false;
    const head=h.split("</head>")[0];
    const canonical=[...head.matchAll(/<link rel="canonical" href="([^"]+)">/g)].map(m=>m[1]);
    if(canonical.length!==1||canonical[0]!==u||/<meta\b[^>]*(?:noindex|none|http-equiv\s*=\s*["']?refresh)/i.test(head)) return false;
  }
  return true;
}
function validRun(run,sha) {
 return run?.name==="pages build and deployment"&&run?.event==="dynamic"&&run?.path==="dynamic/pages/pages-build-deployment"&&run?.workflow_id===388816507&&run?.head_branch==="main"&&run?.head_sha===sha&&run?.repository?.full_name==="yalabdullmohsen/Jaliat"&&run?.head_repository?.full_name==="yalabdullmohsen/Jaliat"&&run?.status==="completed"&&run?.conclusion==="success"&&Array.isArray(run?.jobs)&&["build","deploy","report-build-status"].every(n=>run.jobs.filter(j=>j.name===n&&j.status==="completed"&&j.conclusion==="success").length===1)&&run.jobs.length===3;
}
function plan(before,after,run,sha,proof,live) {
 if(!live||live.mode!=="dry-run"||live.mainSha!==sha||live.deploymentSha!==sha||live.keyVerified!==true||live.sitemapVerified!==true||!validRun(run,sha)||!validSnapshot(before)||!validSnapshot(after)) return {status:"hold",urls:[]};
 const changed=Object.keys(PUBLIC).filter(p=>before[p]!==after[p]);
 if(!changed.length) return {status:"unchanged",urls:[]};
 for(const p of changed) {
   const u=PUBLIC[p],r=proof?.[u]; 
   if(!r||r.status!==200||r.url!==u||r.redirected!==false||r.body!==after[p]||/(?:noindex|none)/i.test(r.xRobots||"")) return {status:"hold",urls:[]};
 }
 return {status:"ready",urls:changed.map(p=>PUBLIC[p])};
}
export {PUBLIC,validSnapshot,validRun,plan};
function chooseState(history,deployment,settings){
 const hold=(why)=>({status:"hold",why});
 const positive=n=>Number.isSafeInteger(n)&&n>0;
 const sha=s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s);
 if(!history||!deployment||!settings||!positive(deployment.id)||!sha(deployment.sha)||!positive(settings.workflowId)||settings.namespace!=="injaz-indexnow-dry-run-v1"||settings.repository!=="yalabdullmohsen/Jaliat")return hold("invalid scope");
 if(history.complete!==true||history.paginated!==true||history.expired!==false||history.truncated!==false||history.historyMissing!==false||!Array.isArray(history.records)||!Array.isArray(history.priorRuns))return hold("incomplete history");
 const records=history.records,prior=history.priorRuns;
 const identity=r=>r&&positive(r.id)&&r.run_attempt===1&&r.workflow_id===settings.workflowId&&r.repository?.full_name===settings.repository&&r.head_repository?.full_name===settings.repository&&r.head_branch==="main"&&r.event==="workflow_dispatch"&&r.status==="completed"&&sha(r.head_sha);
 if(!prior.every(identity))return hold("untrusted prior runs");
 const byRun=new Map();
 for(const r of prior){if(byRun.has(r.id))return hold("duplicate run id");byRun.set(r.id,r);}
 for(const x of records){
  if(!x||x.namespace!==settings.namespace||!["baseline","attempted","accepted"].includes(x.kind)||!positive(x.observerId)||x.runAttempt!==1||!positive(x.deploymentId)||!sha(x.sha)||!positive(x.artifactId))return hold("malformed record");
  const r=byRun.get(x.observerId);
  if(!r||r.run_attempt!==x.runAttempt||r.head_sha!==x.sha||x.artifactRunId!==r.id||x.artifactRunAttempt!==r.run_attempt||x.artifactRepository!==settings.repository)return hold("untrusted artifact identity");
  if(x.kind!=="attempted"&&r.conclusion!=="success")return hold("incomplete successful marker");
 }
 if(new Set(records.map(x=>x.artifactId)).size!==records.length)return hold("duplicate artifact id");
 const groups=new Map();
 for(const x of records){const g=groups.get(x.observerId)||[];g.push(x);groups.set(x.observerId,g);}
 for(const [id,g] of groups){
  if(g.some(x=>x.sha!==g[0].sha||x.deploymentId!==g[0].deploymentId||x.runAttempt!==g[0].runAttempt))return hold("conflicting observer markers");
  if(new Set(g.map(x=>x.kind)).size!==g.length)return hold("duplicate marker kind");
  const kinds=g.map(x=>x.kind);
  if(kinds.includes("baseline")&&g.length!==1)return hold("invalid baseline markers");
  if(kinds.includes("attempted")!==kinds.includes("accepted"))return hold("unpaired attempt or acceptance");
 }
 if(!records.length){
  if(prior.length||settings.explicitBootstrap!==true||history.bootstrapProven!==true)return hold("missing history; never auto-seed");
  return {status:"seed",why:"explicit verified first dry run"};
 }
 // A prior run without any durable marker is ambiguous. Executor must emit a marker even for no-change/hold, or require operator reconciliation.
 if(prior.some(r=>!groups.has(r.id)))return hold("history disappeared or prior run unrecorded");
 const done=records.filter(x=>x.kind==="baseline"||x.kind==="accepted").sort((a,b)=>b.observerId-a.observerId);
 if(!done.length)return hold("no durable completed marker");
 // Monotonic deployment IDs across successful observer records, prohibit conflicting SHA for same deployment.
 for(let i=0;i<done.length-1;i++){const a=done[i],b=done[i+1];if(a.deploymentId<b.deploymentId||(a.deploymentId===b.deploymentId&&a.sha!==b.sha))return hold("nonmonotonic cursor");}
 const latest=done[0];
 if(latest.deploymentId>deployment.id||(latest.deploymentId===deployment.id&&latest.sha!==deployment.sha))return hold("conflicting current deployment");
 if(latest.sha===deployment.sha)return {status:"unchanged"};
 return latest.deploymentId<deployment.id?{status:"compare"}:hold("ambiguous deployment");
}
export {chooseState};