// المصادقة (ENJ-SEC-02): x-token مفتاح شخصي للمدير يُصدر من إنجاز ويُحفظ مُجزّأً في edge_client_tokens؛ x-key المشترك القديم (Vault: sahl_client_key) مرحلي ويُلغى بحذفه من Vault
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { safeEq } from '../_shared/safe_eq.ts';
const cors={'access-control-allow-origin':'*','access-control-allow-headers':'content-type,x-key,x-token','access-control-allow-methods':'POST,OPTIONS'};
const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
let KEY:string|null=null;
async function key(){const {data,error}=await sb.rpc('edge_client_key');if(error||!data)throw new Error('key');KEY=String(data);return KEY;}
// تعثّر القاعدة ليس رفضًا للمفتاح: يُعاد مرتين ثم 503، و401 للمفتاح غير المعتمد وحده (واقعة 28/12/2026)
async function tokenOk(t:string,fn:string){for(let i=0;;i++){const {data,error}=await sb.rpc('edge_token_check',{p_token:t,p_fn:fn});if(!error)return data===true;if(i===2)throw new Error('busy');await new Promise(r=>setTimeout(r,1500*(i+1)));}}
async function authed(req:Request,fn:string){const t=req.headers.get('x-token');
  if(t)return tokenOk(t,fn);
  const x=req.headers.get('x-key');if(!x)return false;let k='';try{k=await key()}catch(_){return false}
  const ok=await safeEq(x,k);await sb.rpc('edge_log_legacy',{p_fn:fn,p_ok:ok});return ok;}
Deno.serve(async (req)=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  try{if(!(await authed(req,'counter-ingest')))return new Response('no',{status:401,headers:cors})}catch(_){return new Response('busy',{status:503,headers:cors})}
  const b=await req.json().catch(()=>null);if(!b||!Array.isArray(b.docs||[])||(b.docs||[]).length>5000)return new Response('bad',{status:400,headers:cors});
  const docs=(b.docs||[]).filter((x:any)=>Number.isInteger(x?.id)).map((x:any)=>({id:x.id,status:x.status,day:x.day||null,religion:x.religion||null,gender:x.gender||null,nationality:x.nationality||null,lang:x.lang||null,updated_at:new Date().toISOString()}));
  let n=0;for(let i=0;i<docs.length;i+=200){const {error}=await sb.from('counter_docs').upsert(docs.slice(i,i+200));if(error)return new Response(error.message,{status:500,headers:cors});n+=docs.slice(i,i+200).length}
  const ex=(Array.isArray(b.exclude)?b.exclude:[]).map(Number).filter((x:number)=>Number.isInteger(x)&&x>0);
  if(ex.length){const {error}=await sb.from('counter_docs').delete().in('id',ex);if(error)return new Response(error.message,{status:500,headers:cors})}
  return new Response(JSON.stringify({ok:true,n}),{headers:{...cors,'content-type':'application/json'}});
});
