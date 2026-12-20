// PGLITE=/path/to/@electric-sql/pglite node tools/sql/check-circular-alerts.cjs
const {PGlite}=require(process.env.PGLITE||"@electric-sql/pglite");
const fs=require("node:fs"),assert=require("node:assert/strict");
const read=n=>fs.readFileSync(require.resolve("../../docs/migrations/2026-12-20_circular_portal_alerts"+n+".sql"),"utf8");
(async()=>{
 const db=new PGlite(),q=async(s,p)=>(await db.query(s,p)).rows;
 const d="com_m",other="com_w", uid=n=>"11111111-1111-4111-8111-"+String(n).padStart(12,"0");
 await db.exec([
  "create schema private; create role anon; create role authenticated;",
  "create table decisions(id uuid primary key, no int, title text, kind text, aud text, dept text, cancelled boolean,issued_at timestamptz default now());",
  "create table portal_accounts(id uuid primary key,dept text,active boolean,role text);",
  "create table circ_drafts(id uuid primary key,title text);",
  "create function pa_acc(text,boolean) returns portal_accounts language sql stable as $$select p from public.portal_accounts p where p.id::text=$1$$;"
 ].join("\n"));
 const add=(n,kind,aud,dept=d,cancelled=false)=>q("insert into decisions(id,no,title,kind,aud,dept,cancelled) values($1,$2,'تعميم تجريبي',$3,$4,$5,$6)",[uid(100+n),n,kind,aud,dept,cancelled]);
 for(const [n,dept,active,role] of [[1,d,true,"منسق"],[2,d,true,"نائب"],[3,d,true,"شيخ"],[4,other,true,"منسق"],[5,d,false,"منسق"]])
   await q("insert into portal_accounts values($1,$2,$3,$4)",[uid(n),dept,active,role]);
 await add(1,"تعميم","all"); await db.exec(read(""));
 const list=async n=>(await q("select portal_me_circular_alerts($1) v",[uid(n)]))[0].v.map(x=>x.no);
 const ack=async (n,m)=>(await q("select portal_circular_alert_read($1,$2) v",[uid(n),uid(100+m)]))[0].v;
 await q("insert into circ_drafts values($1,'مسودة اصطناعية')",[uid(800)]);
 await add(2,"تعميم","staff"); await add(3,"قرار","all"); await add(4,"تعميم","portal",d,true);
 assert.deepEqual(await list(1),[]);
 await add(5,"تعميم","portal"); await add(6,"توجيه","all",other);
 assert.deepEqual(await list(1),[5]); assert.deepEqual(await list(2),[5]); assert.deepEqual(await list(3),[]);
 assert.deepEqual(await list(4),[6]); assert.deepEqual(await list(5),[]);
 assert.equal(await ack(4,5),false); assert.equal(await ack(1,5),true); assert.equal(await ack(1,5),false);
 assert.deepEqual(await list(1),[]); assert.deepEqual(await list(2),[5]);
 await q("update decisions set cancelled=true where no=5"); assert.deepEqual(await list(2),[]);
 await q("insert into portal_accounts values($1,$2,true,'منسق')",[uid(7),d]);assert.deepEqual(await list(7),[]);
 await add(8,"تعميم","all");assert.deepEqual(await list(7),[8]);
 assert.deepEqual(await q("select has_table_privilege('anon','private.portal_circular_alerts','select') as raw, has_function_privilege('anon','private.portal_circular_enqueue()','execute') as fn"),[{raw:false,fn:false}]);
 await db.exec(read(".down")); assert.equal((await q("select count(*)::int n from private.portal_circular_alerts"))[0].n,6);
 console.log("PASS new-only publication, all eligible recipients, per-account acknowledgment, cancellation, isolation, and down");
 await db.close();
})().catch(e=>{console.error(e);process.exit(1)});
