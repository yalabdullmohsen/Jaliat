// Synthetic Postgres fixture for the Friday preacher civil correction trigger.
const {PGlite}=require(process.env.PGLITE || "@electric-sql/pglite");
const fs=require("node:fs"), assert=require("node:assert/strict");
const read=n=>fs.readFileSync(require.resolve("../../docs/migrations/2026-12-20_kh_civil_exact"+n+".sql"),"utf8");
(async()=>{
 const db=new PGlite(), q=async(s,a)=>(await db.query(s,a)).rows;
 await db.exec([
  "create schema private; create schema auth; create role anon; create role authenticated;",
  "create table khatibs(id text primary key default gen_random_uuid()::text,dept text not null,data jsonb,updated_at timestamptz not null default clock_timestamp(),updated_by uuid);",
  "create table portal_accounts(id text primary key,civil text,name text,phone text,dept text,role text);",
  "create table khatib_bank(cid text primary key,name text,dept text,iban text);",
  "create table khatib_reserve(cid text,name text,dept text,phone text);",
  "create table khatib_temp(cid text,name text,dept text,d_to date);",
  "create table khatib_swaps(kh_id text,sub_cid text,sub_name text,orig_name text,dept text,fri date);",
  "create table sermons(kh_id text,pid text,name text,dept text,who text,fri date,src text);",
  "create table sermon_recs(mosque text,dept text,kind text);",
  "create table rec_links(mosque text, kind text); create table mosque_geo(mosque text,dept text);",
  "create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('fixture.uid',true),'')::uuid$$;",
  "create function cur_dept_strict() returns text language sql stable as $$select coalesce(nullif(current_setting('fixture.dept',true),''),'com_m')$$;",
  "create function dept_ok(text) returns boolean language sql stable as $$select $1='com_m'$$;",
  "create function my_role() returns text language sql stable as $$select coalesce(nullif(current_setting('fixture.role',true),''),'editor')$$;",
  "create function perm_area_can(text,text) returns boolean language sql stable as $$select $1='khatibs' and $2 in ('add','edit')$$;",
  "create function has_perm(text) returns boolean language sql stable as $$select $1='iban_edit' and current_setting('fixture.bank',true)='yes'$$;",
  "create function bank_upsert(jsonb) returns integer language plpgsql as $$begin if $1->0->>'iban'='DENY_FIXTURE' then raise exception 'synthetic bank collision' using errcode='23505'; end if; return jsonb_array_length($1); end $$;",
  "create function fixture_touch() returns trigger language plpgsql as $$begin new.updated_at=clock_timestamp(); return new; end $$;",
  "create trigger fixture_touch before update on khatibs for each row execute function fixture_touch();",
  "create function reward_month_locked(text,text) returns boolean language sql as $$select $1='2020-01'$$;",
  "create function norm_ar(text) returns text language sql immutable as $$select trim($1)$$;",
  "create function private.kh_like(text,text) returns boolean language sql as $$select $1=$2$$;"
 ].join("\n"));
 await db.exec(read(".down")); // exact old trigger function; baseline check tested against live metadata separately
 await db.exec(read("").replace(/do \$\$ begin[\s\S]+?end \$\$;/,""));
 await db.exec("create trigger t_kh_sync after update on khatibs for each row execute function private.kh_sync()");
 const old="000000000091", next="000000000092", collide="000000000093", d="com_m", n="خطيب تجريبي";
 const save=(id,num)=>q("update khatibs set data=data||jsonb_build_object('pid',$1::text) where id=$2",[num,id]);
 const who=id=>q("select data->>'pid' civil from khatibs where id=$1",[id]).then(r=>r[0].civil);
 const ins=(id,dept,cid,name)=>q("insert into khatibs(id,dept,data) values($1,$2,jsonb_build_object('pid',$3::text,'pri',$4::text))",[id,dept,cid,name]);
 await ins("A",d,old,n); await ins("B",d,old,n);
 await q("insert into portal_accounts values('p',$1,$2,null,$3,'شيخ')",[old,n,d]);
 await q("insert into khatib_bank values($1,$2,$3,'SYNTHETIC_ONLY')", [old,n,d]);
 await q("insert into khatib_bank values($1,'آخر',$2,'SYNTHETIC_CONFLICT')",[collide,d]);
 await q("insert into khatib_reserve values($1,$2,$3,null)",[old,n,d]);
 await q("insert into khatib_temp values($1,$2,$3,current_date+2)",[old,n,d]);
 await q("insert into khatib_swaps values('A',$1,$2,'',$3,current_date+7),('A',$1,$2,'',$3,date '2020-01-01')",[old,n,d]);
 await q("insert into sermons values('A',$1,$2,$3,'pri',date '2020-01-01','manual'),('A',$1,$2,$3,'pri',current_date,'manual'),('A',$1,$2,$3,'pri',current_date,'swap')",[old,n,d]);
 await assert.rejects(save("A",collide),e=>e.code==="23505");
 assert.equal(await who("A"),old);
 // Legacy disputed associations existed before the guard; fixture only.
 await q("alter table khatibs disable trigger kh_civil_guard");
 await ins("C","com_w",old,n);
 await q("alter table khatibs enable trigger kh_civil_guard");
 await assert.rejects(save("A",next),e=>e.code==="22023");
 await q("delete from khatibs where id='C'");
 await assert.rejects(ins("Bad",d,old,"اسم مختلف"),e=>e.code==="23505");
 await ins("Known",d,old,n); await q("delete from khatibs where id='Known'");
 await ins("Blank",d,"", "اسم مختلف");
 await assert.rejects(save("Blank",old),e=>e.code==="23505");
 await q("alter table khatibs disable trigger kh_civil_guard");
 await ins("X",d,old,"اسم مختلف");
 await q("alter table khatibs enable trigger kh_civil_guard");
 await assert.rejects(save("A",next),e=>e.code==="22023"); await q("delete from khatibs where id='X'");
 await save("A",next);
 assert.equal(await who("A"),next); assert.equal(await who("B"),next);
 assert.deepEqual(await q("select cid,iban from khatib_bank where cid=$1",[next]),[{cid:next,iban:"SYNTHETIC_ONLY"}]);
 assert.deepEqual(await q("select civil,role from portal_accounts"),[{civil:next,role:"شيخ"}]);
 assert.deepEqual(await q("select cid from khatib_reserve"),[{cid:next}]);
 assert.deepEqual(await q("select cid from khatib_temp"),[{cid:next}]);
 assert.deepEqual(await q("select sub_cid from khatib_swaps order by fri"),[{sub_cid:old},{sub_cid:next}]);
 assert.deepEqual(await q("select src,pid from sermons order by fri,src"),[{src:"manual",pid:old},{src:"manual",pid:next},{src:"swap",pid:old}]);
 const rev=()=>q("select updated_at::text as rev from khatibs where id='A'").then(r=>r[0].rev);
 const call=async (data,bank,pRev)=>q("select kh_staff_save('A',$1::jsonb,$2::jsonb,$3::timestamptz) as result",[JSON.stringify(data),JSON.stringify(bank),pRev]);
 const edit={mosque:"مسجد تجريبي",pri:n,pid:"000000000096"};
 await assert.rejects(call(edit,[],await rev()),e=>e.code==="42501");
 await q("select set_config('fixture.uid','00000000-0000-4000-8000-000000000001',false)");
 await assert.rejects(call(edit,[],null),e=>e.code==="40001");
 await assert.rejects(call(edit,[{cid:edit.pid,iban:"DENY_FIXTURE"}],await rev()),e=>e.code==="42501");
 await q("select set_config('fixture.bank','yes',false)");
 const before=await rev();
 await assert.rejects(call(edit,[{cid:edit.pid,iban:"DENY_FIXTURE"}],before),e=>e.code==="23505");
 assert.equal(await rev(),before); assert.equal(await who("A"),next); assert.equal(await who("B"),next);
 assert.deepEqual(await q("select cid from khatib_bank where iban='SYNTHETIC_ONLY'"),[{cid:next}]);
 await q("insert into portal_accounts values('coord-separate',$1,'منسق مختلف',null,$2,'منسق')",[next,d]);
 const saved=await call(edit,[],before);
 assert.equal(saved[0].result.link_review,true);
 assert.deepEqual(await q("select civil from portal_accounts where id='coord-separate'"),[{civil:next}]);
 assert.equal(saved[0].result.data.pid,edit.pid); assert.equal(await who("B"),edit.pid);
 assert.deepEqual(await q("select cid from khatib_bank where iban='SYNTHETIC_ONLY'"),[{cid:edit.pid}]);
 await assert.rejects(call({note:"قديم"},[],before),e=>e.code==="40001");
 assert.deepEqual(await q("select has_function_privilege('anon','kh_staff_save(text,jsonb,jsonb,timestamptz)','execute') as anon, has_function_privilege('authenticated','kh_staff_save(text,jsonb,jsonb,timestamptz)','execute') as staff"),[{anon:false,staff:true}]);
 await db.exec(read(".down"));
 assert.equal(await who("A"),edit.pid);
 console.log("PASS civil correction, preflight atomicity, linked rows, QB isolation, bank preservation, historical periods and rollback");
 await db.close();
})().catch(e=>{console.error(e);process.exit(1)});
