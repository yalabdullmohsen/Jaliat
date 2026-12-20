// Synthetic pg_net stub (no network sends).
const {PGlite}=require(process.env.PGLITE||"@electric-sql/pglite");
const {readFileSync}=require("node:fs"), assert=require("node:assert/strict");
const read=n=>readFileSync(require.resolve("../../docs/migrations/2026-12-20_circular_device_push"+n+".sql"),"utf8");
(async()=>{
 const db=new PGlite(), q=async(s,a)=>(await db.query(s,a)).rows;
 await db.exec(`
 create role anon; create role authenticated;
 create schema private; create schema net;
 create table calls(dest text,payload jsonb);
 create function net.http_post(url text,body jsonb,headers jsonb) returns bigint
 language sql as $$insert into public.calls values($1,$2) returning 1::bigint$$;
 create table public.app_secrets(k text,v text);
 insert into public.app_secrets values ('hook','fixture-not-a-secret');
 create table public.portal_accounts(id uuid primary key,comm text,dept text,active boolean,role text);
 create table public.portal_push(account_id uuid,dept text);
 create table public.profiles(id uuid,dept text,active boolean);
 create table public.decisions(id uuid primary key, dept text,kind text,aud text,title text,cancelled boolean,issued_by uuid,no int,rec_id uuid);
 create table public.recommendations(id uuid,decision_id uuid);
 create function public.jl_row_dept(jsonb) returns void language sql as $$select $$;
 create function public.jl_rcpt(text) returns boolean language sql as $$select false$$;
 create function public.notify(uuid,text,text,text,text) returns void language sql as $$select $$;
 create function public.who(uuid) returns text language sql as $$select 'fixture'::text$$;
 create function public.portal_notify(text,text,text) returns void language sql as $$
  insert into calls values('legacy',jsonb_build_object('community',$1)) $$;
 `);
 await db.exec(read(".down"));
 await db.exec("create trigger decision_notify after insert on decisions for each row execute function public.ev_decision()");
 await db.exec(read(""));
 const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
 const acc=async(n,d,active,role,subdept)=>{await q("insert into portal_accounts values($1,'community',$2,$3,$4)",[id(n),d,active,role]);await q("insert into portal_push values($1,$2)",[id(n),subdept]);};
 await acc(1,"com_m",true,"منسق","com_m");
 await acc(2,"com_m",true,"نائب","com_m");
 await acc(3,"com_m",true,"شيخ","com_m");
 await acc(4,"com_w",false,"منسق","com_w");
 await acc(5,"daw_w",true,"منسق","com_w");
 const post=(n,d,kind="تعميم",aud="portal",cancelled=false)=>q("insert into decisions(id,dept,kind,aud,title,cancelled,no) values($1,$2,$3,$4,'private circular subject', $5,$6)",[id(n),d,kind,aud,cancelled,n]);
 await post(10,"com_m"); await post(11,"com_w"); await post(12,"com_m","تعميم","staff");
 await post(13,"com_m","تعميم","portal",true); await post(14,"com_m","قرار","all"); await post(15,"com_m","توجيه","all");
 const result=await q("select payload from calls order by payload->>'circular_id'");
 assert.deepEqual(result,[{payload:{mode:"circular",circular_id:id(10)}},{payload:{mode:"circular",circular_id:id(15)}}]);
 assert.equal((await q("select has_function_privilege('authenticated','private.portal_notify_circular(uuid,text)','EXECUTE') ok"))[0].ok,false);
 await db.exec(read(".down"));
 await post(16,"com_m");
 assert.equal((await q("select count(*)::int n from calls where dest='legacy'"))[0].n,1);
 console.log("PASS circular device queue: one per publish, trusted IDs only, coordinator departments, private function, rollback");
 await db.close();
})().catch(e=>{console.error(e);process.exit(1)});
