-- JL-KHT (طلب يوسف 2026-12-01): إشعار فوري لمن له صلاحية التعديل (admin وeditor عبر notify_team) عند ظهور نقص جديد في جدول خطباء الجاليات.
-- الحقول الإلزامية نفسها في الواجهة (KH_REQ في src/modules/add197.js): الأساسي واسمه وهاتفه ومدنيه، والاحتياط وهاتفه ومدنيه، والمنطقة.
-- منع التكرار: يُرسل فقط عند ظهور حقل ناقص لم يكن ناقصًا قبل التعديل، وnotify() تدمج غير المقروء بنفس النوع والرابط في إشعار واحد.
-- اكتمال السجل يؤرشف إشعاره. صاحب التعديل لا يُشعَر بما فعله بنفسه. التراجع: 2026-12-01_kh_missing_notify.down.sql
begin;

create or replace function public.kh_missing_keys(d jsonb) returns text[] language sql immutable set search_path to 'public' as $$
  select coalesce(array_agg(k order by o), '{}') from unnest(array['pri','pph','pid','bak','bph','bid','area']) with ordinality as t(k, o)
   where coalesce(btrim(d->>k), '') = '' $$;

create or replace function public.kh_missing_label(k text) returns text language sql immutable set search_path to 'public' as $$
  select case k when 'pri' then 'اسم الخطيب الأساسي' when 'pph' then 'هاتف الأساسي' when 'pid' then 'مدني الأساسي'
    when 'bak' then 'الخطيب الاحتياط' when 'bph' then 'هاتف الاحتياط' when 'bid' then 'مدني الاحتياط' when 'area' then 'المنطقة' else k end $$;

create or replace function public.kh_missing_notify() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare nw text[] := kh_missing_keys(new.data);
        od text[] := case when tg_op = 'UPDATE' then kh_missing_keys(old.data) else '{}' end;
        lnk text := '#kh:' || new.id;
begin
  if exists (select 1 from unnest(nw) k where k <> all(od)) then
    perform notify_team('kh_missing', 'بيانات ناقصة: ' || coalesce(nullif(btrim(new.data->>'mosque'), ''), 'مسجد جمعة'),
      'ينقص: ' || (select string_agg(kh_missing_label(k), '، ') from unnest(nw) k)
        || coalesce(' · ' || nullif(btrim(coalesce(new.data->>'label', new.data->>'comm')), ''), ''),
      lnk, auth.uid());
  elsif cardinality(nw) = 0 and cardinality(od) > 0 then
    update notifications set archived_at = now() where kind = 'kh_missing' and link = lnk and archived_at is null;
  end if;
  return null;
end $f$;

revoke execute on function public.kh_missing_notify() from public, anon, authenticated;

drop trigger if exists t_kh_missing on public.khatibs;
create trigger t_kh_missing after insert or update of data on public.khatibs for each row execute function public.kh_missing_notify();

commit;
