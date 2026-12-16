-- قرار يوسف 16/12/2026 (1:59 م): تصحيح مسجد ست خطب من تقرير أكتوبر المستورد، ونقل نشاط وموافقته إلى منسقهما الصحيح.
-- لا حذف، ولا تغيير في المبالغ أو الخطباء. النسخة السابقة في private.backup_fix_20261216.
create table private.backup_fix_20261216 (tbl text not null, id text not null, row_data jsonb not null, at timestamptz not null default now(), primary key (tbl, id));
alter table private.backup_fix_20261216 enable row level security;
revoke all on private.backup_fix_20261216 from public, anon, authenticated;
do $$
declare s0 numeric; s1 numeric; n int; c text; old_c text; i int;
begin
  insert into private.backup_fix_20261216 (tbl, id, row_data) select 'sermons', id::text, to_jsonb(s) from public.sermons s where id between 469 and 474;
  insert into private.backup_fix_20261216 (tbl, id, row_data) select 'acts', id, to_jsonb(a) from public.acts a where id = 'a095';
  insert into private.backup_fix_20261216 (tbl, id, row_data) select 'refs', id, to_jsonb(r) from public.refs r where id = 'docs';
  select sum(amount) into s0 from public.sermons where id between 469 and 474;

  -- 469 و470: المسجد k041 بدل k045. ثم 471 إلى 474: المسجد k045 بدل k027. الخطيب ليس أساسي المسجد فيصير who = other.
  update public.sermons set kh_id = 'k041', who = 'other' where id in (469, 470) and kh_id = 'k045';
  get diagnostics n = row_count; if n <> 2 then raise exception 'k041: %', n; end if;
  update public.sermons set kh_id = 'k045', who = 'other' where id between 471 and 474 and kh_id = 'k027';
  get diagnostics n = row_count; if n <> 4 then raise exception 'k045: %', n; end if;
  select sum(amount) into s1 from public.sermons where id between 469 and 474;
  if s0 is distinct from s1 then raise exception 'تغيّر المبلغ % إلى %', s0, s1; end if;

  -- النشاط a095 وموافقته 2608-2330: إلى جالية المنسق الموقّع على طلب التجديد 2608-2146 (جالية النشاط a172 نفسها).
  select data->>'comm' into c from public.acts where id = 'a172';
  select data->>'comm' into old_c from public.acts where id = 'a095' and data->>'doc' = '2608-2330';
  if c is null or old_c is null or c = old_c then raise exception 'comm'; end if;
  update public.acts set data = jsonb_set(data, '{comm}', to_jsonb(c)) where id = 'a095';
  select count(*), min(ord)::int - 1 into n, i from public.refs r, jsonb_array_elements(r.data->'list') with ordinality e(v, ord) where r.id = 'docs' and v->>'no' = '2608-2330';
  if n <> 1 then raise exception 'doc: %', n; end if;
  update public.refs set data = jsonb_set(data, array['list', i::text, 'comm'], to_jsonb(c)) where id = 'docs' and data->'list'->i->>'comm' = old_c;
  get diagnostics n = row_count; if n <> 1 then raise exception 'doc comm: %', n; end if;
end $$;
