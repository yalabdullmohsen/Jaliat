create or replace function public.sermons_amount_server() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $function$
declare rate numeric;
begin
  if coalesce((auth.uid() is not null and public.my_role() is not null and public.cur_dept_strict() is not null and public.dept_ok(public.cur_dept_strict())
          and (public.my_role() = 'admin' or (public.my_role() in ('admin', 'editor') and public.has_perm('reward_approve')))), false) then return new; end if;
  if tg_op = 'UPDATE' and new.who is not distinct from old.who then
    new.amount := old.amount; return new; end if;
  if new.who = 'none' then new.amount := 0; return new; end if;
  select (s.value->>'kd')::numeric into rate from public.settings s where s.key = 'sermon_rate';
  if rate is null or rate < 0 then raise exception 'قيمة الخطبة غير مضبوطة؛ راجع المدير'; end if;
  new.amount := rate;
  return new;
end $function$;
