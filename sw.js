const C='jaliyat-v839';
const APP='03618c13d0.89f908a897';   /* بصمتا app.js وapp-more.js لهذه النسخة، يكتبها tools/app_parts.js */
const ROOT=new URL('./',self.registration.scope);
const CORE_SDK=new URL('vendor/supabase-js@2.45.4/supabase.js',ROOT).href;
const NOCACHE=/\/(rest|auth|storage|functions|realtime|graphql)\/v1\/|\/api\/|\.gz$|\/sw\.js$/;
const FIXED=/^https:\/\/(cdn\.jsdelivr\.net\/npm\/[^/]+@\d|cdnjs\.cloudflare\.com\/ajax\/libs\/[^/]+\/\d)/;
const isHome=(u)=>u.origin===ROOT.origin&&(u.pathname===ROOT.pathname||u.pathname===new URL('index.html',ROOT).pathname);
const cacheable=r=>!!r&&(r.ok||r.type==='opaque')&&!/no-store/i.test(r.headers.get('cache-control')||'');
function forNetwork(url,cache='reload'){
 const c=new AbortController(), t=setTimeout(()=>c.abort(),9000);
 return fetch(url,{cache,credentials:'omit',signal:c.signal}).finally(()=>clearTimeout(t));
}
/* v642: app.js عنوانه بصمة محتواه، فلا يُخزَّن إلا بعد مطابقتها. التحديث يُركَّب من النسخة المخزنة + الأجزاء المتغيرة (app-parts/)،
   وأي نقص أو عدم تطابق يعود إلى تنزيل الملف كاملًا. */
