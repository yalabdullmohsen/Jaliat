-- v791a (أمر يوسف 28/12/2026): كتب النساء تظهر لقسم الجاليات نساء، ولا يرى غيرها. تبقى معالجتها وقسمها كما هي (dept)، والعلامة aud للاطلاع فقط.
-- الحكم من الموضوع ومقدمة الكتاب قبل الجدول، والمشترك (رجال، بنين) يبقى للرجال، واسم القاعة أو القسم «(نساء)» وحده لا يكفي. الرد يتبع كتابه. التراجع: 2026-12-28_v791a_down.sql
create or replace function private.wq_women(p_subj text, p_body text) returns boolean language sql immutable set search_path to 'pg_catalog' as $$
  with t as (select regexp_replace(coalesce(p_subj, ''), '\s+', ' ', 'g') s, regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g') b),
  x as (select s, b, regexp_replace(b, 'م?\s*اسم (الشيخ|المحاضر|الواعظ).*$', '') i from t)
  select (s ~ '(للنساء|مصل(ى|ي|يات) النساء)' or i ~ '(للنساء|مصل(ى|ي|يات) النساء)') and (s || ' ' || b) !~ '(رجال|للبنين|بنين)' from x $$;
revoke all on function private.wq_women(text, text) from public, anon, authenticated;
alter table public.watheqa_docs add column if not exists aud text;
create or replace function private.wq_aud_set() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare p text;
begin
  if new.parent is not null then select aud into p from public.watheqa_docs where id = new.parent; new.aud := p;
  else new.aud := case when private.wq_women(new.subj, new.body) then 'w' end; end if;
  return new; end $$;
create or replace function private.wq_aud_kids() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
begin update public.watheqa_docs set aud = new.aud where parent = new.id and aud is distinct from new.aud; return null; end $$;
revoke all on function private.wq_aud_set(), private.wq_aud_kids() from public, anon, authenticated;
update public.watheqa_docs set aud = 'w' where parent is null and aud is null and private.wq_women(subj, body);
update public.watheqa_docs c set aud = 'w' from public.watheqa_docs p where c.parent = p.id and p.aud = 'w' and c.aud is null;
drop trigger if exists zz_wq_aud on public.watheqa_docs;
create trigger zz_wq_aud before insert or update of subj, body, parent on public.watheqa_docs for each row execute function private.wq_aud_set();
drop trigger if exists zz_wq_aud_kids on public.watheqa_docs;
create trigger zz_wq_aud_kids after update of aud, subj, body, parent on public.watheqa_docs for each row when (old.aud is distinct from new.aud) execute function private.wq_aud_kids();
-- القراءة وحدها: قسم الجاليات نساء يرى ما علامته w. الكتابة والحذف بشرط القسم كما كانت
alter policy dept_jl on public.watheqa_docs using (((dept = (select public.cur_dept())) or (aud = 'w' and dept = 'com_m' and (select public.cur_dept()) = 'com_w')) and ((select public.dept_ok((select public.cur_dept()))) or current_user = 'jl_portal'::name));
