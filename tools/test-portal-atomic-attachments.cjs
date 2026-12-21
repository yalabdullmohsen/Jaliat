/* Integration: PGLITE=/path/to/@electric-sql/pglite node tools/test-portal-atomic-attachments.cjs */
const { PGlite } = require(process.env.PGLITE || '@electric-sql/pglite');
const assert = require('node:assert/strict'), fs = require('node:fs'), path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const migration='docs/migrations/2026-12-21_portal_atomic_attachments';
const A='aaaaaaab-aaaa-4aaa-aaaa-aaaaaaaaaaaa',B='bbbbbbbc-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
const own='portal/'+A+'/own.pdf', second='portal/'+A+'/second.png', foreign='portal/'+B+'/other.pdf', missing='portal/'+A+'/missing.pdf';
(async()=>{
 const db=new PGlite();
 const original=read(migration+'.sql').split('$old$')[1];
 const patch=read('docs/migrations/2026-12-16_v391_renewal_permit_link.sql').match(/create or replace function private\.fn_patch[\s\S]*?revoke all on function private\.fn_patch\(regprocedure, text, text\) from public;/)[0];
 try{
 await db.exec(`
 create role jl_portal; create role anon; create role authenticated; grant authenticated to jl_portal;
 create schema private; create schema storage;
 create table storage.objects(bucket_id text, name text);
 insert into storage.objects values ('requests','${own}'),('requests','${foreign}'),('requests','${second}');
 create table portal_accounts(id uuid, name text, phone text, role text, dept text, comm text);
 create table requests(no bigserial primary key, dept text default current_setting('app.dept'), files jsonb default '[]', data jsonb);
 alter table requests enable row level security;
 grant select,update on requests to jl_portal;
 create policy fixture_allow_helper on requests for all to jl_portal using (true) with check (true);
 create policy fixture_staff_only on requests as restrictive for update to authenticated using (false);
 create function pa_acc(text) returns portal_accounts language plpgsql security definer as $$begin
   if $1 not in ('fixture-A','fixture-B') then raise exception 'جلسة غير صالحة';end if;
   perform set_config('app.dept', case when $1='fixture-A' then 'com_m' else 'com_w' end,true);
   return row(case when $1='fixture-A' then '${A}'::uuid else '${B}'::uuid end,'Fixture','-','منسق',current_setting('app.dept'),$1)::public.portal_accounts;
 end$$;
 create function pa_link(portal_accounts) returns text language sql as $$select $1.comm$$;
 create function portal_submit(text,jsonb) returns jsonb language plpgsql security definer as $$declare n bigint;begin
   insert into requests(data) values (jsonb_build_object('coord',$2->>'coord','src','portal','comm',$1)) returning no into n;
   return jsonb_build_object('ok',true,'no',n);
 end$$;
 create function portal_me_submit(p_s text,p jsonb) returns jsonb language plpgsql security definer set search_path to public as $function$
 declare a portal_accounts:=pa_acc(p_s); r jsonb; f jsonb;
 begin r:=portal_submit(pa_link(a),(p-'files')||jsonb_build_object('coord',a.name,'phone',a.phone));
 ${original}
 end $function$;
 alter function portal_me_submit(text,jsonb) owner to jl_portal;
 revoke all on function portal_me_submit(text,jsonb) from public;
 grant execute on function portal_me_submit(text,jsonb) to anon,authenticated;
 ${patch}`);
 const submit=async(p_s,files)=>{
   const p=files===undefined?{}:{files};
   return (await db.query("select portal_me_submit($1,$2::jsonb) as v",[p_s,p])).rows[0].v;
 };
 const readRows=async()=> (await db.query('select no,dept,files,data from requests order by no')).rows;
 await submit('fixture-A',[own]);
 let rows=await readRows();assert.equal(rows.length,1);assert.deepEqual(rows[0].files,[]);assert.equal(rows[0].data.by,undefined);
 await db.exec(read(migration+'.sql'));
 assert.equal((await db.query("select has_schema_privilege('anon','injaz_portal_write','USAGE') as ok")).rows[0].ok,false);
 assert.equal((await db.query("select has_function_privilege('authenticated','injaz_portal_write.finalize_request(text,bigint,jsonb)','EXECUTE') as ok")).rows[0].ok,false);
 const out=await submit('fixture-A',[own,second]);assert.equal(out.file_count,2);
 rows=await readRows();assert.deepEqual(rows[1].files,[own,second]);assert.equal(rows[1].data.by.id,A);
 const empty=await submit('fixture-B');assert.equal(empty.file_count,0);
 rows=await readRows();assert.equal(rows[2].dept,'com_w');assert.equal(rows[2].data.by.id,B);
 for(const paths of [[foreign],[missing],[own],[missing,missing],[null],{"bad":1},Array(11).fill(missing),['portal/'+A+'/../x.pdf']])
   await assert.rejects(submit('fixture-A',paths),/المرفق|الحد الأقصى/);
 await assert.rejects(submit('expired',[]),/جلسة/);
 // A portal helper must not touch older requests, even if owned by the same account.
 await assert.rejects(db.query('select injaz_portal_write.finalize_request($1,1,\'[]\'::jsonb)',['fixture-A']),/لم يكتمل/);
 assert.equal((await readRows()).length,3);
 await db.exec(read(migration+'.down.sql'));
 assert.equal((await db.query("select to_regnamespace('injaz_portal_write') as n")).rows[0].n,null);
 await submit('fixture-B',[foreign]);rows=await readRows();
 assert.deepEqual(rows.at(-1).files,[]);
 assert.deepEqual(rows[1].files,[own,second]); // rollback does not erase previously saved attachments
 console.log('PASS old silent failure reproduced; atomic linking, file order, absent files, cross-account/prefix, invalid session, duplicate, rollback and ACL');
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exit(1)});
