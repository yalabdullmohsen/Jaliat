-- v774a: المنسق يرى أن القاعة محجوزة قبل أن يرسل طلبه (28/12/2026): طلبان من ستة رُفضا لأن القاعة محجوزة بكتاب رسمي وصل رده ولم يُسجَّل حجزًا بعد، والبوابة تقرأ جدول الحجوزات وحده.
-- يعود اليوم والوقت فقط كالسابق، بلا رقم كتاب ولا جهة. قراءة فقط. التراجع: 2026-12-28_v774a_down.sql
create or replace function public.portal_me_hall_busy(p_s text, p_day date) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $function$
declare a portal_accounts := pa_acc(p_s);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('hall', x.hall, 'from', to_char(x.f, 'HH24:MI'), 'to', to_char(x.t, 'HH24:MI')) order by x.hall, x.f)
    from (select b.hall, b.t_from f, b.t_to t from bookings b where b.day = p_day and b.hall in ('gm-women', 'thunayan') and b.status in ('مبدئي', 'مؤكد')
      union select c->>'hall', (c->>'t_from')::time, (c->>'t_to')::time from wqx_review r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.payload->'changes') = 'array' then r.payload->'changes' else '[]' end) c
        where r.kind = 'booking_sync' and r.state = 'open' and c->>'day' = p_day::text and c->>'hall' in ('gm-women', 'thunayan') and c->>'to' in ('مبدئي', 'مؤكد')) x), '[]'::jsonb);
end $function$;
