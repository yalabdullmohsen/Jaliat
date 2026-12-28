-- تراجع v774a: النص السابق
create or replace function public.portal_me_hall_busy(p_s text, p_day date) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $function$
declare a portal_accounts := pa_acc(p_s);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('hall', hall, 'from', to_char(t_from,'HH24:MI'), 'to', to_char(t_to,'HH24:MI')) order by hall, t_from)
    from bookings where day = p_day and hall in ('gm-women','thunayan') and status in ('مبدئي','مؤكد')), '[]'::jsonb);
end $function$;
