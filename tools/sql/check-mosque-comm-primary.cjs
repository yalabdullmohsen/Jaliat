// Synthetic Postgres fixture. PGLITE=/path/to/@electric-sql/pglite node tools/sql/check-mosque-comm-primary.cjs
const {PGlite}=require(process.env.PGLITE || "@electric-sql/pglite");
const fs=require("node:fs"), assert=require("node:assert/strict");
const read=n=>fs.readFileSync(require.resolve("../../docs/migrations/2026-12-20_mosque_comm_primary"+n+".sql"),"utf8");
(async()=>{
 const db=new PGlite(), q=async(s,a)=>(await db.query(s,a)).rows;
 await db.exec([
  "create schema private; create schema auth; create role anon; create role authenticated;",
  "create function auth.uid() returns uuid language sql stable as $$select '00000000-0000-4000-8000-000000000001'::uuid$$;",
  "create table refs(id text primary key,dept text,data jsonb);",
  "create table portal_accounts(id text primary key,dept text,comm text,active boolean,role text);",
  "create table acts(id text primary key,data jsonb); create table khatibs(id text primary key,data jsonb);",
  "create function cur_dept() returns text language sql stable as $$select current_setting('test.dept',true)$$;",
  "create function jl_ref(text) returns text language sql stable as $$select case when public.cur_dept()='com_m' then $1 else public.cur_dept()||':'||$1 end$$;",
  "create function dept_ok(text) returns boolean language sql stable as $$select coalesce(current_setting('test.dept_ok',true),'yes')='yes'$$;",
  "create function my_role() returns text language sql stable as $$select nullif(current_setting('test.role',true),'')$$;",
  "create function perm_area_can(text,text) returns boolean language sql stable as $$select $1='mosques' and $2='edit' and current_setting('test.edit',true)='yes'$$;",
  "create function pa_acc(text,boolean) returns portal_accounts language plpgsql as $$declare a portal_accounts; begin select * into a from public.portal_accounts where id=$1; return a; end$$;",
 ].join("\n"));
 await db.exec("set test.dept='com_m'; set test.role='editor'; set test.edit='yes'");
 const refs=(id,d,list)=>q("insert into refs values($1,$2,$3::jsonb)",[id,d,JSON.stringify({list})]);
 await refs("mosques","com_m",[{id:"m1",name:"مسجد"},{id:"m2",name:"مسجد"},{id:"dup"},{id:"dup"}]);
 await refs("comms","com_m",[{name:"أ"},{name:"ب"},{name:"قيد الاعتماد",pending:true}]);
 await refs("com_w:mosques","com_w",[{id:"m1",name:"مسجد مشترك"},{id:"womenonly",name:"مسجد آخر"}]);
 await refs("com_w:comms","com_w",[{name:"أ"},{name:"نساء"}]);
 await q("insert into portal_accounts values('a','com_m','أ',true,'منسق'),('b','com_m','ب',true,'نائب'),('w','com_w','أ',true,'منسق'),('sh','com_m','أ',true,'شيخ'),('inactive','com_m','أ',false,'منسق')");
 await q("insert into acts values('act',$1::jsonb)", [JSON.stringify({mosque:"m1",comm:"ب"})]);
 await q("insert into khatibs values('kh',$1::jsonb)", [JSON.stringify({mosque:"موقع تجريبي",comm:"ب"})]);
 const actBefore=await q("select * from acts"), khBefore=await q("select * from khatibs"), refsBefore=await q("select * from refs");
 await db.exec(read(""));
 const save=async(id,rev,comm)=>(await q("select mosque_comm_set($1,$2,$3) n",[id,rev,comm]))[0].n;
 const list=async()=>(await q("select mosque_comm_list() n"))[0].n;
 const mine=async a=>(await q("select portal_me_mosque_affiliations($1) n",[a]))[0].n;
 await db.exec("set role authenticated");
 assert.deepEqual(await list(),[]);
 await assert.rejects(save("dup",null,"أ"), e=>e.code==="22023");
 await assert.rejects(save("womenonly",null,"أ"), e=>e.code==="22023");
 await assert.rejects(save("m1",null,"قيد الاعتماد"), e=>e.code==="22023");
 await assert.rejects(save("m1",null,"نساء"), e=>e.code==="22023");
 let x=await save("m1",null,"أ");
 assert.equal(x.comm,"أ"); assert.deepEqual(await list(),[x]);
 await assert.rejects(save("m1",null,"ب"),e=>e.code==="40001");
 await db.exec("set test.role='viewer'");
 assert.deepEqual(await list(),[x]); await assert.rejects(save("m1",x.rev,"ب"),e=>e.code==="42501");
 await db.exec("set test.role='editor'; set test.edit='no'");
 await assert.rejects(save("m1",x.rev,"ب"),e=>e.code==="42501");
 await db.exec("set test.edit='yes'; set test.dept='com_w'");
 assert.deepEqual(await list(),[]);
 const w=await save("m1",null,"أ");
 assert.notEqual(w.rev,x.rev);
 await db.exec("reset role; set role anon");
 for(const who of ["b","sh","inactive"]) assert.deepEqual(await mine(who),[]);
 assert.deepEqual(await mine("a"),[{id:"m1",name:"مسجد",area:null}]); assert.deepEqual(await mine("w"),[{id:"m1",name:"مسجد مشترك",area:null}]);
 await assert.rejects(list(),e=>e.code==="42501");
 await db.exec("reset role; set test.dept='com_m'");
 const tomb=await save("m1",x.rev,null);
 assert.equal(tomb.comm,null); assert.notEqual(tomb.rev,x.rev);
 await assert.rejects(save("m1",x.rev,"ب"),e=>e.code==="40001");
 assert.deepEqual(await mine("a"),[]); assert.deepEqual(await mine("w"),[{id:"m1",name:"مسجد مشترك",area:null}]);
 x=await save("m1",tomb.rev,"ب");
 assert.deepEqual(await mine("b"),[{id:"m1",name:"مسجد",area:null}]);
 assert.deepEqual(await q("select * from acts"),actBefore);
 assert.deepEqual(await q("select * from khatibs"),khBefore);
 assert.deepEqual(await q("select * from refs"),refsBefore);
 await db.exec(read(".down"));
 assert.equal((await q("select count(*)::int n from private.mosque_comm_primary"))[0].n,2);
 console.log("PASS mosque assignment: scope, safe clear, stale forms, separate same-ID dept, portal ownership, original linked records, rollback");
 await db.close();
})().catch(e=>{console.error(e);process.exit(1)});
