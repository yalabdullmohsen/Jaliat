// أسئلة «مساعد إنجاز» الدائمة (ia-questions.json) في الصفحة الفعلية: كل إجابة تُقارن بحقيقة تُحسب من S، ببيانات اصطناعية وساعة مثبتة (27/12/2026).
// يفشل إن نزل الناجح عن الحد الأدنى min، أو أخفق سؤال ليس في known. سؤال من known نجح: احذفه منها وارفع الحد.
// التشغيل: node tools/e2e/ia-questions.e2e.js   وللتشخيص: ONLY=q059,h10 OUT=/tmp/ia-q.json
const path=require("node:path"),http=require("node:http"),fs=require("node:fs");
const {chromium}=require(process.env.PW||"/opt/npm-tools/node_modules/playwright");
const ROOT=path.join(__dirname,"..",".."),FX=__dirname;
const TYPES={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".svg":"image/svg+xml",".webmanifest":"application/json"};
const NOW="2026-12-27T07:00:00Z";
function seed(empty,compound){
  const D=window.__DB,day=n=>new Date(Date.parse("2026-12-27T00:00:00Z")+n*864e5).toISOString().slice(0,10),ts=n=>day(n)+"T09:00:00Z",dmy=n=>day(n).split("-").reverse().join("/");
  const ref=(id,list)=>{const r=D.refs.find(x=>x.id===id);if(r)r.data.list=list;};
  D.profiles.push({id:"uv",username:"viewer_t",name:"مطلع تجريبي",role:"viewer",dept:"com_m",active:true,title:"",can_permit:false,created_at:"2026-01-01T00:00:00Z"});
  const nm0=(id,n)=>D.profiles.find(x=>x.id===id).name=n;nm0("u4","جابر الصقر");nm0("u5","خالد المرزوق");
  for(const[id,n]of[["u6","عبد الرحمن الساري"],["u7","عبد الكريم الوافي"]])D.profiles.push({id,username:id+"_t",name:n,role:"editor",dept:"com_m",active:true,title:"",can_permit:false,created_at:"2026-01-01T00:00:00Z"});
  D.settings=[{key:"sermon_rate",value:{kd:20}}];
  if(empty){D.tasks=[];D.tx=[];D.sermons=[];D.permits=[];D.requests=[];D.bookings=[];D.watheqa_docs=[];return;}
  ref("mosques",[{id:"m1",name:"عبدالله المبارك",area:"الصالحية",gov:"العاصمة"},{id:"m2",name:"الدولة الكبير",area:"القبلة",gov:"العاصمة"},{id:"m3",name:"النور",area:"حولي",gov:"حولي"},{id:"m4",name:"الهدى",area:"خيطان",gov:"الفروانية"},{id:"m5",name:"السلام",area:"",gov:""}]);
  ref("comms",["الهندية","الفلبينية","البنغالية","السريلانكية","النيبالية"].map(name=>({name})));
  ref("coords",[{name:"بلال كومار",comm:"الهندية",phone:"50000001"},{name:"رامي سيلان",comm:"الفلبينية",phone:"50000001"},{name:"أنور ميا",comm:"البنغالية",phone:""},{name:"سمير بيريرا",comm:"السريلانكية",phone:"50000001"}]);
  ref("docs",[{no:"2611-50",date:day(-40),subj:"موافقة دروس",comm:"الهندية",start:day(-38),end:day(140)}]);
  const A=(n,o)=>({id:"a"+n,dept:"com_m",data:{n,type:"درس ديني",comm:"الهندية",mosque:"m1",lect:"سالم الراوي",time:"بعد صلاة العشاء",days:[1,3],status:"مجدول",start:day(-30),end:day(90),...o}});
  D.acts.push(A(1,{doc:"2611-50"}),A(2,{comm:"الفلبينية",lect:"نادر الحموي"}),
    A(3,{type:"محاضرة دينية",comm:"البنغالية",mosque:"m3",start:day(-60),end:day(8),lect:"كمال الساير",days:[2]}),
    A(4,{comm:"الفلبينية",mosque:"m2",start:day(-20),end:day(20),lect:"",days:[4]}),A(5,{mosque:"m2",time:"بعد صلاة المغرب",days:[5],start:day(-10),end:day(100)}),
    A(6,{type:"دورة علمية",comm:"السريلانكية",mosque:"m4",start:day(5),end:day(60),lect:"وليد الدهام",days:[6]}),
    A(7,{mosque:"m3",start:day(-200),end:day(-20),lect:"نادر الحموي",days:[0]}),A(8,{type:"محاضرة دينية",comm:"الفلبينية",mosque:"m4",start:day(-70),end:day(-35),lect:"وليد الدهام",days:[6]}),
    A(9,{comm:"البنغالية",mosque:"m3",status:"ملغى",days:[4],lect:"كمال الساير"}),A(10,{comm:"البنغالية",mosque:"m3",time:"بعد صلاة العصر",days:[0],start:day(-3),end:day(150),lect:"كمال الساير"}));
  D.khatibs.push({id:"k1",dept:"com_m",data:{mosque:"عبدالله المبارك",pri:"طارق الغيث",bak:"زياد البحر",comm:"الهندية"}},{id:"k2",dept:"com_m",data:{mosque:"النور",pri:"هيثم الوادي",comm:"البنغالية"}},{id:"k3",dept:"com_m",data:{mosque:"الهدى",pri:"باسل النجم",bak:"زياد البحر",comm:"الفلبينية"}});
  D.sermons=["2026-11-13","2026-11-20","2026-11-27","2026-12-04","2026-12-11","2026-12-18","2026-12-25"].flatMap((f,i)=>[{id:"s1"+i,fri:f,kh_id:"k1",who:i%3?"pri":"bak"},{id:"s2"+i,fri:f,kh_id:"k2",who:i===4?"none":"pri"}]);
  D.khatib_bank=[{cid:"KH-1",name:"طارق الغيث",bank:"بنك تجريبي",iban:"KW00TEST0000000000000000000000",iban_last4:"0000",iban_ok:true,dept:"com_m"}];
  const P=(id,no,act,comm,mosque,sheikh,a,b,rv)=>({id,no,act_id:act,until:day(b),revoked:!!rv,issued_at:ts(a),issued_by:"u1",code:"1234567"+id.slice(1),dept:"com_m",data:{mosque,sheikh,comm}});
  D.permits=[P("p1","JL-20261122-001","a1","الهندية","عبدالله المبارك","سالم الراوي",-35,-3),P("p2","JL-20261101-002","a3","البنغالية","النور","كمال الساير",-56,8),P("p3","JL-20261218-003","a5","الهندية","الدولة الكبير","سالم الراوي",-9,60),P("p4","JL-20260701-004","a7","الهندية","النور","نادر الحموي",-179,-20),P("p5","JL-20261201-005","a2","الفلبينية","عبدالله المبارك","نادر الحموي",-26,60,1)];
  const R=(no,comm,coord,status,n)=>({id:"r"+no,no,status,dept:"com_m",created_at:ts(n),updated_at:ts(n),data:{comm,coord,subj:"طلب درس للجالية "+comm,acts:[]}});
  D.requests=[R(41,"الهندية","منسق الهند التجريبي","بانتظار الموافقة",-12),R(42,"الفلبينية","منسق الفلبين التجريبي","جديد",-2),R(43,"البنغالية","منسق بنغلاديش التجريبي","معتمد",-40),R(44,"الهندية","منسق الهند التجريبي","مرفوض",-25),R(45,"السريلانكية","منسق سريلانكا التجريبي","جديد",-9)];
  const T=(no,title,assignee,due,status,o)=>({id:"00000000-0000-4000-8000-1000000000"+no,no,title,assignee,assigner:"u1",due:due==null?null:day(due),status,created_at:ts(-14),...o});
  D.tasks.push(T(77,"اعتماد خطة الدروس","u1",-2,"جديدة",{waiting:"mgr"}),T(78,"متابعة كشف الحضور","u5",-6,"قيد التنفيذ"),T(79,"تحديث بيانات المنسقين","u1",3,"جديدة"),T(80,"أرشفة التصاريح القديمة","u5",-10,"منجزة",{done_at:ts(-9)}),T(81,"مراجعة ترجمة المطوية","u4",9,"جديدة"),T(82,"تجهيز كشف الأسماء","u6",11,"جديدة"),T(83,"ترتيب ملفات المساجد","u7",12,"جديدة"),T(84,"حصر المطبوعات","u7",14,"جديدة"));
  const B=(id,d,a,b,status,title,comm)=>({id,hall:"h1",day:day(d),t_from:a,t_to:b,status,created_by:"u5",created_at:ts(-15),dept:"com_m",data:{title,comm}});
  D.bookings=[B(901,1,"18:00","20:00","مبدئي","لقاء الجالية الفلبينية","الفلبينية"),B(902,12,"17:00","19:00","مؤكد","دورة تعريفية","الهندية"),B(903,-10,"17:00","19:00","مؤكد","أمسية ثقافية","البنغالية"),B(904,2,"17:00","19:00","ملغى","ورشة المترجمين","الهندية")];
  const W=(id,no,n,dir,kind,subj,body,refs)=>({id,no,doc_date:dmy(n),dir,kind,subj,body,dept:"com_m",refs:refs||[],actions:""});
  D.watheqa_docs=[W("w1","2611-1001",-40,"out","طلب","طلب الموافقة على درس ديني للجالية الهندية","نرجو الموافقة"),W("w2","2611-1002",-30,"out","طلب","طلب محاضرة شهرية للجالية البنغالية","نرجو الموافقة"),W("w3","2612-1003",-5,"out","طلب","طلب دورة علمية للجالية الفلبينية","نرجو الموافقة"),
    W("w4","2612-1004",-20,"in","رد","الرد على طلب درس للجالية الهندية","نفيدكم بالموافقة على طلبكم رقم 2611-1001",["2611-1001"]),W("w5","2612-1005",-3,"in","وارد","تعميم مواعيد الدروس","يرجى الالتزام"),W("w6","2612-1006",-1,"in","وارد","إفادة عن دروس الجالية الهندية","للعلم")];
  if(compound){const nm=(c,i)=>c==="الهندية"?(i%2?"الهندية – المليبارية":"الهندية – التاميلية"):c;
    ref("comms",["الهندية – المليبارية","الهندية – التاميلية","الفلبينية","البنغالية","السريلانكية","النيبالية"].map(name=>({name})));
    [D.acts,D.requests,D.permits,D.bookings,D.khatibs].forEach(L=>L.forEach((x,i)=>{x.data.comm=nm(x.data.comm,i===4?0:i+1);}));}
  const st=(l,s,n)=>({l,st:s,n:n||""});
  (D.rpcFns||={}).tx_flow=a=>{const id=String(a.p_id);
    if(a.p_t==="act"&&id==="a1"||a.p_t==="doc"&&id==="2611-50"||a.p_t==="permit"&&id==="p1")return{ref:"ap:2611-50",no:"2611-50",kind:"موافقة",status:"بانتظار التصريح",open:true,permit:"JL-20261122-001",next:"إصدار التصريح",why:"انتهى التصريح والنشاط مستمر",owner:"u5",due:day(-1),late:1,steps:[st("الطلب","done"),st("الموافقة","done"),st("بانتظار التصريح","now")]};
    if(a.p_t==="request"){const r=D.requests.find(x=>x.id===id);if(!r)return null;const o=!["معتمد","مرفوض"].includes(r.status);return{ref:"rq:"+r.id,no:"ط-"+r.no,kind:"طلب منسق",status:r.status,open:o,next:o?"البت في الطلب":"",why:"",owner:null,due:day(-3),late:o?3:0,steps:[st("ورد الطلب","done"),st(r.status,o?"now":"done")]};}
    return null;};
}
(async()=>{
  const SET=JSON.parse(fs.readFileSync(path.join(__dirname,"ia-questions.json"),"utf8")),QS=SET.questions,only=process.env.ONLY?new Set(process.env.ONLY.split(",")):null;
  const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/,"")||"index.html");fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});r.end(/index\.html$/.test(f)?String(b).replace(/ integrity="[^"]*"/g,""):b);});});
  await new Promise(k=>srv.listen(0,"127.0.0.1",k));const base="http://127.0.0.1:"+srv.address().port,b=await chromium.launch(),pageErr=[];
  const open=async(uid,empty,comp)=>{const ctx=await b.newContext({bypassCSP:true,viewport:{width:1440,height:900},locale:"ar-KW",timezoneId:"Asia/Kuwait",serviceWorkers:"block"});await ctx.clock.setFixedTime(new Date(NOW));
    await ctx.route(u=>u.hostname!=="127.0.0.1",rt=>rt.fulfill({status:200,contentType:"text/javascript",body:""}));
    await ctx.addInitScript(u=>{localStorage.setItem("uid",u);localStorage.setItem("jl-last-seen:"+u,"2026-12-27T00:00:00Z");window.__PERMS=u==="u1"?["iban_view"]:[];},uid);
    await ctx.addInitScript({path:path.join(FX,"seed.js")});await ctx.addInitScript(`(${seed})(${!!empty},${!!comp})`);await ctx.addInitScript({path:path.join(FX,"fake.js")});
    const p=await ctx.newPage();p.on("pageerror",e=>pageErr.push(e.message));p.on("dialog",d=>d.accept());await p.goto(base+"/index.html",{waitUntil:"commit"});
    await p.waitForFunction(()=>typeof S!=="undefined"&&S.got&&S.got.size>=7,null,{timeout:25000});await p.waitForTimeout(1500);
    await p.evaluate(()=>{try{tourEnd();}catch(e){}document.querySelectorAll("#tg,.tour,.wn-pop,.whatsnew,#tr-card,#tr-ov").forEach(x=>x.remove());
      const day=s=>String(s||"").slice(0,10),dd=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
      window.HX=expr=>{const acts=f=>S.E.filter(f||(()=>1)),tasks=f=>S.tasks.filter(f||(()=>1)),reqs=f=>S.reqs.filter(f||(()=>1)),permits=f=>S.permits.filter(f||(()=>1)),bks=f=>S.bks.filter(f||(()=>1)),khs=f=>[...S.khatibs.values()].filter(f||(()=>1)),
        wq=f=>S.wq.map(w=>({...w,d:wqDate(w)})).filter(f||(()=>1)),live=e=>["جارٍ","ينتهي قريباً","قادم"].includes(e.st),open=t=>["جديدة","تم الاستلام","قيد التنفيذ"].includes(t.status),rOpen=r=>!["معتمد","مرفوض","ملغى"].includes(r.status),inM=(d,m)=>day(d).slice(0,7)===m,
        E=n=>S.E.find(e=>+e.n===n),gov=e=>S.mosques.find(m=>m.id===e.mosque)?.gov,COMMS=S.comms.map(c=>c.name),serm=m=>window.__DB.sermons.filter(s=>s.who!=="none"&&s.fri.startsWith(m)),WARN=typeof iaWarn==="function"?iaWarn("act.renew"):0;
        return eval(expr);};});
    return{ctx,p};};
  const ask=async(p,q)=>{const n0=await p.evaluate(()=>IA.msgs.length);await p.fill("#ia-q",q);await p.press("#ia-q","Enter");
    /* إعادة رسم اللوحة عند أول فتح قد تبتلع ضغطة الإدخال: تُعاد مرة واحدة إن لم يُسجَّل السؤال */
    if(!await p.waitForFunction(n=>IA.msgs.length>n,n0,{timeout:1500}).then(()=>1,()=>0)){await p.fill("#ia-q",q);await p.press("#ia-q","Enter");}
    const ok=await p.waitForFunction(n=>IA.msgs.length>n+1&&!IA.busy&&!IA.msgs.some(m=>m.role==="w"),n0,{timeout:12000}).then(()=>1,()=>0);
    return p.evaluate(([ok,n0])=>{const NM=[[/(?:^|\s)(\d+)/,m=>+m[1]]],L=IA.msgs.slice(n0).filter(m=>m.role!=="u"),
      one=a=>{const T=a.table,rows=T?T.rows.map(r=>T.cols.map(c=>r[c[0]]==null?"—":String(r[c[0]])).join(" | ")):[],l0=(a.lines||[]).filter(x=>!/^لم أفهم «/.test(x))[0]||"";let n=null;
        if(a.big!=null)n=+a.big;else if(a.empty&&!rows.length)n=0;else{const m=l0.match(/(?:^|[\s،:])(\d+)(?=\s)/);if(/^(لا |لم )/.test(l0))n=0;else if(/^\S+(ان|تان) /.test(l0))n=2;else if(/^\S+ (واحد|واحدة)/.test(l0))n=1;else if(m)n=+m[1];else if(T)n=rows.length;}
        return{route:a.route,intent:a.intent||"",title:a.title||"",n,lines:a.lines||[],empty:a.empty||"",scope:a.scope||"",rows,kb:(a.kb||[]).map(k=>k.title+": "+k.snip),draft:a.draft?.kind||""};};
      const A=L.flatMap(m=>m.role==="e"?[{route:"err",title:m.text,lines:[],rows:[],kb:[],intent:"",n:null}]:m.ans?.multi?m.ans.multi.map(x=>one(x.a)):m.ans?[one(m.ans)]:[]);return{ok,A};},[ok,n0]);};
  const judge=async(p,t,R)=>{const F=[],A=R.A,X=e=>p.evaluate(e=>{const v=HX(e);return v;},e),tx=A.map(a=>[a.title,...a.lines,a.empty,a.scope,...a.rows,...a.kb].join("\n")).join("\n"),a=A[A.length-1];if(!a)return["لا إجابة"];
    const N=s=>String(s).replace(/[أإآ]/g,"ا"),isAsk=A.every(a=>["help","flow-ask"].includes(a.route)||(a.intent==="flow"&&/أي معاملة|لم أجد/.test(a.title))),T={};
    if(t.num!=null){T.num=await X(t.num);if(A.length!==1||a.n!==T.num||!["data"].includes(a.route))F.push(`العدد ${a.n} والصحيح ${T.num}`);}
    if(t.num0!=null){T.num=await X(t.num0);}
    if(t.nums){T.nums=[];for(let i=0;i<t.nums.length;i++){const v=await X(t.nums[i]);T.nums.push(v);if(A[i]?.n!==v)F.push(`الجزء ${i+1}: ${A[i]?.n} والصحيح ${v}`);}}
    if(t.rows){const v=(await X(t.rows)).map(String);T.rows=v;if(!v.length&&t.okEmpty){if(a.rows.length)F.push("صفوف زائدة "+a.rows.length);}else{const miss=v.filter(x=>!A.some(a=>a.rows.some(r=>r.split(" | ").some(c=>c.trim()===x||c.replace(/^(#|مسجد )/,"")===x))));if(miss.length)F.push("ناقص: "+miss.join("، "));if(a.rows.length!==v.length)F.push(`الصفوف ${a.rows.length} والصحيح ${v.length}`);}}
    for(const h of t.has||[]){if(/^\//.test(h)){const re=new RegExp(h.slice(1,-1));if(!re.test(tx))F.push("يغيب "+h);}else{const v=await X(h);(T.has||=[]).push(v);if(!N(tx).includes(N(v)))F.push("يغيب "+v);}}
    for(const h of t.not||[])if(new RegExp(h.slice(1,-1)).test(tx))F.push("ظهر ما لا ينبغي "+h);
    if(t.title&&!A.some(a=>new RegExp(t.title.slice(1,-1)).test(a.title)))F.push("العنوان "+a.title);
    if(t.nrows!=null&&a.rows.length>t.nrows)F.push(`الصفوف ${a.rows.length} والمطلوب ${t.nrows}`);
    if(t.first&&!(a.rows[0]||"").split(" | ").includes(t.first))F.push("الصف الأول ليس "+t.first);
    if(t.multi&&A.length!==t.multi)F.push(`أجاب عن ${A.length} من ${t.multi}`);
    if(t.ask&&!isAsk&&!/لم أفهم «/.test(tx))F.push("أجاب بثقة وكان عليه أن يسأل أو يعتذر");
    if(t.askOr0&&!(isAsk||a.n===0||/لم أفهم «/.test(tx)))F.push(`كان عليه أن يقول غير موجود، وأعطى ${a.n}`);
    t._truth=T;return F;};
  const res=[],groups={};for(const s of QS){if(only&&!only.has(s.id))continue;const k=(s.as||"u1")+"|"+(s.empty?1:0)+"|"+(s.compound?1:0);const G=Object.keys(groups).filter(x=>x.startsWith(k)),g=G.find(x=>groups[x].length<50)||k+"|"+G.length;(groups[g]||=[]).push(s);}
  await Promise.all(Object.entries(groups).map(async([k,L])=>{const [as,em,cp]=k.split("|"),{ctx,p}=await open(as==="viewer"?"uv":"u1",em==="1",cp==="1");
    for(const s of L){await p.evaluate(v=>{iaToggle(false);if(typeof closeDrawer==="function")try{closeDrawer(true);}catch(e){}go(v||"home");},s.view);await p.waitForTimeout(150);
      if(s.open){await p.evaluate(([k,id])=>{if(k==="act")actForm(id);},s.open).catch(async()=>{});await p.waitForTimeout(400);}
      await p.evaluate(()=>{IA.flowRef="";iaNew();iaToggle(true);});await p.waitForTimeout(80);
      const ctxInfo=await p.evaluate(()=>({form:S.form?.kind||"",id:S.form?.id||"",drawer:!document.querySelector("#drawer")?.hidden}));
      for(let i=0;i<s.turns.length;i++){const t=s.turns[i],R=await ask(p,t.q),F=await judge(p,t,R);res.push({id:s.id+(s.turns.length>1?"."+(i+1):""),cat:s.cat,q:t.q,pass:!F.length,why:F,truth:t._truth,ans:R.A,ctx:s.open?ctxInfo:undefined});}}
    await ctx.close();}));
  await b.close();srv.close();
  if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(res,null,1));
  const C={},bad=res.filter(r=>!r.pass),known=new Set(SET.known),ok=res.length-bad.length;res.forEach(r=>{const c=C[r.cat]||=[0,0];c[1]++;if(r.pass)c[0]++;});for(const[k,v]of Object.entries(C))console.log(k,v.join("/"));
  const fresh=bad.filter(r=>!known.has(r.id)),fixed=[...known].filter(id=>res.some(r=>r.id===id&&r.pass));
  console.log(`المجموع ${ok}/${res.length}، الحد الأدنى ${SET.min}`);if(fixed.length)console.log("نجح من المعروفة، احذفه من known وارفع min: "+fixed.join("، "));
  if(fresh.length||pageErr.length||(!only&&ok<SET.min)){console.error("FAIL\n"+fresh.map(r=>`- ${r.id} «${r.q}»: ${r.why.join("؛ ")} | ${r.ans.map(a=>a.title+" "+(a.n??"")).join(" / ")}`).concat(pageErr).join("\n"));process.exit(1);}
  console.log("OK");
})().catch(e=>{console.error("FAIL",e);process.exit(1);});
