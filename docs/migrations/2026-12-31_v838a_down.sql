-- تراجع v838a: يعود الحذف والتعديل المباشر لرئيس القسم وحده
do $do$ declare f text; begin
  foreach f in array array['public.rec_del_list()', 'public.rec_del_decide(bigint,boolean,text)', 'public.rec_del_file_ok(text)', 'public.rec_delete_now(uuid,text)', 'public.rec_edit(uuid,jsonb)'] loop
    execute replace(pg_get_functiondef(f::regprocedure), 'private.rec_boss(', 'public.is_dept_head('); end loop;
end $do$;
drop function if exists private.rec_boss(text);
