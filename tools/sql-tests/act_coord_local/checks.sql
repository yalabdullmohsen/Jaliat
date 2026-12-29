set client_min_messages = warning;
create role anon; create role authenticated; create schema private;
create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
create function my_role() returns text language sql as $$ select nullif(current_setting('t.role', true), '') $$; create function dept_ok(d text) returns boolean language sql as $$ select d = 'com_m' $$;
create table sensitive_audit(actor uuid, actor_role text, tbl text, row_key text, op text, new_v jsonb);
create function ok(c boolean, m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL: %', m; end if; end $$;
create table refs(id text, dept text, data jsonb); create table acts(id text, dept text, data jsonb);
create table watheqa_docs(id text, dept text, no text, dir text, body text, actions jsonb, att_text text);
create function source_conflicts() returns table(kind text, title text, dept text, subject text, detail text, action text, view text, ref text) language plpgsql stable as $f$
declare d text[] := array['com_m'];
begin
  return query select 'x'::text, ''::text, ''::text, ''::text, ''::text, ''::text, ''::text, ''::text where false
  union all select 'permit_reply', '', '', '', '', '', '', '' where d is null;
end $f$;
create table before as select pg_get_functiondef('source_conflicts()'::regprocedure) f;
insert into refs values ('coords', 'com_m', '{"list":[{"comm":"ج1","phone":"50000001"},{"comm":"ج2","phone":"+965 50000002"},{"comm":"ج2","phone":"50000003","role":"نائب منسق"},{"comm":"ج3","phone":"50000001"},{"comm":"ج4","phone":"50000004","status":"سابق"},{"comm":"ج5","phone":""}]}'),
  ('com_f:coords', 'com_f', '{"list":[{"comm":"ن1","phone":"50000001"}]}');
insert into watheqa_docs values ('1','com_m','2600-0001','out','نص','[{"n":"المنسق: فلان — هاتف: 50000002"}]',null), ('2','com_m','2600-0002','out','نص',null,'ت/٥٠٠٠٠٠٠١ +'),
  ('3','com_m','2600-0003','out','بلا هاتف 2600500000021',null,null), ('4','com_m','2600-0004','out','هاتف 96550000003',null,null), ('5','com_m','2600-0005','out','هاتف 50000004',null,null), ('6','com_m','2600-0006','in','هاتف 50000002',null,null);
insert into acts select 'a' || i, 'com_m', jsonb_build_object('n', i, 'lect', 'م' || i, 'doc', doc, 'comm', cm, 'status', st) from (values
  (1,'2600-0001','ج1','مجدول'), (2,'2600-0001-02','ج1','مجدول'), (3,'2600-0001','ج2','مجدول'), (4,'2600-0002','ج3','مجدول'), (5,'2600-0002','ج2','مجدول'), (6,'2600-0003','ج1','مجدول'),
  (7,'2600-0004','ج1','مجدول'), (8,'2600-0005','ج1','مجدول'), (9,'2600-0001','ج1','ملغى'), (10,'2600-0006','ج1','مجدول'), (11,'','ج1','مجدول'), (12,'2600-0001','','مجدول')) v(i, doc, cm, st);
insert into acts values ('f1','com_f','{"n":1,"doc":"2600-0001","comm":"ن1","status":"مجدول"}');
\i /tmp/act_coord_pg/up.sql
\i /tmp/act_coord_pg/up.sql
select ok((select string_agg(ref, ' ' order by ref) from source_conflicts()) = 'a1 a2 a5 a7', 'المختلف وحده: ' || (select string_agg(ref, ' ' order by ref) from source_conflicts()));
select ok((select detail from source_conflicts() where ref = 'a5') = 'النشاط 5: ج2، والكتاب 2600-0002: ج1، ج3', 'هاتف مشترك بين جاليتين يُعرض بهما');
select ok((select count(*) from private.act_coord_diff(array['com_f'])) = 0, 'كتاب قسم آخر لا يُقرأ');
select ok(not has_function_privilege('authenticated', 'private.act_coord_diff(text[])', 'execute'), 'لا تُستدعى مباشرة');
do $$ begin perform act_coord_ok('a1'); raise exception 'FAIL: بلا دور'; exception when insufficient_privilege then null; end $$;
select set_config('t.role', 'viewer', false); do $$ begin perform act_coord_ok('a1'); raise exception 'FAIL: مشاهد'; exception when insufficient_privilege then null; end $$;
select set_config('t.role', 'editor', false); do $$ begin perform act_coord_ok('f1'); raise exception 'FAIL: قسم آخر'; exception when insufficient_privilege then null; end $$;
select ok(act_coord_ok('a1') = 1 and act_coord_ok('a1') = 0 and act_coord_ok('a3') = 0, 'التأكيد مرة، ولا شيء لما لا يختلف');
select ok((select string_agg(ref, ' ' order by ref) from source_conflicts()) = 'a2 a5 a7' and (select count(*) from sensitive_audit) = 1, 'بعد «النقل مقصود» لا يعود');
update acts set data = data || '{"comm":"ج3"}' where id = 'a1'; select ok((select count(*) from source_conflicts() where ref = 'a1') = 1, 'تغيّر المنسق بعد التأكيد يعيد التنبيه');
select ok(not has_function_privilege('anon', 'act_coord_ok(text)', 'execute'), 'الزائر لا يستدعيها');
\i /tmp/act_coord_pg/down.sql
select ok((select f from before) = pg_get_functiondef('source_conflicts()'::regprocedure) and to_regprocedure('private.act_coord_diff(text[])') is null, 'التراجع يعيد الأصل');
select ok(to_regprocedure('act_coord_ok(text)') is null, 'التراجع يحذف الزر');
select 'OK: منسق النشاط يطابق كتابه، والتراجع سليم';
