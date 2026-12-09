// مفتاح x-key محفوظ في Supabase Vault (sahl_client_key) ويُقرأ عبر public.edge_client_key (service_role فقط)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cors={'access-control-allow-origin':'*','access-control-allow-headers':'content-type,x-key','access-control-allow-methods':'POST,OPTIONS'};
const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
let KEY:string|null=null;
async function key(){if(KEY)return KEY;const {data,error}=await sb.rpc('edge_client_key');if(error||!data)throw new Error('key');KEY=String(data);return KEY;}
Deno.serve(async (req)=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  let k='';try{k=await key()}catch(_){return new Response('conf',{status:500,headers:cors})}
  if(req.headers.get('x-key')!==k)return new Response('no',{status:401,headers:cors});
  const b=await req.json();
  const docs=(b.docs||[]).filter((x:any)=>Number.isInteger(x.id)).map((x:any)=>({id:x.id,status:x.status,day:x.day||null,religion:x.religion||null,gender:x.gender||null,nationality:x.nationality||null,lang:x.lang||null,updated_at:new Date().toISOString()}));
  let n=0;for(let i=0;i<docs.length;i+=200){const {error}=await sb.from('counter_docs').upsert(docs.slice(i,i+200));if(error)return new Response(error.message,{status:500,headers:cors});n+=docs.slice(i,i+200).length}
  if(Array.isArray(b.exclude)&&b.exclude.length)await sb.from('counter_docs').delete().in('id',b.exclude);
  return new Response(JSON.stringify({ok:true,n}),{headers:{...cors,'content-type':'application/json'}});
});
