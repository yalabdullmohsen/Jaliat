-- 21/12/2026 (طُبّق على الإنتاج): مطابقة طلب استبدال الخطيب بقاعدة الخطباء دون أن يُطلب من الموظف ما عند النظام.
-- 1) المسجد: يُقارن بعد حذف الأقواس والرموز («مزيد هلال العتيبي (ق7)» = «مزيد هلال العتيبي ق7»).
-- 2) اسم البديل: الكتابة الهندية بالواو أو الفاء واحدة («جاويد» = «جافيد»)، ويكفي اسمان مشتركان على الأقل مع الرقم المدني المسجل.
-- القيود كما هي: لا يُعتمد بديل خطيب أساسي في مسجد آخر، ولا تكرار في الجمعة نفسها.
create or replace function private.mos_key(t text) returns text language sql immutable set search_path to 'pg_catalog', 'public' as $$
  select regexp_replace(regexp_replace(coalesce(public.norm_ar(t), ''), '[^[:alnum:]]', '', 'g'), '^مسجد', '') $$;
create or replace function private.name_key(t text) returns text[] language sql immutable set search_path to 'pg_catalog', 'public' as $$
  select coalesce(array_remove(regexp_split_to_array(btrim(translate(coalesce(public.norm_ar(t), ''), 'فڤ', 'وو')), '\s+'), ''), '{}') $$;
create or replace function private.name_close(a text, b text) returns boolean language sql immutable set search_path to 'pg_catalog', 'public' as $$
  select (private.name_key(a))[1] = (private.name_key(b))[1]
      or (select count(distinct x) from unnest(private.name_key(a)) x where x = any (private.name_key(b))) >= 2 $$;
revoke all on function private.mos_key(text), private.name_key(text), private.name_close(text, text) from public, anon;
