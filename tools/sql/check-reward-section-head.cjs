// Synthetic-only fixture. PGLITE=/path/to/@electric-sql/pglite node tools/sql/check-reward-section-head.cjs
const {PGlite}=require(process.env.PGLITE||"@electric-sql/pglite");
const {readFileSync}=require("node:fs"), assert=require("node:assert/strict");
const read=n=>readFileSync(require.resolve("../../docs/migrations/2026-12-20_reward_section_head_only"+n+".sql"),"utf8");
(async()=>{
 const db=new PGlite(), q=async(s,a)=>(await db.query(s,a)).rows;
 await db.exec(`
 create role anon; create role authenticated;
 create schema private; create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create table public.profiles(id uuid primary key,active boolean,dept text,role text);
 create table public.dept_heads(dept text,user_id uuid,ended_at timestamptz);
 create function public.cur_dept_strict() returns text language sql stable as $$select current_setting('test.dept',true)$$;
 create function public.dept_ok(text) returns boolean language sql stable as $$select $1 in ('com_m','com_w')$$;
 create function public.my_role() returns text language sql stable security definer as $$select role from public.profiles where id=auth.uid() and active$$;
 create function public.reward_can_amount() returns boolean language sql stable as $$select public.my_role()='admin'$$;
 create function public.has_perm(text) returns boolean language sql stable as $$select true$$;
 create function public.reward_clock() returns timestamptz language sql stable as $$select '2030-02-02T00:00:00Z'::timestamptz$$;
 create function public.reward_first_live_month() returns text language sql stable as $$select '2030-01'::text$$;
 create function public.reward_month_open_reason(text,timestamptz) returns text language sql stable as $$select case when $1>='2030-02' then 'open' end$$;
 create table public.reward_approvals(id serial primary key,month text,dept text,version int,approved_by uuid,approved_at timestamptz,rows_n int,total numeric,locked boolean,recon jsonb,note text);
 create function public.reward_month_locked(text,text) returns boolean language sql stable as $$select exists(select 1 from reward_approvals where month=$1 and dept=$2 and locked)$$;
 create table private.enjaz_fin_ctx(txid bigint primary key,token text,month text,dept text,at timestamptz);
 create function public.reward_approve_ctx_ok(text,text) returns boolean language sql stable as $$select exists(select 1 from private.enjaz_fin_ctx where txid=txid_current() and month=$1 and dept=$2 and token=current_setting('app.reward_approve_token',true))$$;
 create table public.reward_month_status(month text,dept text);
 create table public.reward_history(month text,cid text,name text,bank text,iban text,count int,amount numeric,source text,created_by uuid,dept text);
 create function public.reward_sheet_compute(text,text) returns jsonb language sql as $$
 select jsonb_build_object('rows',jsonb_build_array(jsonb_build_object('cid',repeat('0',11)||'7','count',1,'amount',20,'name','fixture')), 'issues','[]'::jsonb,'total',20,'sermons',1,'rate',20)
 $$;
 create table public.sensitive_audit(actor uuid,tbl text,row_key text,op text,old_v jsonb,new_v jsonb);
 create table public.sermons(id bigint primary key,fri date,kh_id text,amount numeric,dept text);
 create table public.sermon_corrections(id bigint primary key,sermon_id bigint,dept text,status text,reason text,requested_by uuid,decided_by uuid,decided_at timestamptz,decision_note text);
 create table public.sermons_cancelled(id bigint primary key,row_data jsonb,fri date,kh_id text,amount numeric,dept text,reason text,correction_id bigint,requested_by uuid,approved_by uuid);
 `);
 const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
 const user=(n,d= "com_m")=>q("select set_config('test.uid',$1,false),set_config('test.dept',$2,false)",[id(n),d]);
 await q("insert into profiles values($1,true,'com_m','editor'),($2,true,'com_m','admin'),($3,true,'com_m','editor'),($4,true,'com_w','admin'),($5,false,'com_m','admin')",[1,2,3,4,5].map(id));
 await q("insert into dept_heads values('com_m',$1,null),('com_m',$2,'2029-12-01'),('com_m',$3,null)",[id(1),id(3),id(5)]);
 await q("insert into reward_approvals(month,dept,version,approved_by,locked,rows_n,total,note) values('2029-12','com_m',1,$1,true,1,20,'historical')",[id(2)]);
 await q("insert into sermons values(11,'2030-01-04','fixture-1',20,'com_m'),(21,'2030-01-04','fixture-2',20,'com_w');");
 await q("insert into sermon_corrections(id,sermon_id,dept,status,reason) values(1,11,'com_m','pending','fixture'),(2,21,'com_w','pending','fixture'),(3,21,'com_m','pending','bad association');");
 await db.exec("create table if not exists public.sla_rules(dept text,key text,owner_role text,label text);");
 await db.exec(read("").replace(/do \$\$ begin[\s\S]+?end \$\$;/,""));
 await db.exec("create trigger reward_guard before insert or update or delete on reward_approvals for each row execute function reward_approvals_guard()");
 const cap=async()=>(await q("select public.reward_approve_capacity() cap"))[0].cap;
 for (const [n,d] of [[2,"com_m"],[3,"com_m"],[4,"com_m"],[5,"com_m"],[1,"com_w"]]){
   await user(n,d); assert.equal(await cap(),null);
   await assert.rejects(q("select reward_approve('2030-01','[]')"),e=>e.code==="42501");
   await assert.rejects(q("select sermon_correction_decide(array[1]::bigint[],true)"),e=>e.code==="42501");
 }
 await user(1);
 assert.equal(await cap(),"section_head");
 await assert.rejects(q("select reward_approve('2029-12','[]')"),e=>e.code==="42501");
 await assert.rejects(q("select reward_approve('2030-02',jsonb_build_array(jsonb_build_object('cid',repeat('0',11)||'7','count',1,'amount',20)))"),e=>e.code==="42501");
 await assert.rejects(q("insert into reward_approvals(month,dept,approved_by) values('2030-01','com_m',auth.uid())"),e=>e.code==="42501");
 const [[r]]=[await q("select reward_approve('2030-01',jsonb_build_array(jsonb_build_object('cid',repeat('0',11)||'7','count',1,'amount',20))) n")];
 assert.equal(r.n.capacity,"section_head");
 assert.equal((await q("select note from reward_approvals where month='2029-12'"))[0].note,"historical");
 assert.equal((await q("select sermon_correction_decide(array[2]::bigint[],true) n"))[0].n,0);
 await assert.rejects(q("select sermon_correction_decide(array[3]::bigint[],true)"),e=>e.code==="22023");
 assert.equal((await q("select sermon_correction_decide(array[1]::bigint[],true) n"))[0].n,1);
 assert.deepEqual((await q("select id from sermons_cancelled")).map(r=>String(r.id)),["11"]);
 assert.equal((await q("select status from sermon_corrections where id=2"))[0].status,"pending");
 await q("update dept_heads set ended_at=now() where user_id=$1",[id(1)]);
 assert.equal(await cap(),null);
 await db.exec(read(".down"));
 console.log("PASS head-only approval: director/delegate/ended/cross-section denied, active head, frozen snapshots, correction scope and rollback");
 await db.close();
})().catch(e=>{console.error(e);process.exit(1)});
