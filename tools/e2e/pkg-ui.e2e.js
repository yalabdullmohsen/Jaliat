// v257 e2e: توافق الواجهة مع الحزمة الأمنية قبل تطبيقها وبعده (تقليد ردود الخادم)، مع صور. التشغيل: node tools/e2e/pkg-ui.e2e.js
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const fs=require("fs"),path=require("path"),http=require("http");
const OUTW=process.env.W||"";const ROOT=process.env.ROOT||path.join(__dirname,"../.."), OUT=process.env.OUT||"/tmp/pkg-ui-shots"; fs.mkdirSync(OUT,{recursive:true});
const T={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".svg":"image/svg+xml",".webmanifest":"application/json"};
const seed=fs.readFileSync(ROOT+"/tools/e2e/seed.js","utf8"), fake=fs.readFileSync(ROOT+"/tools/e2e/fake.js","utf8");
const MISSING=`{message:"Could not find the function",code:"PGRST202"}`;
const RH=`window.__DB.reward_history=Array.from({length:60},(_,i)=>({id:"r"+i,month:"2026-0"+(1+i%6),cid:"2999999"+String(i%30).padStart(5,"0"),name:"خطيب "+(i%30),bank:"بنك",count:1,amount:20,dept:"com_m",iban_last4:"1234",iban_ok:true}));window.__DB.khatib_bank=[];
window.__DB.profiles.push({id:"u6",username:"fayez",name:"فايز",role:"admin",dept:"com_m",active:true,title:""});
window.__DB.settings=(window.__DB.settings||[]).concat([{key:"sermon_rate",value:{kd:20}}]);`;
const scen={
 pre_admin:{uid:"u6",rpc:`{reward_can_amount:()=>(${MISSING}),sermon_amounts:()=>(${MISSING}),dept_backup_get:()=>(${MISSING})}`},
 post_editor:{uid:"u5",rpc:`{reward_can_amount:()=>false,sermon_amounts:()=>({message:"المبالغ لمدير القسم",code:"42501"}),reward_amounts:()=>({message:"x",code:"42501"})}`, hideRate:true},
 post_admin_com:{uid:"u6",rpc:`{reward_can_amount:()=>true,sermon_amounts:()=>(window.__DB.sermons||[]).map(r=>({id:r.id,amount:20})),dept_backup_get:a=>({id:a.p_id,dept:"daw_w",at:new Date().toISOString(),data:{tables:{notes:[{id:1,data:{t:"x"}}]}}})}`},
 post_admin_all_noview:{uid:"u1",rpc:`{reward_can_amount:()=>({message:"حدّد القسم أولًا",code:"42501"}),sermon_amounts:()=>({message:"x",code:"42501"})}`},
};
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/,"")||"index.html");fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{"Content-Type":T[path.extname(f)]||"application/octet-stream"});r.end(/index\.html$/.test(f)?String(b).replace(/ integrity="[^"]*"/g,""):b);});}).listen(0);
 await new Promise(r=>srv.on("listening",r)); const base=`http://127.0.0.1:${srv.address().port}`; const b=await chromium.launch(); const res={};
 for (const [k,sc] of Object.entries(scen)) {
  const extra=`localStorage.setItem("uid","${sc.uid}");${RH}${sc.hideRate?'window.__DB.settings=window.__DB.settings.filter(s=>s.key!=="sermon_rate");':''}window.__DB.rpcFns=${sc.rpc};`;
  const ctx=await b.newContext({viewport:{width:+(process.env.W||1280),height:860},serviceWorkers:"block",locale:"ar"}); const p=await ctx.newPage(); const errs=[]; p.on("pageerror",e=>errs.push(e.message));
  await ctx.route(/supabase-js/,rt=>rt.fulfill({status:200,contentType:"text/javascript",body:seed+"\n"+extra+"\n"+fake}));
  await ctx.route(/fonts\.g|gstatic|cdnjs/,rt=>rt.fulfill({status:200,body:""}));
  await p.goto(base+"/index.html"); await p.waitForTimeout(3000); await p.evaluate(()=>{ const b=[...document.querySelectorAll("button")].find(x=>x.textContent.trim()==="إنهاء"); if (b) b.click(); }); await p.waitForTimeout(300);
  const r={errs}; r.pkg=await p.evaluate(()=>window.__pkg257?{...window.__pkg257}:"undef:"+typeof go);
  r.banner=await p.evaluate(()=>!!document.querySelector("#pkg-need-n"));
  await p.screenshot({path:`${OUT}/${k}${OUTW?"-"+OUTW:""}-home.png`});
  await p.evaluate(()=>{try{go("rewards")}catch(e){}}); await p.waitForTimeout(1500);
  r.rewardsHidden=await p.evaluate(()=>/محجوب/.test(document.querySelector("main")?.innerText||document.body.innerText));
  await p.screenshot({path:`${OUT}/${k}${OUTW?"-"+OUTW:""}-rewards.png`});
  await p.evaluate(()=>{ const t=[...document.querySelectorAll("button,a")].find(x=>x.textContent.trim()==="السجل والمكافآت"); if (t) t.click(); }); await p.waitForTimeout(800);
  await p.evaluate(()=>{ const t=[...document.querySelectorAll("button,a")].find(x=>x.textContent.trim()==="كشف المكافآت"); if (t) t.click(); }); await p.waitForTimeout(1200);
  r.rhHidden=await p.evaluate(()=>/محجوب/.test(document.body.innerText)); await p.screenshot({path:`${OUT}/${k}${OUTW?"-"+OUTW:""}-rewards-hist.png`});
  // صفحة الخطب: تحميل وكتابة
  await p.evaluate(async()=>{ window.__DB.calls.length=0; try{ await srLoad(); }catch(e){ window.__se=e.message; } });
  r.srAmtHidden=await p.evaluate(()=>SR.amtHidden);
  r.upsertSentAmount=await p.evaluate(async()=>{ await sb.from("sermons").upsert([{fri:"2026-12-04",kh_id:"kZ",who:"pri",name:"x",pid:"1",amount:20}],{onConflict:"fri,kh_id"}).select(); const row=(window.__DB.sermons||[]).find(x=>x.kh_id==="kZ"); return row ? ("amount" in row) : "no-row"; });
  r.selCols=await p.evaluate(()=>pkgSelCols("*", window.__pkg257.p09b));
  r.xlsBlocked=await p.evaluate(()=>{ let msg=""; const t0=toast; toast=m=>{msg=m}; try{ srXls(); }catch(e){} toast=t0; return /لمدير القسم/.test(msg); });
  r.srSaveOk=await p.evaluate(async()=>{ try { const { error } = await sb.from("sermons").upsert([{fri:"2026-12-11",kh_id:"kY",who:"pri",name:"y",pid:"2",amount:20}],{onConflict:"fri,kh_id"}).select(); return !error; } catch(e){ return e.message; } });
  // الأقسام: توزيع الموظفين
  await p.evaluate(()=>{try{go("dept")}catch(e){}}); await p.waitForTimeout(1200);
  r.people=await p.evaluate(()=>!!document.querySelector(".dp-people")); r.allOption=await p.evaluate(()=>!![...document.querySelectorAll("[data-dpuser] option")].find(o=>o.value==="all"));
  await p.screenshot({path:`${OUT}/${k}${OUTW?"-"+OUTW:""}-depts.png`});
  if (k==="post_admin_all_noview") { await p.evaluate(()=>writeFail({message:"حدّد القسم أولًا"})); await p.waitForTimeout(500); r.prompt=await p.evaluate(()=>/اختر القسم أولًا/.test(document.body.innerText)); await p.screenshot({path:`${OUT}/${k}${OUTW?"-"+OUTW:""}-prompt.png`}); }
  res[k]=r; await ctx.close();
 }
 await b.close(); srv.close();
 /* الحكم: من لا يملك رؤية المبالغ تُحجب عنه في الصفحتين والتصدير ولا يُرسلها، ومن يملكها يراها */
 const F=["rewardsHidden","rhHidden","srAmtHidden","xlsBlocked"], want={pre_admin:false,post_editor:true,post_admin_com:false,post_admin_all_noview:true}, bad=[];
 for (const [k,hide] of Object.entries(want)) { const r=res[k]; if (!r) { bad.push(k+": لم يعمل"); continue; } if (r.errs.length) bad.push(k+": "+r.errs[0]); F.forEach(f=>{ if (r[f]!==hide) bad.push(`${k}: ${f}=${r[f]}`); }); if (r.srSaveOk!==true) bad.push(k+": لم يُحفظ"); if (r.upsertSentAmount!==(k==="pre_admin")) bad.push(k+": إرسال المبلغ"); }
 if (!res.post_admin_all_noview?.prompt) bad.push("لا طلب لاختيار القسم");
 console.log(bad.length?"FAIL pkg-ui\n"+bad.join("\n"):"PASS pkg-ui"); process.exit(bad.length?1:0);
})();
