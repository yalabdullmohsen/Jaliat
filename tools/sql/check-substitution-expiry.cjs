// Synthetic-only Postgres test. Run with PGLITE=/path/to/@electric-sql/pglite node tools/sql/check-substitution-expiry.cjs
const {PGlite}=require(process.env.PGLITE || "@electric-sql/pglite");
const {readFileSync}=require("node:fs"), assert=require("node:assert/strict");
const mig=n=>readFileSync(require.resolve("../../docs/migrations/2026-12-20_substitution_expiry_notice"+n+".sql"),"utf8");
(async()=>{
 const db=new PGlite(), query=async(s,args)=>(await db.query(s,args)).rows;
 await db.exec(`
   create role anon; create role authenticated;
   create schema private; create schema cron;
   create table cron.job(jobname text primary key,schedule text,command text);
   create function cron.schedule(text,text,text) returns bigint language sql as $$
    insert into cron.job values($1,$2,$3) on conflict(jobname) do update set schedule=excluded.schedule,command=excluded.command returning 1::bigint
   $$;
   create function cron.unschedule(text) returns boolean language sql as $$
    delete from cron.job where jobname=$1 returning true
   $$;
   create table public.portal_accounts(id uuid primary key,dept text,comm text,active boolean,role text);
   create function public.pa_acc(text, boolean default false) returns portal_accounts language sql security definer as $$
    select a from public.portal_accounts a where a.id::text=$1 and a.active and ($2 or a.role in ('منسق','نائب'))
   $$;
   create table public.requests(id uuid primary key,no bigint,dept text,status text,data jsonb);
   create table public.khatib_swaps(req_id uuid,dept text,fri date,sub_name text);
 `);
 await db.exec(mig(""));
 assert.deepEqual(await query("select jobname,schedule from cron.job"),[{jobname:"jaliyat-substitution-expiry",schedule:"5 * * * *"}]);
 assert.equal((await query("select (enabled_from=(now() at time zone 'Asia/Kuwait')::date) correct from private.substitution_expiry_config"))[0].correct,true);
 await db.exec("update private.substitution_expiry_config set enabled_from='2026-12-20'");
 const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
 const person=async(n,dept="com_m",comm="جالية x",active=true,role="منسق")=>query("insert into portal_accounts values ($1,$2,$3,$4,$5)",[id(n),dept,comm,active,role]);
 await person(1);
 await person(2); // another coordinator in the same community
 await person(3,"com_w");
 await person(4,"com_m","جالية x",false);
 await person(5,"com_m","جالية x",true,"شيخ");
 await person(6,"com_m","جالية x",true,"نائب");
 const req=async(n,{actor=1,to=null,dept="com_m",comm="جالية x",kind="استبدال خطيب",src="portal",status="معتمد"}={})=>
  query("insert into requests values ($1,$2,$3,$4,$5::jsonb)",[id(n),n,dept,status,JSON.stringify({src,kind,comm,by:actor===null?{}:{id:id(actor)},acts:[{to}]})]);
 const swap=async(n,fri,dept="com_m",name="خطيب تجريبي")=>query("insert into khatib_swaps values ($1,$2,$3::date,$4)",[id(n),dept,fri,name]);
 await req(10); await swap(10,"2026-12-18"); // Before rollout
 await req(11,{to:"2026-12-27"}); await swap(11,"2026-12-25"); await swap(11,"2026-12-25"); await swap(11,"2026-12-18");
 await req(12,{to:"2026-99-99"}); await swap(12,"2026-12-25");
 await req(13,{status:"جديد"}); await swap(13,"2026-12-25");
 await req(14,{status:"ملغى"}); await swap(14,"2026-12-25");
 await req(15,{actor:3}); await swap(15,"2026-12-25");
 await req(16,{actor:4}); await swap(16,"2026-12-25");
 await req(17,{actor:5}); await swap(17,"2026-12-25");
 await req(18,{actor:null}); await swap(18,"2026-12-25");
 await req(19,{src:"staff"}); await swap(19,"2026-12-25");
 await req(20,{kind:"تجديد"}); await swap(20,"2026-12-25");
 await req(21); await swap(21,"2026-12-25","com_w");
 await req(22); await swap(22,"2026-12-25","com_m","");
 await req(23,{actor:6}); await swap(23,"2026-12-25");
 await req(24,{comm:"غير جاليته"}); await swap(24,"2026-12-25");
 await req(25,{to:"2026-12-18"}); await swap(25,"2026-12-25");
 const count=async t=>(await query("select private.substitution_expiry_sweep($1::timestamptz) n",[t]))[0].n;
 const mine=async n=>(await query("select portal_me_substitution_expiry($1) n",[id(n)]))[0].n;
 assert.equal(await count("2026-12-25T20:59:59Z"),0,"آخر يوم لم ينتهِ في الكويت");
 assert.equal(await count("2026-12-25T21:00:00Z"),3,"بعد منتصف الليل يرسل للمنسق ونائبه فقط");
 assert.equal(await count("2026-12-25T21:05:00Z"),0,"إعادة تشغيل الساعة لا ترسل ثانية");
 await db.exec("set role anon");
 assert.deepEqual(await mine(1),[
  {no:25,expires_on:"2026-12-25",scheduled_count:1},
  {no:12,expires_on:"2026-12-25",scheduled_count:1}]);
 assert.deepEqual(await mine(6),[{no:23,expires_on:"2026-12-25",scheduled_count:1}]);
 for(const n of [2,3,4,5,999]) assert.deepEqual(await mine(n),[]);
 await db.exec("reset role");
 assert.equal(await count("2026-12-27T20:59:59Z"),0,"نهاية الفترة المعتمدة ليست نهاية آخر جمعة إذا تجاوزتها");
 assert.equal(await count("2026-12-27T21:00:00Z"),1);
 assert.deepEqual((await mine(1))[0],{no:11,expires_on:"2026-12-27",scheduled_count:2});
 assert.equal((await query("select status from requests where no=11"))[0].status,"معتمد");
 assert.equal((await query("select count(*)::integer n from khatib_swaps where req_id=$1",[id(11)]))[0].n,3);
 await query("update portal_accounts set comm='جالية مختلفة' where id=$1",[id(1)]);
 assert.deepEqual(await mine(1),[],"لا تعرض الرسائل بعد انتقال الحساب إلى جالية أخرى");
 await query("update portal_accounts set comm='جالية x' where id=$1",[id(1)]);
 await query("update requests set status='ملغى' where no=11");
 assert.equal((await mine(1)).length,2,"لا يبقى إشعار لاعتماد سُحب بعد إرساله");
 for(const role of ["anon","authenticated"]){
  const [r]=await query("select has_table_privilege($1,'private.substitution_expiry_notices','SELECT') direct, has_function_privilege($1,'private.substitution_expiry_sweep(timestamptz)','EXECUTE') fire, has_function_privilege($1,'public.portal_me_substitution_expiry(text)','EXECUTE') lookup",[role]);
  assert.deepEqual(r,{direct:false,fire:false,lookup:true});
 }
 await db.exec(mig(".down"));
 assert.equal((await query("select count(*)::int n from cron.job"))[0].n,0);
 assert.equal((await query("select count(*)::int n from private.substitution_expiry_notices"))[0].n,4);
 await db.exec(mig(""));
 assert.equal(await count("2026-12-28T22:00:00Z"),0,"التراجع وإعادة التركيب لا يكرران الرسائل");
 console.log("PASS substitution expiry: cutoff, Kuwait boundary, actual schedule and explicit end, one per request, account/department isolation, grants, rollback");
 await db.close();
})().catch(e=>{console.error(e); process.exit(1)});
