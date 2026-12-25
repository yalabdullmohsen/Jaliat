-- v712g: سياسة قراءة كتب وثيقة كانت تبحث في القاعدة لكل كتاب خارج الجاليات ولو خلا من أي رقم. الفحص الرخيص أولًا، والنتيجة نفسها
create or replace function public.wq_refs_known(p text) returns boolean language sql stable security definer set search_path to 'public' as $$
  select case when p ~ '[0-9٠-٩]{4}-[0-9٠-٩]{4}' then exists (
    select 1 from public.watheqa_docs w
     where w.no in (select (regexp_matches(translate(coalesce(p, ''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '(?<![0-9])([0-9]{4}-[0-9]{4})(?![0-9])', 'g'))[1])
       and w.is_kw) else false end $$;
revoke all on function public.wq_refs_known(text) from public, anon;   -- كما هي الآن