const PARTS=new URL('app-parts/index.json',ROOT).href;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const matches=async(buf,v)=>hex(await crypto.subtle.digest('SHA-256',buf)).startsWith(v);
const asBundle=buf=>new Response(buf,{status:200,headers:{'Content-Type':'text/javascript; charset=utf-8'}});
/* القائمة المنشورة لملف app.js، وفي more قائمة app-more.js. لا تُستعمل قائمة لنسخة أخرى */
const listed=(m,v)=>m&&m.v===v&&Array.isArray(m.parts)&&m.parts.every(p=>/^[0-9a-f]{16}$/.test(p[0])&&p[1]>0)?m.parts:null;
async function storedParts(){
 const have=new Map();
 for(const k of (await caches.keys()).filter(k=>/^jaliyat-v\d+$/.test(k)&&k!==C)){
   const c=await caches.open(k), m=await c.match(PARTS); if(!m)continue;
   const core=await m.json();
   for(const [name,{v,parts}] of [['app.js',core],...(core.more?[['app-more.js',core.more]]:[])]){
     const r=await c.match(new URL(name+'?v='+v,ROOT).href); if(!r)continue;
     const buf=await r.arrayBuffer(); let at=0;
     for(const [h,n] of parts){have.set(h,buf.slice(at,at+n));at+=n;}
   }
 }
 return have;
}
async function fromParts(parts,v,have){
 const miss=parts.filter(p=>!have.has(p[0]));
 const size=a=>a.reduce((t,p)=>t+p[1],0);
 if(!have.size||size(miss)>size(parts)*.6)return null;
 await Promise.all(miss.map(async([h])=>{
   const r=await forNetwork(new URL('app-parts/'+h+'.js',ROOT).href);
   if(!r.ok)throw Error('part unavailable'); have.set(h,await r.arrayBuffer());
 }));
 const out=new Uint8Array(size(parts)); let at=0;
 for(const [h,n] of parts){const b=have.get(h); if(b.byteLength!==n)return null; out.set(new Uint8Array(b),at); at+=n;}
 return await matches(out,v)?out:null;
}
async function wholeBundle(url,v){
 // The page itself has usually just downloaded this versioned URL: take it from the HTTP cache first.
 for(const cache of ['default','reload']){
   const r=await forNetwork(url,cache);
   if(cacheable(r)){const buf=await r.arrayBuffer(); if(await matches(buf,v))return buf;}
 }
 throw Error('startup dependency unavailable');
}
async function installShell(){
 /* خوادم النشر قد تختلف لحظة: عامل أقدم من المثبّت لا يعود بالصفحة إلى الوراء، وعامل جديد لا يحفظ صفحة قديمة. الفشل هنا يُعاد وحده بعد دقيقتين */
 const mine=Number(C.slice(9));if((await caches.keys()).some(k=>/^jaliyat-v\d+$/.test(k)&&Number(k.slice(9))>mine))throw Error('older release');
 const cache=await caches.open(C);
 // Cache the matching shell, app bundle and verified local SDK together.
 // An incomplete install does not replace a working release.
 const page=await forNetwork(ROOT.href);
 if(!cacheable(page))throw Error('shell unavailable');
 const shell=await page.clone().text();
 const match=shell.match(/<script[^>]*src=["'](app\.js\?v=([0-9a-f]+))["']/i);
 if(!match)throw Error('versioned app bundle absent');
 const rest=shell.match(/data-more=["'](app-more\.js\?v=([0-9a-f]+))["']/i);
 if(!rest)throw Error('versioned app rest absent');
 if(APP&&APP!==match[2]+'.'+rest[2])throw Error('shell of another release');
 const list=await forNetwork(PARTS).then(r=>r.ok?r.json():null).catch(()=>null), have=await storedParts().catch(()=>new Map());
 const load=async([,file,v],m)=>{
   const parts=listed(m,v), url=new URL(file,ROOT).href;
   return [url,(parts&&await fromParts(parts,v,have).catch(()=>null))||await wholeBundle(url,v)];
 };
 const [files,sdk]=await Promise.all([Promise.all([load(match,list),load(rest,list?.more)]),caches.match(CORE_SDK).then(h=>h||forNetwork(CORE_SDK))]);
 if(!cacheable(sdk))throw Error('startup dependency unavailable');
 await Promise.all([...files.map(([url,code])=>cache.put(url,asBundle(code))),cache.put(CORE_SDK,sdk)]);
 if(listed(list,match[2])&&listed(list.more,rest[2]))await cache.put(PARTS,new Response(JSON.stringify(list),{headers:{'Content-Type':'application/json'}}));
 await cache.put(ROOT.href,page);
}
/* v681: النسخة المكتملة تتفعّل وحدها. كانت تنتظر زرًا داخل النظام، فمن علق عنده الفتح لا يصله إصلاحه أبدًا (جوال يوسف 23/12/2026).
   الصفحات المفتوحة لا تُعاد: تبقى نسختها السابقة في الجهاز، ويظهر لها شريط التحديث كالمعتاد (add17) */
self.addEventListener('install',e=>e.waitUntil(installShell().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 // Keep one previous app cache for open pages using the older versioned bundle.
 const keys=(await caches.keys()).filter(k=>/^jaliyat-v\d+$/.test(k)&&k!==C)
   .sort((a,b)=>Number(b.slice(9))-Number(a.slice(9)));
 await Promise.all(keys.slice(1).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('message',e=>{
 if(e.data?.type==='ACTIVATE_APP_UPDATE' && e.source?.url){
   const k=new URL(e.source.url); if(isHome(k))e.waitUntil(self.skipWaiting());return;
 }
 const w=e.data?.warm;if(!Array.isArray(w))return;
 e.waitUntil(caches.open(C).then(c=>Promise.all(w.slice(0,80).map(u=>{
   const x=new URL(u,ROOT);if(x.origin!==ROOT.origin||isHome(x)||NOCACHE.test(x.pathname))return;
   return c.match(x.href).then(h=>h||fetch(x.href,{cache:'no-cache',credentials:'omit'})
     .then(r=>cacheable(r)&&c.put(x.href,r))).catch(()=>{});
 }))));
});
self.addEventListener('fetch',e=>{
 const q=e.request,u=new URL(q.url);if(q.method!=='GET'||q.headers.has('authorization')||q.headers.has('apikey')||NOCACHE.test(u.pathname))return;
 if(u.origin!==ROOT.origin&&!FIXED.test(q.url))return;
 async function currentHit(k){return (await caches.open(C)).match(k);}
 async function anyHit(k){return (await currentHit(k))||caches.match(k);}   // ثم النسخة السابقة المحفوظة
 /* الرد يُسلَّم للصفحة فورًا، والحفظ بعده: انتظار الحفظ قبل التسليم يعلّق سفاري بلا خطأ (اختبار WebKit، 23/12/2026) */
 function save(k,r){if(cacheable(r)){const copy=r.clone();try{e.waitUntil(caches.open(C).then(c=>c.put(k,copy)).catch(()=>{}));}catch(_){}}return r;}
 if(isHome(u)&&q.mode==='navigate'){
   // Exact staff entry only. Public directories must never read or overwrite this cache slot.
   e.respondWith(currentHit(ROOT.href).then(h=>h||fetch(q)));return;
 }
 if(q.mode==='navigate'){
   // Other portals and public pages keep their own URLs; never fall back to the staff page.
   /* v831: ما حُفظ في النسخة السابقة يبقى صالحًا بلا شبكة: كان كل تحديث يمسح البوابة من جوال الخطيب حتى يفتحها متصلًا. وشبكة لا ترد خلال 5 ثوانٍ كالمقطوعة */
   const page=fetch(q,{cache:'no-store'}).then(r=>save(q,r));e.waitUntil(page.catch(()=>{}));
   e.respondWith(anyHit(q).then(h=>!h?page:Promise.race([page.then(r=>r.status>=500?h:r,()=>h),new Promise(ok=>setTimeout(()=>ok(h),5000))])));return;
 }
 if(u.origin===ROOT.origin&&/\/app(-more)?\.js$/.test(u.pathname)&&u.searchParams.has('v')){
   if(u.searchParams.has('r')){e.respondWith(fetch(q));return;}   /* إعادة الطلب عند تعثّر الفتح: من الشبكة مباشرة، ولا تُخزَّن */
   // An existing tab may still refer to the previous versioned app bundle.
   e.respondWith(currentHit(q).then(h=>h||caches.match(q)).then(h=>h||fetch(q).then(r=>save(q,r))));return;
 }
 const fixed=FIXED.test(q.url)||u.href===CORE_SDK;
 const hit=currentHit(q);
 const download=()=>fetch(q).then(r=>save(q,r));
 if(fixed){e.respondWith(hit.then(h=>h||download()));return;}
 const net=download();
 e.waitUntil(net.catch(()=>{}));
 e.respondWith(hit.then(h=>h||net.catch(x=>caches.match(q).then(o=>{if(o)return o;throw x}))));
});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(_){d={title:'إنجاز',body:e.data&&e.data.text()}}e.waitUntil(self.registration.showNotification(d.title||'إنجاز',{body:d.body||'',icon:'icon-v2-192.png',badge:'icon-v2-192.png',dir:'rtl',lang:'ar',tag:d.tag||undefined,renotify:true,data:{link:d.link||''}}).then(()=>/^portal\.html#(permits$|n\/)/.test(d.link||'')?self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>L.forEach(c=>/portal\.html/.test(c.url)&&c.postMessage({type:'fresh'}))):0))});
self.addEventListener('notificationclick',e=>{e.notification.close();const link=(e.notification.data&&e.notification.data.link)||'';const pg=/^[a-z]+\.html/.test(link);const url=new URL('./'+(link&&(link[0]==='#'||pg)?link:''),self.registration.scope).href;e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{/* JL-PORTAL-NAV: رابط البوابة العميق (portal.html#permit/…) يُفتح في نافذة البوابة المفتوحة نفسها برسالة، وإلا في نافذة جديدة بالرابط كاملًا */for(const c of cs){if(pg?c.url.includes(link.split('#')[0]):c.url.startsWith(self.registration.scope)&&!/^(portal|verify|sermon)\.html/.test(c.url.slice(self.registration.scope.length))){c.focus();if(!pg||link.includes('#'))c.postMessage({type:'open',link});return}}return self.clients.openWindow(url)}))});
