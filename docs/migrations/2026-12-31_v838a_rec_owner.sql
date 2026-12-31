-- v838a (موافقة يوسف 31/12/2026): مالك النظام يحذف التسجيل ويعدّله مباشرة مثل رئيس القسم. القاعدة في دالة واحدة، ولا تشمل مديرًا آخر ولا موظفًا
create or replace function private.rec_boss(p_dept text) returns boolean
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select coalesce(public.is_dept_head(p_dept), false)
      or coalesce(public.is_owner() and public.my_role() = 'admin' and p_dept = any (public.jl_secs()) and public.dept_ok(p_dept), false) $f$;
revoke all on function private.rec_boss(text) from public, anon, authenticated;
select private.fn_patch('public.rec_del_list()', $a$public.is_dept_head(public.cur_dept())$a$, $b$private.rec_boss(public.cur_dept())$b$);
select private.fn_patch('public.rec_del_list()', $a$public.is_dept_head(d.dept)$a$, $b$private.rec_boss(d.dept)$b$);
select private.fn_patch('public.rec_del_decide(bigint,boolean,text)', $a$public.is_dept_head(d.dept)$a$, $b$private.rec_boss(d.dept)$b$);
select private.fn_patch('public.rec_del_file_ok(text)', $a$public.is_dept_head(d.dept)$a$, $b$private.rec_boss(d.dept)$b$);
select private.fn_patch('public.rec_delete_now(uuid,text)', $a$public.is_dept_head(r.dept)$a$, $b$private.rec_boss(r.dept)$b$);
select private.fn_patch('public.rec_edit(uuid,jsonb)', $a$public.is_dept_head(o.dept)$a$, $b$private.rec_boss(o.dept)$b$);
do $$ begin if (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('rec_del_list', 'rec_del_decide', 'rec_del_file_ok', 'rec_delete_now', 'rec_edit') and p.prosrc ~ 'rec_boss' and p.prosrc !~ 'is_dept_head') <> 5 then raise exception 'لم يكتمل v838a'; end if; end $$;
