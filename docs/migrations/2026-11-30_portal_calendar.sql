-- JL-PORTAL-CAL (طلب يوسف 2026-11-30): «التقويم» في بوابة الجاليات (الشهر والأسبوع والخريطة).
-- إضافية فقط: دالة قراءة واحدة جديدة، بلا مساس بأي جدول أو دالة قائمة. التراجع: 2026-11-30_portal_calendar.rollback.sql
-- لماذا دالة جديدة: portal_me تُرجع أنشطة الجالية بلا المحافظة ولا تاريخ البداية لكل نشاط، والخريطة تُلوَّن بالمحافظة والتقويم يحتاج البداية.
-- الأمان: security definer وجلسة البوابة pa_acc، وأنشطة جالية الحساب فقط بالشرط نفسه في portal_me (وللخطيب أنشطته باسمه)، بلا «كل الجاليات» وبلا ملاحظات القسم.
create or replace function public.portal_me_calendar(p_s text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare a portal_accounts := pa_acc(p_s, true); me jsonb := portal_me(p_s); ids text[];
begin
  select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(coalesce(me->'acts', '[]')) x;
  return jsonb_build_object('ok', true, 'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', ac.id, 'n', ac.data->>'n', 'type', ac.data->>'type', 'title', ac.data->>'title',
      'mosque', coalesce(mm.m->>'name', ac.data->>'mosRaw', ''), 'area', mm.m->>'area', 'gov', coalesce(nullif(mm.m->>'gov', ''), ac.data->>'gov'),
      'days', ac.data->'days', 'daily', ac.data->'daily', 'time', ac.data->>'time', 'lect', ac.data->>'lect',
      'start', ac.data->>'start', 'end', ac.data->>'end', 'status', ac.data->>'status', 'doc', ac.data->>'doc') order by ac.data->>'start', ac.id), '[]')
    from acts ac left join lateral (select x m from refs r, jsonb_array_elements(r.data->'list') x where r.id = 'mosques' and x->>'id' = ac.data->>'mosque' limit 1) mm on true
    where ac.id = any(ids)));
end $f$;
revoke all on function public.portal_me_calendar(text) from public;
grant execute on function public.portal_me_calendar(text) to anon, authenticated;
