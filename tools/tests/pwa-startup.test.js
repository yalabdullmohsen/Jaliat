const {test}=require("node:test"),a=require("node:assert/strict"),vm=require("node:vm");
const fs=require("node:fs"),crypto=require("node:crypto"),read=p=>fs.readFileSync(p,"utf8");
const origin="https://enjaz.example",root=origin+"/",version=read("sw.js").match(/const C='(jaliyat-v\d+)'/)[1];
const v=Number(version.slice(9)),older="jaliyat-v"+(v-2),previous="jaliyat-v"+(v-1);
function worker({broken=false}={}){
 const H={},bins=new Map([["unrelated-app",new Map()],[older,new Map()],[previous,new Map()]]),
   sw=read("sw.js"),calls=[], deleted=[]; let claims=0, skips=0;
 const key=k=>typeof k==="string"?k:k.url;
 const content=(body,ok=true)=>({ok,type:"basic",headers:{get:()=>""},clone(){return content(body,ok)},async text(){return body;}});
 const context={URL,AbortController,setTimeout,clearTimeout,console,
 self:{registration:{scope:root},addEventListener:(n,f)=>H[n]=f,clients:{claim(){claims++}},skipWaiting(){skips++;return Promise.resolve()}},
 caches:{
  async open(n){if(!bins.has(n))bins.set(n,new Map());const b=bins.get(n);return{match:async k=>b.get(key(k)),put:async(k,v)=>b.set(key(k),v)}},
  async keys(){return [...bins.keys()]},async delete(n){deleted.push(n);return bins.delete(n)},
  async match(k){for(const b of bins.values())if(b.has(key(k)))return b.get(key(k))}
 },
 fetch:async q=>{const u=key(q);calls.push(u);if(u===root)return content('<script src="app.js?v=abc123" defer></script>');if(u.includes('app.js')&&broken)return content("missing",false);return content("network:"+u);}
 };
 vm.createContext(context);vm.runInContext(sw,context);
 const emit=(n,other={})=>{let p;H[n]({...other,waitUntil(x){p=x}});return p;};
 const nav=async url=>{let p;H.fetch({request:{url,method:"GET",mode:"navigate",headers:{has:()=>false}},respondWith(x){p=x},waitUntil(){}});return (await p).text()};
 return {emit,nav,bins,calls,deleted,count:()=>({claims,skips})};
}
test("إقلاع التطبيق من نسخة كاملة، ولا يحل أي مسار عام محل شاشة الموظف",async()=>{
 const w=worker();await w.emit("install");a.equal(w.count().skips,0);
 a.ok(w.bins.get(version).has(root+"app.js?v=abc123"));
 a.ok(w.bins.get(version).has(root+"vendor/supabase-js@2.45.4/supabase.js"));
 a.match(await w.nav(root),/app\.js\?v=abc123/);
 for(const path of ["about/","about/en/","bawaba/","other/index.html"]){
  a.equal(await w.nav(root+path),"network:"+root+path);
 }
 a.match(await w.nav(root+"index.html"),/app\.js\?v=abc123/);
 a.equal(w.calls.filter(x=>x===root).length,1);
 await w.emit("activate");
 a.deepEqual(w.deleted,[older]); a.ok(w.bins.has("unrelated-app"));
 a.equal(w.count().claims,1);
 await w.emit("message",{data:{type:"ACTIVATE_APP_UPDATE"},source:{url:root+"about/"}});
 a.equal(w.count().skips,0);
 await w.emit("message",{data:{type:"ACTIVATE_APP_UPDATE"},source:{url:root}});
 a.equal(w.count().skips,1);
});
test("ملف تشغيل ناقص لا يفعّل نسخة معطلة، ومكتبة الإقلاع تطابق بصمة الحماية",async()=>{
 const w=worker({broken:true});
 await a.rejects(w.emit("install"),/startup dependency unavailable/);
 a.ok(!w.bins.get(version).has(root));
 a.equal(crypto.createHash("sha384").update(fs.readFileSync("vendor/supabase-js@2.45.4/supabase.js")).digest("base64"),"0w2KAL2YHP6wKOkUDzkCDGgVvfmHnj02DHeQ6XcHOgTfFsGyonKOpShMH1x6nk9o");
});
test("لا يعاد تحميل الصفحة عند تحديث الخلفية، ولا يُطبّق التحديث في نموذج مفتوح",()=>{
 const m=read("src/modules/add17.js"), legacy=read("src/modules/add40.js"),base=read("src/base/index.html"),dep=read("src/modules/add81.js");
 a.match(m,/if\(!requested\)\{if\(hadController\)notify\(\);return;\}/);
 a.match(m,/if\(editing\(\)\)\{notify\(\);return;\}/);
 a.doesNotMatch(legacy,/sw\.js\?t=|setTimeout\(\(\) => location\.reload\(\)/);
 a.match(base,/if\(error\)\{showStartupAssetError/);
 a.match(dep,/_start81\(session,sc\)/);
});
