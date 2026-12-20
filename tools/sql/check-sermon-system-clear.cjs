const {PGlite}=require(process.env.PGLITE||"@electric-sql/pglite");
const a=require("node:assert/strict"),fs=require("node:fs");
const read=n=>fs.readFileSync(require.resolve("../../docs/migrations/"+n+".sql"),"utf8");
(async()=>{
 const db=new PGlite(), q=async(s,p)=>(await db.query(s,p)).rows;
 const uid=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
 const user=(n,d="com_m")=>q("select set_config('test.uid',$1,false),set_config('test.dept',$2,false)",[n?uid(n):"",d]);
 await db.exec(`
 create role anon; create role authenticated; create schema auth; create schema private;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function public.cur_dept_strict() returns text language sql stable as $$select nullif(current_setting('test.dept',true),'')$$;
 create function private.injaz_official_approver_role(text) returns text language sql stable as $$select case when $1=public.cur_dept_strict() and auth.uid()::text='00000000-0000-4000-8000-000000000001' then 'system_admin' when auth.uid()::text='00000000-0000-4000-8000-000000000002' then 'section_head' end$$;
 create function private.injaz_can_officially_approve(text) returns boolean language sql stable as $$select private.injaz_official_approver_role($1) is not null$$;
 create function public.reward_month_locked(text,text) returns boolean language sql stable as $$select $1='2030-02'$$;
 create table public.sermons(id bigint primary key,dept text,updated_at timestamptz,fri date,kh_id text,amount numeric);
 create table public.sermon_corrections(id bigserial primary key,sermon_id bigint,dept text,status text default 'pending',reason text,snapshot jsonb,requested_by uuid,decided_by uuid,decided_at timestamptz,decision_note text);
 create table public.sermons_cancelled(id bigint primary key,row_data jsonb,fri date,kh_id text,amount numeric,dept text,reason text,correction_id bigint,requested_by uuid,approved_by uuid);
 `);
 const previous=read("2026-12-20_01_injaz_one_official_approval");
 const start=previous.indexOf("CREATE OR REPLACE FUNCTION public.sermon_correction_decide");
 await db.exec(previous.slice(start,previous.indexOf("revoke all on function public.reward_approve_capacity",start)));
 await db.exec(read("2026-12-20_sermon_system_clear").replace(/do \$\$ begin[\s\S]+?end \$\$;/,""));
 await db.exec(`insert into public.sermons values
 (10,'com_m','2030-01-01Z','2030-01-04','fixture',20),(11,'com_m','2030-01-01Z','2030-01-11','fixture',20),
 (12,'com_m','2030-02-01Z','2030-02-01','fixture',20),(13,'other','2030-01-01Z','2030-01-04','fixture',20),
 (14,'com_m','2030-01-01Z','2030-01-11','fixture',20);
 insert into public.sermon_corrections(sermon_id,dept,reason) values(11,'com_m','existing'),(14,'com_m','duplicate A'),(14,'com_m','duplicate B');`);
 const clear=(id,date="2030-01-01Z",reason="explicit reason")=>q("select sermon_clear_now($1,$2,$3) x",[id,date,reason]).then(r=>r[0].x);
 const fail=(p,code)=>a.rejects(p,e=>e.code===code);
 for(const [n,d] of [[0,"com_m"],[2,"com_m"],[3,"com_m"],[1,"com_w"],[1,""]]){await user(n,d);await fail(clear(10),"42501");}
 await user(1);
 await fail(clear(10,null),"40001");
 await fail(clear(10,"2030-01-01Z","x"),"22023");
 await fail(clear(12,"2030-02-01Z"),"55000");
 await fail(clear(13),"P0002");
 await fail(clear(14),"55000");
 a.equal((await q("select count(*)::int n from public.sermons"))[0].n,5);
 a.deepEqual(await clear(10),{cleared:true,already:false});
 a.deepEqual(await clear(10),{cleared:true,already:true});
 a.deepEqual(await clear(11),{cleared:true,already:false});
 const activity=await q("select sermon_id::int id,status,reason,decision_note,decided_by from public.sermon_corrections where sermon_id in (10,11) order by sermon_id");
 a.deepEqual(activity.map(x=>[x.id,x.status,x.reason,x.decision_note,x.decided_by]),[[10,"approved","explicit reason","explicit reason",uid(1)],[11,"approved","existing","explicit reason",uid(1)]]);
 const archive=await q("select id::int id,approved_by from public.sermons_cancelled order by id");
 a.deepEqual(archive,[{id:10,approved_by:uid(1)},{id:11,approved_by:uid(1)}]);
 a.deepEqual((await q("select id::int id from public.sermons order by id")).map(x=>x.id),[12,13,14]);
 a.deepEqual(await q("select has_function_privilege('anon','public.sermon_clear_now(bigint,timestamptz,text)','execute') a,has_function_privilege('authenticated','public.sermon_clear_now(bigint,timestamptz,text)','execute') staff"),[{a:false,staff:true}]);
 await db.exec(read("2026-12-20_sermon_system_clear.down"));
 a.equal((await q("select count(*)::int n from public.sermons_cancelled"))[0].n,2);
 console.log("PASS direct admin cancellation and retained archive; roles, scope, locked months, races, existing requests, and rollback");
 await db.close();
})().catch(e=>{console.error(e);process.exit(1)});
