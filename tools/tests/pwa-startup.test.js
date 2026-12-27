const {test}=require("node:test"),a=require("node:assert/strict"),vm=require("node:vm");
const fs=require("node:fs"),crypto=require("node:crypto"),read=p=>fs.readFileSync(p,"utf8");
const origin="https://enjaz.example",root=origin+"/",version=read("sw.js").match(/const C='(jaliyat-v\d+)'/)[1];
const v=Number(version.slice(9)),older="jaliyat-v"+(v-2),previous="jaliyat-v"+(v-1);
const {split,manifest,index,sha}=require("../app_parts.js"),APP=Buffer.from("network-app;\n"),AV=sha(APP,10),MORE=Buffer.from("network-rest;\n"),MV=sha(MORE,10);
function worker({broken=false,net={},old={},app="",as=version}={}){
 const H={},bins=new Map([["unrelated-app",new Map()],[older,new Map()],[previous,new Map()]]),
   sw=read("sw.js").replace(/const C='jaliyat-v\d+'/,"const C='"+as+"'").replace(/const APP='[^']*'/,"const APP='"+app+"'"),calls=[], deleted=[]; let claims=0, skips=0;
 const key=k=>typeof k==="string"?k:k.url;
 const content=(body,ok=true)=>({ok,type:"basic",headers:{get:()=>""},clone(){return content(body,ok)},async text(){return String(body);},async json(){return JSON.parse(String(body))},async arrayBuffer(){return new Uint8Array(Buffer.from(body)).buffer;}});
 for(const [k,b] of Object.entries(old))bins.get(previous).set(root+k,content(b));
 const context={URL,Response:class{constructor(b){return content(b instanceof ArrayBuffer?Buffer.from(b):b)}},crypto:crypto.webcrypto,Uint8Array,AbortController,setTimeout,clearTimeout,console,
 self:{registration:{scope:root},addEventListener:(n,f)=>H[n]=f,clients:{claim(){claims++}},skipWaiting(){skips++;return Promise.resolve()}},
 caches:{
  async open(n){if(!bins.has(n))bins.set(n,new Map());const b=bins.get(n);return{match:async k=>b.get(key(k)),put:async(k,v)=>b.set(key(k),v)}},
  async keys(){return [...bins.keys()]},async delete(n){deleted.push(n);return bins.delete(n)},
  async match(k){for(const b of bins.values())if(b.has(key(k)))return b.get(key(k))}
 },
 fetch:async q=>{const u=key(q);calls.push(u);const rel=u.slice(root.length);if(rel in net)return content(net[rel]);if(u===root)return content(`<script src="app.js?v=${AV}" data-more="app-more.js?v=${MV}" defer></script>`);if(u.includes("app-parts/"))return content("",false);if(u.includes('app-more.js'))return content(MORE);if(u.includes('app.js'))return broken?content(broken==="mismatch"?"other build":"missing",broken==="mismatch"):content(APP);return content("network:"+u);}
 };
 vm.createContext(context);vm.runInContext(sw,context);
 const emit=(n,other={})=>{let p;H[n]({...other,waitUntil(x){p=x}});return p;};
 const nav=async url=>{let p;H.fetch({request:{url,method:"GET",mode:"navigate",headers:{has:()=>false}},respondWith(x){p=x},waitUntil(){}});return (await p).text()};
 return {emit,nav,bins,calls,deleted,count:()=>({claims,skips})};
}
test("إقلاع التطبيق من نسخة كاملة، ولا يحل أي مسار عام محل شاشة الموظف",async()=>{
 const w=worker();await w.emit("install");a.equal(w.count().skips,1,"النسخة المكتملة تتفعّل وحدها: من علق عنده الفتح لا يصل إلى زر التحديث (23/12/2026)");
 a.ok(w.bins.get(version).has(root+"app.js?v="+AV));
 a.ok(w.bins.get(version).has(root+"app-more.js?v="+MV),"البقية مخزنة فتعمل دون اتصال");
 a.ok(w.bins.get(version).has(root+"vendor/supabase-js@2.45.4/supabase.js"));
 a.ok((await w.nav(root)).includes("app.js?v="+AV));
 for(const path of ["about/","about/en/","bawaba/","other/index.html"]){
  a.equal(await w.nav(root+path),"network:"+root+path);
 }
 a.ok((await w.nav(root+"index.html")).includes("app.js?v="+AV));
 a.equal(w.calls.filter(x=>x===root).length,1);
 await w.emit("activate");
 a.deepEqual(w.deleted,[older]); a.ok(w.bins.has("unrelated-app"));
 a.equal(w.count().claims,1);
 await w.emit("message",{data:{type:"ACTIVATE_APP_UPDATE"},source:{url:root+"about/"}});
 a.equal(w.count().skips,1);
 await w.emit("message",{data:{type:"ACTIVATE_APP_UPDATE"},source:{url:root}});
 a.equal(w.count().skips,2);
});
test("ملف تشغيل ناقص لا يفعّل نسخة معطلة، ومكتبة الإقلاع تطابق بصمة الحماية",async()=>{
 const w=worker({broken:true});
 await a.rejects(w.emit("install"),/startup dependency unavailable/);a.equal(w.count().skips,0);
 a.ok(!w.bins.get(version).has(root));
 a.equal(crypto.createHash("sha384").update(fs.readFileSync("vendor/supabase-js@2.45.4/supabase.js")).digest("base64"),"0w2KAL2YHP6wKOkUDzkCDGgVvfmHnj02DHeQ6XcHOgTfFsGyonKOpShMH1x6nk9o");
});
test("التحديث إجباري بلا زر، وسؤال المتصفح لا يوقفه",()=>{
 const m=read("src/modules/add463.js"),legacy=read("src/modules/add40.js"),base=read("src/base/index.html"),dep=read("src/modules/add81.js");
 a.doesNotMatch(read("src/modules/add17.js"),/upd-bar|serviceWorker/);a.doesNotMatch(m,/createElement\("button"\)|<button|addEventListener\("click"/);
 a.match(read("src/modules/add240.js"),/if \(UPD\.go\) return;/);
 a.doesNotMatch(legacy,/sw\.js\?t=|setTimeout\(\(\) => location\.reload\(\)/);
 a.match(base,/if\(error\)\{showStartupAssetError/);
 a.match(dep,/start0\(session,sc\)/);
});

test("خوادم النشر المختلفة لحظة: عامل أقدم لا يعود بالصفحة، وعامل جديد لا يحفظ صفحة نسخة أخرى",async()=>{
 await a.rejects(worker({as:"jaliyat-v"+(v-3)}).emit("install"),/older release/);
 await a.rejects(worker({app:"aaaaaaaaaa.bbbbbbbbbb"}).emit("install"),/another release/);
 const w=worker({app:AV+"."+MV});await w.emit("install");a.equal(w.count().skips,1);
 const m=JSON.parse(read("app-parts/index.json"));a.equal(/const APP='([^']*)'/.exec(read("sw.js"))[1],m.v+"."+m.more.v,"البصمة المكتوبة هي المنشورة");
});

const big=edit=>Buffer.from(Array.from({length:9000},(_,i)=>`function f${i}(a){return a*${i}+${i===5000&&edit?7:1}}`).join("\n")+"\n");
const release=(b,r=MORE)=>{const m=index(b,r);return{m,url:"app.js?v="+m.v,rest:"app-more.js?v="+m.more.v,files:{"":`<script src="app.js?v=${m.v}" data-more="app-more.js?v=${m.more.v}" defer></script>`,["app.js?v="+m.v]:b,["app-more.js?v="+m.more.v]:r,"app-parts/index.json":JSON.stringify(m),...Object.fromEntries([b,r].flatMap(split).map(p=>["app-parts/"+sha(p,16)+".js",p]))}}};
const stored=r=>({[r.url]:r.files[r.url],[r.rest]:r.files[r.rest],"app-parts/index.json":r.files["app-parts/index.json"]});
test("التحديث يُركَّب من النسخة المخزنة والأجزاء المتغيرة وحدها، مطابقًا للملف بايتًا ببايت",async()=>{
 const A=release(big(false)),B=release(big(true)),w=worker({net:B.files,old:stored(A)});await w.emit("install");
 const got=Buffer.from(await w.bins.get(version).get(root+B.url).arrayBuffer());a.ok(got.equals(B.files[B.url]));
 a.ok(!w.calls.includes(root+B.url),"لا ينزّل الملف كاملًا");const n=w.calls.filter(u=>/app-parts\/[0-9a-f]+\.js/.test(u)).length;a.ok(n>=1&&n<=2,"أجزاء منزّلة: "+n);
});
test("جزء تالف أو قائمة لنسخة أخرى: يعود إلى الملف الكامل المطابق للبصمة",async()=>{
 const A=release(big(false)),B=release(big(true)),bad={...B.files};for(const k in bad)if(/app-parts\/[0-9a-f]+\.js/.test(k))bad[k]=Buffer.from(bad[k]).fill(32);
 for(const net of [bad,{...B.files,"app-parts/index.json":A.files["app-parts/index.json"]}]){const w=worker({net,old:stored(A)});await w.emit("install");
  a.ok(w.calls.includes(root+B.url));a.ok(Buffer.from(await w.bins.get(version).get(root+B.url).arrayBuffer()).equals(B.files[B.url]));}
});
test("ملف لا يطابق بصمة عنوانه لا يُخزَّن ولا يستبدل نسخة عاملة",async()=>{
 const w=worker({broken:"mismatch"});await a.rejects(w.emit("install"),/startup dependency unavailable/);a.ok(!w.bins.get(version).has(root));
});
test("تعديل في app-more.js وحده: أجزاؤه المتغيرة فقط، وapp.js لا يُنزَّل",async()=>{
 const A=release(big(false),big(false)),B=release(big(false),big(true)),w=worker({net:B.files,old:stored(A)});await w.emit("install");
 a.ok(Buffer.from(await w.bins.get(version).get(root+B.rest).arrayBuffer()).equals(B.files[B.rest]));
 a.ok(!w.calls.some(u=>/\/app(-more)?\.js/.test(u)),"لا ملف كامل");a.ok(w.calls.filter(u=>/app-parts\/[0-9a-f]+\.js/.test(u)).length<=2);
});
test("الترقية من نسخة الملف الواحد (v643) تنزّل الملفين كاملين وتعمل",async()=>{
 const o=big(false),m=manifest(o),B=release(big(true),MORE),w=worker({net:B.files,old:{["app.js?v="+m.v]:o,"app-parts/index.json":JSON.stringify(m)}});await w.emit("install");
 for(const u of [B.url,B.rest])a.ok(Buffer.from(await w.bins.get(version).get(root+u).arrayBuffer()).equals(B.files[u]));
});
test("الأجزاء المنشورة تساوي app.js وapp-more.js المنشورين",()=>{const m=JSON.parse(read("app-parts/index.json")),h=read("index.html");
 for(const [f,x] of [["app.js",m],["app-more.js",m.more]]){a.ok(Buffer.concat(x.parts.map(p=>fs.readFileSync("app-parts/"+p[0]+".js"))).equals(fs.readFileSync(f)),f);a.ok(h.includes(f+"?v="+x.v));}});
