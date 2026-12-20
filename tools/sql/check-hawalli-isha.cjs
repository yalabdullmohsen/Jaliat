// PGLITE=/path/to/@electric-sql/pglite node tools/sql/check-hawalli-isha.cjs
const {PGlite}=require(process.env.PGLITE||"@electric-sql/pglite");
const {readFileSync}=require("node:fs"), assert=require("node:assert/strict");
const read=n=>readFileSync(require.resolve("../../docs/migrations/2026-12-20_hawalli_after_isha"+n+".sql"),"utf8");
(async()=>{
 const db=new PGlite(), q=async(s,a)=>(await db.query(s,a)).rows;
 await db.exec("create role anon; create role authenticated; create schema private; create table refs(id text primary key,dept text,data jsonb); create table requests(id serial primary key,dept text,data jsonb);");
 const cm="com_m", w="com_w", dw="daw_w", h="حولي", other="العاصمة", time="بعد صلاة العشاء", between="بين المغرب والعشاء", neu="جديد";
 const m=(id,name,area,gov)=>({id,name,area,gov});
 const ref=(id,d,list)=>q("insert into refs values ($1,$2,$3::jsonb)",[id,d,JSON.stringify({list})]);
 await ref("mosques",cm,[m("m1","مسجد معروف","السالمية",h),m("xm","مسجد مشترك","الرميثية",h),m("xa","مسجد مشترك","الدسمة",other),m("u","مسجد آخر","شرق",other)]);
 await ref("com_w:mosques",w,[m("m1","مسجد نسائي","الجابرية",h)]);
 await ref("daw_w:mosques",dw,[m("m1","مسجد الوعظ","الجابرية",h)]);
 const apply=(acts,kind=neu,dept=cm,src="portal")=>q("insert into requests(dept,data) values ($1,$2::jsonb) returning id",[dept,JSON.stringify({src,kind,acts})]);
 const block=async(...z)=>assert.rejects(apply(...z),e=>e.code==="22023"&&e.message.includes("محافظة حولي"));
 const original={gov:h,time};
 await apply([original]); // existing pre-rollout/request
 await db.exec(read(""));
 await block([original]);
 await block([{gov:"محافظة حَوَلي",time:"بعد صلاة العِشاء"}]);
 await block([{gov:"HAWALLI",time:"بعد العشاء"}]);
 await block([{time,mosque:"m1",gov:other}],"جديد");
 await block([{time,mosRaw:"مسجد معروف",gov:other,area:"منطقة مكتوبة بالخطأ"}]);
 await block([{time,mosRaw:"مسجد مشترك",area:"الرميثية"}]);
 await block([{time,mosRaw:"مسجد جديد غير مدرج",area:"السالمية"}]);
 await block([{time,mosque:"m1"}],neu,w);
 await block([{gov:h,time:between},original]);
 await apply([{gov:h,time:between}]);
 await apply([{gov:h}]); // attachment-only form with no selected time
 await apply([{gov:other,time}]);
 await apply([{time,mosRaw:"مسجد مشترك"}]); // unresolved mixed names; do not assume
 await apply([{time,mosRaw:"مسجد مشترك",area:"الدسمة"}]);
 await apply([{time,mosRaw:"مسجد آخر",area:"السالمية"}]); // confirmed mosque trumps erroneous area
 await apply([{time,mosque:"xm"}],neu,w); // no cross-department inference
 await apply([original],neu,dw);
 for (const kind of ["تجديد","نشاط غير مسجل","تعديل","استبدال خطيب","استفسار"]) await apply([original],kind);
 await apply([original],neu,cm,"staff");
 assert.deepEqual((await q("select data->'acts' activities from requests where id=1"))[0].activities,[original]);
 await db.exec(read(".down"));
 await apply([original]);
 console.log("PASS Hawalli new request scope, exact location matching, unchanged alternative time/renewals/history, and rollback");
 await db.close();
})().catch(e=>{console.error(e);process.exit(1)});
