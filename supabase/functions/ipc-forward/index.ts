// مفتاح x-key محفوظ في Supabase Vault (sahl_client_key) ويُقرأ عبر public.edge_client_key (service_role فقط)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const ORIGIN='https://eservices-cp.awqaf.gov.kw';
const cors={'access-control-allow-origin':ORIGIN,'access-control-allow-headers':'content-type,x-key','access-control-allow-methods':'POST,OPTIONS'};
const BASE='https://ipcsystem.org';
const enc=new TextEncoder();
const j=(o:any,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...cors,'content-type':'application/json'}});
async function hmac(secret:string,msg:string){const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return [...new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(msg)))].map(b=>b.toString(16).padStart(2,'0')).join('')}
const str=(v:any,n=255)=>typeof v==='string'&&v.trim()?v.trim().slice(0,n):undefined;
const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
let KEY:string|null=null;
async function key(){if(KEY)return KEY;const {data,error}=await sb.rpc('edge_client_key');if(error||!data)throw new Error('key');KEY=String(data);return KEY;}
Deno.serve(async(req)=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  let ck='';try{ck=await key()}catch(_){return j({error:'conf'},500)}
  if(req.headers.get('x-key')!==ck)return j({error:'no'},401);
  const o=req.headers.get('origin');if(o&&o!==ORIGIN)return j({error:'origin'},403);
  const {data:conf,error:ce}=await sb.rpc('ipc_conf');if(ce||!conf)return j({error:'conf'},500);
  const slug=conf.slug,secret=conf.secret,from=Number(conf.from_id||0);
  const b=await req.json().catch(()=>({}));
  if(b.probe){const out:any[]=[];for(const id of b.probe){const path=`/api/webhooks/seekers/${slug}/status/sahl-${id}`;const t=Math.floor(Date.now()/1000);const r=await fetch(BASE+path,{headers:{'X-NSM-Signature':`t=${t},v1=${await hmac(secret,`${t}.GET.${path}`)}`}});out.push({id,http:r.status,body:(await r.text()).slice(0,200)})}return j({probe:out});}
  const {data:done}=await sb.from('ipc_deliveries').select('id,http').eq('slug',slug);
  const sent=new Set((done||[]).filter((x:any)=>x.http===202||x.http===409).map((x:any)=>x.id));
  const results:any[]=[];
  for(const s of (b.seekers||[])){
    const id=Number(s.id);if(!Number.isInteger(id)||id<from||sent.has(id))continue;
    const msg=[`طلب رقم ${id} من خدمة «علمني الإسلام» (تطبيق سهل)`];
    if(str(s.language2))msg.push(`اللغة الثانية: ${str(s.language2)}`);
    const data:any={external_id:String(id),name:str(s.name),tel:str(s.tel,40),whatsapp:str(s.whatsapp,40),gender:str(s.gender,10),language:str(s.language,60),country:str(s.country,60),religion:str(s.religion,120),guarantor_name:str(s.sponsor_name),guarantor_phone:str(s.sponsor_tel,40),guarantor_civil_id:str(s.sponsor_civil_id,20),message:msg.join('\n')};
    Object.keys(data).forEach(k=>data[k]===undefined&&delete data[k]);
    if(!data.name||!data.tel){results.push({id,http:0,error:'missing_name_or_tel'});continue}
    const body=JSON.stringify(data);const t=Math.floor(Date.now()/1000);
    let http=0,res:any=null;
    try{const r=await fetch(`${BASE}/api/webhooks/seekers/${slug}`,{method:'POST',headers:{'Content-Type':'application/json','X-NSM-Event-Id':`sahl-${id}`,'X-NSM-Signature':`t=${t},v1=${await hmac(secret,`${t}.${body}`)}`},body});http=r.status;res=await r.json().catch(()=>null)}catch(e){http=0}
    await sb.from('ipc_deliveries').upsert({slug,id,http,delivery_id:res?.delivery_id??null,sent_at:new Date().toISOString()});
    results.push({id,http,error:res?.error,delivery_id:res?.delivery_id});
    if(http===429)break;
  }
  let synced=0;
  const {data:pend}=await sb.from('ipc_deliveries').select('id').eq('slug',slug).in('http',[202,409]).order('checked_at',{ascending:true,nullsFirst:true}).limit(15);
  for(const p of (pend||[])){
    const path=`/api/webhooks/seekers/${slug}/status/sahl-${p.id}`;const t=Math.floor(Date.now()/1000);
    try{const r=await fetch(BASE+path,{headers:{'X-NSM-Signature':`t=${t},v1=${await hmac(secret,`${t}.GET.${path}`)}`}});
      if(r.status===429)break;
      if(r.ok){const x=await r.json();await sb.from('ipc_deliveries').update({ipc_status:x.status,assigned:!!x.assigned,checked_at:new Date().toISOString()}).eq('slug',slug).eq('id',p.id);synced++}
    }catch(e){}
  }
  return j({ok:true,slug,results,synced});
});
