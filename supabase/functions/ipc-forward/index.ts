// المصادقة (ENJ-SEC-02): x-token مفتاح شخصي للمدير يُصدر من إنجاز ويُحفظ مُجزّأً في edge_client_tokens. لا مفتاح مشترك.
// الإرسال يدوي فقط (أمر يوسف 28/12/2026): لا يخرج طلب إلى الشريك إلا بـ manual:true، أي باختيار الموظف من لوحة سهل. النسخ القديمة من السكربت ترسل بلا هذه العلامة فتُتجاهل.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
const ORIGIN='https://eservices-cp.awqaf.gov.kw';
const cors={'access-control-allow-origin':ORIGIN,'access-control-allow-headers':'content-type,x-token','access-control-allow-methods':'POST,OPTIONS'};
const BASE='https://ipcsystem.org';
const enc=new TextEncoder(),stop=()=>AbortSignal.timeout(15000); // شريك لا يجيب لا يعلّق الدفعة
const j=(o:any,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...cors,'content-type':'application/json'}});
async function hmac(secret:string,msg:string){const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return [...new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(msg)))].map(b=>b.toString(16).padStart(2,'0')).join('')}
const str=(v:any,n=255)=>typeof v==='string'&&v.trim()?v.trim().slice(0,n):undefined;
const sb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
// تعثّر القاعدة ليس رفضًا للمفتاح: يُعاد مرتين ثم 503، و401 للمفتاح غير المعتمد وحده (واقعة 28/12/2026)
async function tokenOk(t:string,fn:string){for(let i=0;;i++){const {data,error}=await sb.rpc('edge_token_check',{p_token:t,p_fn:fn});if(!error)return data===true;if(i===2)throw new Error('busy');await new Promise(r=>setTimeout(r,1500*(i+1)));}}
Deno.serve(async(req)=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  const tok=req.headers.get('x-token');
  try{if(!tok||!(await tokenOk(tok,'ipc-forward')))return j({error:'no'},401)}catch(_){return j({error:'busy'},503)}
  const o=req.headers.get('origin');if(o&&o!==ORIGIN)return j({error:'origin'},403);
  const {data:conf,error:ce}=await sb.rpc('ipc_conf');if(ce||!conf)return j({error:'conf'},500);
  const slug=conf.slug,secret=conf.secret,from=Number(conf.from_id||0);
  const b=await req.json().catch(()=>({}));
  if(b.probe){const out:any[]=[];for(const id of (Array.isArray(b.probe)?b.probe:[]).map(Number).filter((x:number)=>Number.isInteger(x)&&x>0).slice(0,20)){const path=`/api/webhooks/seekers/${slug}/status/sahl-${id}`;const t=Math.floor(Date.now()/1000);const r=await fetch(BASE+path,{signal:stop(),headers:{'X-NSM-Signature':`t=${t},v1=${await hmac(secret,`${t}.GET.${path}`)}`}});out.push({id,http:r.status,body:(await r.text()).slice(0,200)})}return j({probe:out});}
  // ما أُرسل سابقًا من هذه الدفعة وحدها. تعذّر قراءته يوقف الإرسال: لا يُعاد طلب سبق تسليمه
  const picked:any[]=b.manual===true&&Array.isArray(b.seekers)?b.seekers.slice(0,20):[];
  const ask=[...new Set(picked.map((s:any)=>Number(s.id)).filter((x:number)=>Number.isInteger(x)&&x>0))] as number[],done:any[]=[];
  for(let i=0;i<ask.length;i+=200){const {data,error}=await sb.from('ipc_deliveries').select('id,http').eq('slug',slug).in('id',ask.slice(i,i+200));if(error)return j({error:'log'},500);done.push(...(data||[]))}
  const sent=new Set(done.filter((x:any)=>x.http===202||x.http===409).map((x:any)=>x.id));
  const results:any[]=[];
  for(const s of picked){
    const id=Number(s.id);if(!Number.isInteger(id)||id<=0)continue;
    if(sent.has(id)){results.push({id,http:409,error:'already_sent'});continue}
    sent.add(id);
    const msg=[`طلب رقم ${id} من خدمة «علمني الإسلام» (تطبيق سهل)`];
    if(str(s.language2))msg.push(`اللغة الثانية: ${str(s.language2)}`);
    const data:any={external_id:String(id),name:str(s.name),tel:str(s.tel,40),whatsapp:str(s.whatsapp,40),gender:str(s.gender,10),language:str(s.language,60),country:str(s.country,60),religion:str(s.religion,120),guarantor_name:str(s.sponsor_name),guarantor_phone:str(s.sponsor_tel,40),guarantor_civil_id:str(s.sponsor_civil_id,20),message:msg.join('\n')};
    Object.keys(data).forEach(k=>data[k]===undefined&&delete data[k]);
    if(!data.name||!data.tel){results.push({id,http:0,error:'missing_name_or_tel'});continue}
    const body=JSON.stringify(data);const t=Math.floor(Date.now()/1000);
    let http=0,res:any=null;
    try{const r=await fetch(`${BASE}/api/webhooks/seekers/${slug}`,{method:'POST',signal:stop(),headers:{'Content-Type':'application/json','X-NSM-Event-Id':`sahl-${id}`,'X-NSM-Signature':`t=${t},v1=${await hmac(secret,`${t}.${body}`)}`},body});http=r.status;res=await r.json().catch(()=>null)}catch(e){http=0}
    const row={slug,id,http,delivery_id:res?.delivery_id??null,sent_at:new Date().toISOString()};
    const keep={ignoreDuplicates:!(http===202||http===409)}; // نتيجة فاشلة لا تمحو تسليمًا سجّلته نافذة أخرى
    let {error:le}=await sb.from('ipc_deliveries').upsert(row,keep);if(le)({error:le}=await sb.from('ipc_deliveries').upsert(row,keep));
    results.push({id,http,error:res?.error||(le?'log':undefined),delivery_id:res?.delivery_id});
    if(http===429||le)break; // تسليم لم يُسجَّل: لا يُرسل ما بعده
  }
  // سحب الحالات دفعة واحدة (حد الشريك 50). تُطلب بـ external_id (الرقم وحده): نقطة الدفعة لا تعرف sahl-<رقم> خلاف نقطة الطلب الواحد
  // بطلب الموظف وحده، بزر «تحديث الآن» (أمر يوسف 28/12/2026). غيره يُعاد له المحفوظ بلا اتصال بالشريك ولا كتابة
  let synced=0,sync='ok';
  const {data:pend,error:pe}=b.refresh!==true?{data:[],error:null}:await sb.from('ipc_deliveries').select('id').eq('slug',slug).in('http',[202,409]).order('checked_at',{ascending:true,nullsFirst:true}).limit(100);
  if(pe)sync='log';
  const path=`/api/webhooks/seekers/${slug}/status`,ids=(pend||[]).map((p:any)=>p.id);
  for(let i=0;i<ids.length;i+=50){
    const t=Math.floor(Date.now()/1000);
    try{const r=await fetch(`${BASE}${path}?event_ids=${ids.slice(i,i+50).join(',')}`,{signal:stop(),headers:{'X-NSM-Signature':`t=${t},v1=${await hmac(secret,`${t}.GET.${path}`)}`}});
      if(!r.ok){sync=String(r.status);break}
      const now=new Date().toISOString(),x=await r.json();
      // كتابة واحدة لكل حالة لا لكل طلب: كانت 41 كتابة متزامنة كل نصف ساعة، بثانية لكل منها (28/12/2026)
      const by=new Map<string,{set:any,ids:number[]}>();
      for(const v of x.results||[]){if(!/^\d+$/.test(String(v.event_id)))continue;const k=`${v.status}|${!!v.assigned}`,g=by.get(k)||{set:{ipc_status:v.status,assigned:!!v.assigned,checked_at:now},ids:[]};g.ids.push(Number(v.event_id));by.set(k,g)}
      for(const g of by.values()){const {error}=await sb.from('ipc_deliveries').update(g.set).eq('slug',slug).in('id',g.ids);if(error)sync='log';else synced+=g.ids.length}
    }catch(_){sync='network';break}
  }
  const {data:rows,error:re}=await sb.from('ipc_deliveries').select('id,http,ipc_status,sent_at').eq('slug',slug).order('id',{ascending:false}).limit(1000);
  if(re)return j({ok:false,error:'log',results},500);
  return j({ok:true,slug,from,results,synced,sync,deliveries:rows||[]});
});
