// Run from repository root with @electric-sql/pglite available. Synthetic only.
const { PGlite } = require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const fs=require('node:fs'), A=require('node:assert/strict');
(async()=>{
 const db=new PGlite();
 await db.exec(`
 create role anon; create role authenticated; create role service_role; create role jl_portal;
 grant usage,create on schema public to jl_portal;
 create table public.portal_accounts(id uuid,role text,name text,dept text,comm text);
 insert into public.portal_accounts values
 ('00000000-0000-4000-8000-000000000001','منسق','اختبار ١','com_m','جالية اختبار'),
 ('00000000-0000-4000-8000-000000000002','نائب','اختبار ٢','com_m','جالية اختبار'),
 ('00000000-0000-4000-8000-000000000003','منسق','اختبار ٣','com_w','جالية اختبار'),
 ('00000000-0000-4000-8000-000000000004','شيخ','اختبار ٤','com_m','جالية اختبار');
 create function public.pa_acc(p_s text) returns public.portal_accounts language plpgsql security definer as $$
 declare a public.portal_accounts;begin select * into a from public.portal_accounts where right(id::text,1)=p_s;
 perform set_config('app.dept',coalesce(a.dept,''),true);return a;end$$;
 create table public.requests(id uuid default gen_random_uuid(),no bigint primary key,dept text not null,status text not null,data jsonb,files jsonb default '[{"path":"mock.pdf"}]',updated_at timestamptz default now());
 alter table public.requests enable row level security;
 create policy req_dept on public.requests to jl_portal using(dept=current_setting('app.dept',true)) with check(dept=current_setting('app.dept',true));
 grant select, update on public.requests to jl_portal;
 create table public.bookings(id text,dept text,status text,data jsonb,updated_at timestamptz,hall text default 'gm-hall',day date default current_date,t_from time default '16:00',t_to time default '18:00');
 create table public.halls(id text,name text,venue text);
 create function public.portal_me_request_cancel(p_s text,p_no bigint,p_reason text default null)
 returns jsonb language sql security definer as $$select '{}'::jsonb$$;
 alter function public.portal_me_request_cancel(text,bigint,text) owner to jl_portal;
 revoke create on schema public from jl_portal;
 create function public.req_portal_push_trg() returns trigger language plpgsql as $$begin perform 'حجز قاعة';return null;end$$;
 create table public.notices(dept text,kind text,link text);
 create function public.notify_team(k text,t text,b text,l text,u uuid) returns void language sql security definer as $$insert into public.notices values(current_setting('app.dept',true),k,l)$$;
 insert into bookings values ('test-hall','com_m','طلب بلا موافقة','{"src":"portal","req":"6"}',now()),('other-dept','com_w','طلب بلا موافقة','{"src":"portal","req":"6"}',now()),('confirmed','com_m','مؤكد','{"src":"portal","req":"6"}',now());
 insert into requests(no,dept,status,data)
 select i, case when i=3 then 'com_w' else 'com_m' end, case when i=4 then 'قيد المراجعة' else 'جديد' end,
 '{"src":"portal","comm":"جالية اختبار","notes":"قبل","by":{"id":"00000000-0000-4000-8000-000000000001"},"kind":"جديد","acts":[{"title":"قديم","summary":"نبذة","mosque":"مسجد اختبار","lect":"محاضر اختبار","subCid":"[protected test value]"}]}'::jsonb
 from generate_series(1,13) i;
 update requests set data=data#-'{by,id}' where no=2;
 update requests set data=data||'{"ack":{"by":"staff"}}' where no=5;
 update requests set data=data||'{"kind":"حجز قاعة","hall":{"id":"gm-hall","day":"2099-01-01"}}' where no=6;
 update requests set data=data||'{"kind":"استفسار","subj":"قبل"}' where no=7;
 update requests set data=data||'{"kind":"تعديل","acts":[{"title":"ثابت","ed":"edit"}]}' where no=8;
 update requests set data=data||'{"owner":{"id":"staff"}}' where no=9;
 update requests set data=data||'{"done":true}' where no=10;
 update requests set data=data||'{"reply":"test"}' where no=11;
 update requests set data=data||'{"src":"staff"}' where no=12;
 update requests set data=data||'{"comm":"جالية مختلفة"}' where no=13;`);
 await db.exec(fs.readFileSync('docs/migrations/2026-12-15_hall_req_sync.sql','utf8'));
 const sql=fs.readFileSync('docs/migrations/2026-12-20_portal_request_self_service.sql','utf8');
 await db.exec(sql); await db.exec(sql);
 const owner = await db.query("select proname, pg_get_userbyid(proowner) as owner from pg_proc where proname in ('portal_me_request_cancel','portal_me_request_draft','portal_me_request_update') order by proname");
 A.deepEqual(owner.rows.map(r=>r.owner),['jl_portal','postgres','postgres']);
 await db.exec('set role anon');
 const rpc=async(f,p)=>{const stmt='select public.portal_me_request_'+f+'('+p.map((_,i)=>'$'+(i+1)).join(',')+') as r';return (await db.query(stmt,p)).rows[0].r};
 const draft=(s,n)=>rpc('draft',[s,n]), edit=(s,n,rev,p)=>rpc('update',[s,n,rev,p]), cancel=(s,n,reason='')=>rpc('cancel',[s,n,reason]);
 const denial=[[2,1],[3,1],[4,1],[1,2],[1,3],[1,4],[1,5],[1,9],[1,10],[1,11],[1,12],[1,13]];
 for(const [s,n] of denial){A.equal((await draft(String(s),n)).ok,false);A.equal((await edit(String(s),n,'2026-12-20',{notes:'x'})).ok,false);A.equal((await cancel(String(s),n)).ok,false);}
 const m=await draft('1',1); A.equal(m.ok,true); A.deepEqual(m.acts,[{title:'قديم',summary:'نبذة'}]);
 const malicious=[{notes:'n',status:'معتمد'},{notes:'n',acts:[{title:'x',subCid:'protected'}]},{notes:'n',acts:[{title:'x',mosque:'new'}]},{notes:'n',acts:[]},{notes:'n',acts:[{title:''}]},{notes:'n',acts:[{title:'x'.repeat(201)}]},{notes:'x'.repeat(3001)},{notes:[]},{notes:'n',files:[]}];
 for(const p of malicious) A.equal((await edit('1',1,m.rev,p)).ok,false,JSON.stringify(p).slice(0,100));
 A.equal((await edit('1',1,m.rev,{notes:'بعد',acts:[{title:'جديد'}]})).ok,true);
 A.equal((await edit('1',1,m.rev,{notes:'stale'})).ok,false);
 A.equal((await cancel('1',1,'x'.repeat(501))).ok,false);
 const hall=await draft('1',6);A.deepEqual(hall.acts,[]);
 A.equal((await edit('1',6,hall.rev,{notes:'تحديث القاعة',acts:[{title:'x'}]})).ok,false);
 A.equal((await edit('1',6,hall.rev,{notes:'تحديث القاعة'})).ok,true);
 A.equal((await cancel('1',6,'اختبار السحب')).ok,true);
 A.equal((await cancel('1',6)).ok,false);
 const inquiry=await draft('1',7);A.equal(inquiry.notes_required,true);
 A.equal((await edit('1',7,inquiry.rev,{notes:'   \t'})).ok,false);
 A.equal((await edit('1',7,inquiry.rev,{notes:'استفسار جديد'})).ok,true);
 const chg=await draft('1',8);A.deepEqual(chg.acts,[]);
 A.equal((await edit('1',8,chg.rev,{notes:'تحديث',acts:[{title:'x'}]})).ok,false);
 await db.exec('reset role');
 const r=(await db.query('select data,status,files from requests where no=1')).rows[0];A.equal(r.status,'جديد');A.deepEqual(r.files,[{path:'mock.pdf'}]);A.equal(r.data.acts[0].subCid,'[protected test value]');A.equal(r.data.acts[0].mosque,'مسجد اختبار');A.equal(r.data.acts[0].title,'جديد');A.equal(r.data.notes,'بعد');
 const h=(await db.query('select data,status from requests where no=6')).rows[0];A.equal(h.status,'ملغى');A.equal(h.data.hall.id,'gm-hall');A.equal(h.data.cancel.reason,'اختبار السحب');
 A.deepEqual((await db.query('select id,status from bookings order by id')).rows,[{id:'confirmed',status:'مؤكد'},{id:'other-dept',status:'طلب بلا موافقة'},{id:'test-hall',status:'ملغى'}]);
 A.deepEqual((await db.query('select * from notices')).rows,[{dept:'com_m',kind:'coord_report',link:'#inbox'}]);A.equal((await db.query("select data->>'subj' as s from requests where no=7")).rows[0].s,'استفسار جديد');
 await db.close();console.log('PASS coordinator edit/withdraw integration: owner/dept/community, staff-state, payload/size, revision, hall sync, inquiry, ACLs');
})().catch(e=>{console.error(e);process.exit(1)});
