// Synthetic departments/accounts only.
const {PGlite}=require(process.env.PGLITE||"@electric-sql/pglite");
const assert=require("node:assert/strict"),fs=require("node:fs");
(async()=>{
 const db=new PGlite(),q=async(s,p)=>(await db.query(s,p)).rows;
 const h="00000000-0000-4000-8000-000000000091",m="00000000-0000-4000-8000-000000000092",e="00000000-0000-4000-8000-000000000093";
 await db.exec([
  "create schema private;create schema auth;create role anon;create role authenticated;",
  "create table profiles(id uuid primary key,dept text,role text,active boolean,view_dept text);",
  "create table dept_heads(dept text,user_id uuid,ended_at timestamptz);",
  "create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('fixture.uid',true),'')::uuid$$;",
  "create function jl_secs() returns text[] language sql stable as $$select array['com_m','com_w','daw_w']$$;",
  "create function cur_dept_strict() returns text language sql stable as $$select nullif(current_setting('fixture.dept',true),'')$$;",
  "create function my_role() returns text language sql stable as $$select role from profiles where id=auth.uid() and active$$;",
  "create function dept_ok(d text) returns boolean language sql stable as $$select exists(select 1 from profiles p where p.id=auth.uid() and p.active and (p.dept=d or p.dept='all'))$$;"
 ].join("\n"));
 for(const x of [[h,"com_m","editor",true],[m,"all","admin",true],[e,"com_w","editor",true]]) await q("insert into profiles(id,dept,role,active) values($1,$2,$3,$4)",x);
 await q("insert into dept_heads values('com_m',$1,null)",[h]);
 await db.exec(fs.readFileSync(require.resolve("../../docs/migrations/2026-12-20_00_injaz_approval_policy.sql"),"utf8"));
 const ctx=async(a,d)=>q("select set_config('fixture.uid',$1,false),set_config('fixture.dept',$2,false)",[a,d]);
 const pol=async()=>(await q("select public.injaz_approval_policy() p"))[0].p;
 await ctx(h,"com_m");assert.deepEqual(await pol(),{dept:"com_m",required:true,can_approve:true,head_available:true});
 await ctx(m,"com_m");assert.deepEqual(await pol(),{dept:"com_m",required:true,can_approve:false,head_available:true});
 await ctx(e,"com_w");assert.deepEqual(await pol(),{dept:"com_w",required:false,can_approve:false,head_available:false});
 await ctx(e,"com_m");await assert.rejects(pol(),e=>e.code==="42501");
 await q("update profiles set active=false where id=$1",[h]);
 await ctx(m,"com_m");assert.deepEqual(await pol(),{dept:"com_m",required:true,can_approve:false,head_available:false});
 await q("update dept_heads set ended_at=now() where user_id=$1",[h]);
 assert.deepEqual(await pol(),{dept:"com_m",required:false,can_approve:false,head_available:false});
 await ctx("","com_m");await assert.rejects(pol(),e=>e.code==="42501");
 assert.deepEqual(await q("select has_function_privilege('anon','public.injaz_approval_policy()','execute') as anon,has_function_privilege('authenticated','private.injaz_assigned_head(text)','execute') as internal"),[{anon:false,internal:false}]);
 await db.exec(fs.readFileSync(require.resolve("../../docs/migrations/2026-12-20_00_injaz_approval_policy.down.sql"),"utf8"));
 console.log("PASS registry-only head, generic manager denial, no-head informational state, disabled assigned head and scope");
 await db.close();
})().catch(e=>{console.error(e);process.exit(1)});
