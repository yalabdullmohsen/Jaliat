-- مقترح غير مطبّق وغير مختبر (نبض 2026-12-16): ينتظر موافقة يوسف. يُختبر بدور موظف داخل معاملة مُلغاة قبل التطبيق.
-- العطل: ترحيل act_edit_apply (v384) أضاف استدعاء private.signup_comm_guess داخل jlm_staff_portal_signups،
-- ومالكها jl_portal بلا صلاحية على مخطط private، فصار كل استدعاء يفشل: permission denied for schema private.
-- الحل: نقل التخمين إلى الغلاف staff_portal_signups (مالكه postgres)، بلا منح jl_portal أي صلاحية على private.
begin;
do $mig$
declare s text := pg_get_functiondef('public.jlm_staff_portal_signups()'::regprocedure);
  a text := $q$, 'guess', case when status = 'pending' and kind = 'sheikh' and comm is null then private.signup_comm_guess(civil) end$q$;
begin
  if position(a in s) = 0 then raise exception 'النص المتوقع غير موجود، راجع الدالة'; end if;
  execute replace(s, a, '');
end $mig$;
create or replace function public.staff_portal_signups() returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
begin
  return (select coalesce(jsonb_agg(e || jsonb_build_object('guess',
            case when e->>'status' = 'pending' and e->>'kind' = 'sheikh' and e->>'comm' is null
                 then private.signup_comm_guess(e->>'civil') end) order by o), '[]'::jsonb)
          from jsonb_array_elements(public.jlm_staff_portal_signups()) with ordinality t(e, o));
end $function$;
commit;
