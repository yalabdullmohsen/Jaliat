-- 9/12/2026 (دردشة Supabase): مطبّقة على الإنتاج. لا تُعِد تطبيقها.
-- قرار يوسف: حفظ الموظفين وتصديرهم وفق صلاحيات الاطلاع المعتمدة لكل موظف.
-- team_backup (مصدر «الحفظ في OneDrive» add49.js) كان SECURITY DEFINER فيتجاوز RLS. صار SECURITY INVOKER:
-- كل جدول يُقرأ بصلاحيات الموظف، والجداول التي لا يملك عليها SELECT تُتخطّى. الاستثناءات وحذف الحقول الحساسة كما كانت.
-- التحقق: الأنشطة 320 والحسابات البنكية 182 لـ admin وeditor كما قبل؛ المحادثات الخاصة وحسابات البوابة لم تعد تُصدَّر لغير المصرّح.
create or replace function public.team_backup() returns jsonb
language plpgsql security invoker set search_path to 'public' as $f$
declare t text; r jsonb := '{}'; v jsonb; jl boolean;
begin
  if public.my_role() is null then raise exception 'staff only'; end if;
  if not public.dept_ok(public.cur_dept()) then return public.dept_backup(null); end if;
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relname not in ('app_secrets','ai_secrets','backups','private_seed','push_subs','portal_push','portal_sessions','od_saves') order by c.relname loop
    if not has_table_privilege(('public.'||quote_ident(t))::regclass, 'select') then continue; end if;
    jl := exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t and p.policyname in ('dept_jl', 'dept_jl_sel'));
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - array[''pin_hash'',''pass_hash'',''token'',''endpoint'',''p256dh'',''auth'',''anthropic_key'']), ''[]''::jsonb) from %I x %s', t, case when jl then 'where x.dept = public.cur_dept()' else '' end) into v;
    r := r || jsonb_build_object(t, v);
  end loop;
  return jsonb_build_object('at', now(), 'system', 'إنجاز', 'dept', public.cur_dept(), 'tables', r);
end $f$;
-- التراجع: نفس الجسم بـ security definer وبلا سطر has_table_privilege (لا يُنصح: يعيد تجاوز الصلاحيات).
