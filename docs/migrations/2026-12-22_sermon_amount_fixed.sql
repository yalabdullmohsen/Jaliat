-- قرار يوسف 22/12/2026: قيمة الخطبة 20 د.ك لا تتغير. كان مبلغ المدير يُقبل كما يصل، فحُفظت 20 خطبة بصفر في 10/12 حين سبق الحفظُ وصولَ القيمة.
-- الآن المبلغ من الخادم لكل الأدوار. التراجع: الملف .down.sql
create or replace function public.sermons_amount_server() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $function$
declare rate numeric;
begin
  if new.who = 'none' then new.amount := 0; return new; end if;
  select (s.value->>'kd')::numeric into rate from public.settings s where s.key = 'sermon_rate';
  if rate is null or rate <= 0 then raise exception 'قيمة الخطبة غير مضبوطة؛ راجع المدير'; end if;
  new.amount := rate;
  return new;
end $function$;
