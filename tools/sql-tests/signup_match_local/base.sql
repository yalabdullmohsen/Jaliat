create role anon; create role authenticated; create schema private; create schema extensions; create extension fuzzystrmatch schema extensions;
create function pa_digits(t text) returns text language sql immutable as $$ select regexp_replace(translate(coalesce(t,''),'٠١٢٣٤٥٦٧٨٩','0123456789'),'\D','','g') $$;
create function norm_ar(t text) returns text language sql immutable as $$ select nullif(btrim(regexp_replace(translate(lower(regexp_replace(coalesce(t,''),'[ً-ْـ]','','g')),'أإآٱىة','اااايه'),'\s+',' ','g')),'') $$;
create function private.ref_id(d text,k text) returns text language sql immutable as $$ select case when d='com_m' then k else d||':'||k end $$;
create function private.signup_comm_ok(a text,b text) returns boolean language sql as $$ select coalesce(a=b or position(trim(split_part(a,' - ',1)) in b)>0,false) $$;
create function private.name_close(a text,b text) returns boolean language sql as $$ select false $$;
create table khatibs(id text,dept text,data jsonb); create table refs(id text,data jsonb); create table acts(id text,dept text,data jsonb);
create table portal_accounts(id int,civil text,phone text,role text,active boolean); create table portal_signups(id int,kind text,name text,comm text,civil text,phone text,dept text default 'com_m');
create function private.signup_check(g portal_signups) returns jsonb language plpgsql as $f$
declare rec jsonb; cm text;
begin
  select x into rec from refs r, jsonb_array_elements(r.data->'list') x where x->>'comm' = cm and x->>'name' = g.name limit 1;
  select x into rec from refs r, jsonb_array_elements(r.data->'list') x where coalesce(x->>'status', '') <> 'سابق' and x->>'name' = g.name;
  if private.name_close('a', 'b') then return null; end if;
  return jsonb_build_object('ok', false, 'f', '{"name":{"st":"none"},"civil":{"st":"none"},"phone":{"st":"none"},"comm":{"st":"none"}}'::jsonb);
end $f$;
insert into khatibs values('k1','com_m','{"pri":"سيد عبد الودود","pph":"50000001","bak":"شيخ إلياس تجربة","bph":"+965 5000 0002","comm":"لغة أ - منسق أول","mosque":"الاختبار","area":"منطقة"}'),('k2','com_m','{"pri":"شيخ عبد الودود التجريبي","pph":"50000003","comm":"لغة ب - منسق ثان","mosque":"مسجد التجربة"}');
insert into refs values('coords','{"list":[{"name":"منسق أول تجريبي","phone":"10000004","comm":"لغة أ - منسق أول","role":"منسق"}]}'); insert into acts values('a1','com_m','{"lect":"محاضر الدرس الوحيد","comm":"لغة أ - منسق أول"}');
insert into portal_accounts values(1,'x','50000003','شيخ',true);
