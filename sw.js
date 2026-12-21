const C='jaliyat-v607';
const ROOT=new URL('./',self.registration.scope);
const CORE_SDK=new URL('vendor/supabase-js@2.45.4/supabase.js',ROOT).href;
const NOCACHE=/\/(rest|auth|storage|functions|realtime|graphql)\/v1\/|\/api\/|\.gz$|\/sw\.js$/;
const FIXED=/^https:\/\/(cdn\.jsdelivr\.net\/npm\/[^/]+@\d|cdnjs\.cloudflare\.com\/ajax\/libs\/[^/]+\/\d|fonts\.gstatic\.com\/)/;
const isHome=(u)=>u.origin===ROOT.origin&&(u.pathname===ROOT.pathname||u.pathname===new URL('index.html',ROOT).pathname);
const cacheable=r=>!!r&&(r.ok||r.type==='opaque')&&!/no-store/i.test(r.headers.get('cache-control')||'');
function forNetwork(url,ms=9000){
 const c=new AbortController(), t=setTimeout(()=>c.abort(),ms);
 return fetch(url,{cache:'reload',credentials:'omit',signal:c.signal}).finally(()=>clearTimeout(t));
}
async function installShell(){
 const cache=await caches.open(C);
 // Cache the matching shell, app bundle and verified local SDK together.
 // An incomplete install does not replace a working release.
 const page=await forNetwork(ROOT.href);
 if(!cacheable(page))throw Error('shell unavailable');
 const shell=await page.clone().text();
 const match=shell.match(/<script[^>]*src=["'](app\.js\?v=[0-9a-f]+)["']/i);
 if(!match)throw Error('versioned app bundle absent');
 const bundle=new URL(match[1],ROOT).href;
 const [code,sdk]=await Promise.all([forNetwork(bundle),forNetwork(CORE_SDK)]);
 if(!cacheable(code)||!cacheable(sdk))throw Error('startup dependency unavailable');
 await Promise.all([cache.put(bundle,code),cache.put(CORE_SDK,sdk)]);
 await cache.put(ROOT.href,page);
}
self.addEventListener('install',e=>e.waitUntil(installShell()));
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
 if(u.origin!==ROOT.origin&&!FIXED.test(q.url)&&u.hostname!=='fonts.googleapis.com')return;
 async function currentHit(k){return (await caches.open(C)).match(k);}
 async function save(k,r){if(cacheable(r)){try{await (await caches.open(C)).put(k,r.clone());}catch(_){}}return r;}
 if(isHome(u)&&q.mode==='navigate'){
   // Exact staff entry only. Public directories must never read or overwrite this cache slot.
   e.respondWith(currentHit(ROOT.href).then(h=>h||fetch(q)));return;
 }
 if(q.mode==='navigate'){
   // Other portals and public pages keep their own URLs; never fall back to the staff page.
   e.respondWith(fetch(q,{cache:'no-store'}).then(r=>save(q,r)).catch(()=>currentHit(q)));return;
 }
 if(u.origin===ROOT.origin&&/\/app\.js$/.test(u.pathname)&&u.searchParams.has('v')){
   // An existing tab may still refer to the previous versioned app bundle.
   e.respondWith(currentHit(q).then(h=>h||caches.match(q)).then(h=>h||fetch(q).then(r=>save(q,r))));return;
 }
 const fixed=FIXED.test(q.url)||u.href===CORE_SDK;
 const hit=currentHit(q);
 const download=()=>fetch(q).then(r=>save(q,r));
 if(fixed){e.respondWith(hit.then(h=>h||download()));return;}
 const net=download();
 e.waitUntil(net.catch(()=>{}));
 e.respondWith(hit.then(h=>h||net));
});
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(_){d={title:'إنجاز',body:e.data&&e.data.text()}}e.waitUntil(self.registration.showNotification(d.title||'إنجاز',{body:d.body||'',icon:'icon-v2-192.png',badge:'icon-v2-192.png',dir:'rtl',lang:'ar',tag:d.tag||undefined,renotify:true,data:{link:d.link||''}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const link=(e.notification.data&&e.notification.data.link)||'';const pg=/^[a-z]+\.html/.test(link);const url=new URL('./'+(link&&(link[0]==='#'||pg)?link:''),self.registration.scope).href;e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{/* JL-PORTAL-NAV: رابط البوابة العميق (portal.html#permit/…) يُفتح في نافذة البوابة المفتوحة نفسها برسالة، وإلا في نافذة جديدة بالرابط كاملًا */for(const c of cs){if(pg?c.url.includes(link.split('#')[0]):c.url.startsWith(self.registration.scope)&&!/^(portal|verify|sermon)\.html/.test(c.url.slice(self.registration.scope.length))){c.focus();if(!pg||link.includes('#'))c.postMessage({type:'open',link});return}}return self.clients.openWindow(url)}))});
