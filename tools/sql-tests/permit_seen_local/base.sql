create role anon; create role authenticated; create role service_role; create schema private;
create table public.portal_accounts(id uuid primary key, comm text, role text, dept text);
create table public.permits(id uuid primary key, act_id text, issued_at timestamptz default now());
create table public.acts(id text primary key, dept text, data jsonb);
create function public.pa_family(c text) returns text language sql as $$ select ''::text $$;
create function public.pa_acc(p text, b boolean) returns public.portal_accounts language plpgsql as $$ declare a public.portal_accounts; begin select * into a from public.portal_accounts where id::text = p; if not found then raise exception 'انتهت الجلسة'; end if; return a; end $$;
insert into public.portal_accounts select ('00000000-0000-0000-0000-00000000000' || n)::uuid, c, r, 'com_m' from (values (1,'جالية أ','منسق'),(2,'جالية أ','نائب'),(3,'جالية أ','شيخ')) v(n,c,r);
insert into public.acts values('a1','com_m','{"comm":"جالية أ"}'),('a2','com_m','{"comm":"جالية ب"}');
insert into public.permits(id,act_id) values('10000000-0000-0000-0000-000000000001','a1'),('10000000-0000-0000-0000-000000000002','a2');
