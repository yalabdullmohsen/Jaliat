-- تراجع 2026-11-29_wq_halls_mosque.sql: يزيل فرع المسجد من wq_hall_sync ودالتيه، ويعيد بنود «متجاهَل: حجز مسجد» إلى المراجعة.
do $m$
declare f text := pg_get_functiondef('public.wq_hall_sync'::regproc);
  s int := position(E'    elsif wq_hall_mosque_past(' in f);
  e int := position(E'      return ''ignored'';\n' in f);
begin
  if s = 0 then return; end if;
  execute overlay(f placing '' from s for e + length(E'      return ''ignored'';\n') - s);
end $m$;
drop function if exists public.wq_hall_mosque_selftest();
drop function if exists public.wq_hall_mosque_past(text, text, text, jsonb);
update public.watheqa_hall_review set dismissed = false, reason = 'لم تُذكر قاعة معروفة', updated_at = now()
 where reason = 'متجاهَل: حجز مسجد لا قاعة، وتاريخه مضى';
