-- v402 (أمر يوسف 16/12/2026): «كل شيء مترابط، والتعديل واحد يسري في كل مكان».
-- المصدر الواحد: النشاط (acts) وموافقته ومسجده ومنسقه في refs. أي تعديل فيها ينتقل وحده إلى التصاريح السارية والحجوزات، ومنها إلى البوابة وصفحة التحقق.
-- خارج ذلك: المال والآيبان والأشهر المقفلة. لا إصدار ولا إلغاء تلقائي لأي تصريح. التصريح المنتهي أو الملغى يبقى كما صدر.
create table if not exists public.link_changes (id bigint generated always as identity primary key, at timestamptz not null default now(), by uuid default auth.uid(), dept text not null,
  src text not null, src_id text not null, why text not null, tbl text not null, row_id text not null, label text, before jsonb, after jsonb, err text);
create index if not exists link_changes_row on public.link_changes (tbl, row_id, id desc); create index if not exists link_changes_src on public.link_changes (src, src_id, id desc);
alter table public.link_changes enable row level security;
revoke all on public.link_changes from public, anon, authenticated; grant select on public.link_changes to authenticated;
drop policy if exists link_changes_read on public.link_changes;
create policy link_changes_read on public.link_changes for select to authenticated using ((select my_role()) is not null and dept = any ((select dept_scope())::text[]));

create or replace function private.ref_id(p_dept text, p_k text) returns text language sql immutable set search_path to 'pg_catalog' as $$ select case when p_dept = 'com_m' then p_k else p_dept || ':' || p_k end $$;
create or replace function private.iso_date(p text) returns date language sql immutable set search_path to 'pg_catalog' as $$ select case when p ~ '^\d{4}-\d{2}-\d{2}$' then p::date end $$;
create or replace function private.doc_end(p_dept text, p_no text) returns date language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select max(private.iso_date(x->>'end')) from refs r, jsonb_array_elements(r.data->'list') x where r.id = private.ref_id(p_dept, 'docs') and coalesce(p_no, '') <> '' and x->>'no' = p_no $$;
create or replace function private.mosque_text(p_nm text, p_ar text, p_gv text) returns text language sql immutable set search_path to 'pg_catalog' as $$
  select concat_ws('، ', 'مسجد ' || regexp_replace(btrim(p_nm), '^مسجد\s+', ''), nullif(btrim(p_ar), ''), case when p_ar is distinct from 'شرق' then 'محافظة ' || nullif(btrim(p_gv), '') end) $$;
create or replace function private.mosque_label(p_dept text, p_id text, p_gov text) returns text language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select private.mosque_text(m->>'name', m->>'area', coalesce(nullif(m->>'gov', ''), p_gov)) from refs r, jsonb_array_elements(r.data->'list') m where r.id = private.ref_id(p_dept, 'mosques') and m->>'id' = p_id and coalesce(m->>'name', '') <> '' limit 1 $$;
create or replace function private.days_of(p jsonb) returns jsonb language sql immutable set search_path to 'pg_catalog' as $$
  select case when p->>'daily' = 'true' then '[0,1,2,3,4,5,6]'::jsonb else coalesce((select jsonb_agg(v order by v) from (select distinct (x)::int v from jsonb_array_elements_text(case when jsonb_typeof(p->'days') = 'array' then p->'days' else '[]' end) x where x ~ '^[0-6]$') z), '[]') end $$;
create or replace function private.lect_key(p text) returns text language sql immutable set search_path to 'pg_catalog' as $$ select regexp_replace(translate(regexp_replace(btrim(coalesce(p, '')), '\s+(و|/|-)\s+|-\s+', '/', 'g'), 'أإآةى', 'اااهي'), '\s+', '', 'g') $$;

-- وقت النشاط كما يُكتب في التصريح: صلاة، أو ساعة من وإلى، أو نص حر
create or replace function private.permit_time(p_time text, p_days jsonb, p_old jsonb) returns jsonb language plpgsql immutable set search_path to 'pg_catalog' as $$
declare t text := btrim(coalesce(p_time, '')); dn text[] := array['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت']; dt text; m text[]; s2 text; s1 text; h1 int; h2 int; pr text; o text;
begin
  if jsonb_array_length(p_days) = 7 then dt := 'يوميًا'; elsif jsonb_array_length(p_days) > 0 then select 'كل ' || string_agg(dn[v::int + 1], ' و' order by (v::int + 1) % 7) into dt from jsonb_array_elements_text(p_days) v; end if;
  /* «ثاني جمعة من كل شهر»: تبقى صيغتها ويتغير اليوم وحده */
  if coalesce(p_old->>'rep', 'weekly') <> 'weekly' and split_part(coalesce(p_old->>'time', ''), '،', 1) ~ 'شهر|أسبوع' then o := split_part(p_old->>'time', '،', 1);
    if jsonb_array_length(p_days) = 1 then o := regexp_replace(o, '(ال)?(أحد|اثنين|ثلاثاء|أربعاء|خميس|جمعة|سبت)', dn[(p_days->>0)::int + 1]); end if; dt := o; end if;
  t := regexp_replace(t, '^(كل|يومي)[^،]*،\s*', '');
  pr := substring(t from '^بعد صلاة (?:الفجر|الظهر|العصر|المغرب|العشاء|الجمعة)$');
  m := regexp_match(t, '^من\s+(\d{1,2})(?::(\d{2}))?\s*(ص|م|صباحا|صباحًا|مساء|مساءً|ظهرا|ظهرًا)?\s*(?:إلى|الى)\s+(\d{1,2})(?::(\d{2}))?\s*(ص|م|صباحا|صباحًا|مساء|مساءً|ظهرا|ظهرًا)$');
  if m is not null then s2 := case when m[6] ~ '^ص' then 'ص' else 'م' end; s1 := case when m[3] is null then s2 when m[3] ~ '^ص' then 'ص' else 'م' end; h1 := m[1]::int; h2 := m[4]::int;
    if h1 between 1 and 12 and h2 between 1 and 12 then
      return jsonb_build_object('time_mode', 'clock', 'prayer', '', 't_from', lpad((h1 % 12 + case when s1 = 'م' then 12 else 0 end)::text, 2, '0') || ':' || coalesce(m[2], '00'), 't_to', lpad((h2 % 12 + case when s2 = 'م' then 12 else 0 end)::text, 2, '0') || ':' || coalesce(m[5], '00'),
        'days', p_days, 'time', concat_ws('، ', dt, 'من ' || h1 || ':' || coalesce(m[2], '00') || ' ' || s1 || ' إلى ' || h2 || ':' || coalesce(m[5], '00') || ' ' || s2)); end if; end if;
  return jsonb_build_object('time_mode', coalesce(pr, 'none'), 'prayer', coalesce(pr, ''), 't_from', '', 't_to', '', 'days', p_days, 'time', concat_ws('، ', dt, nullif(t, ''))); end $$;

-- الكتابة الوحيدة على التصريح من الترابط: تسجّل السابق والجديد، ولا توقف تعديل الموظف أبدًا
create or replace function private.permit_put(p public.permits, p_patch jsonb, p_until date, p_src text, p_sid text, p_why text) returns void language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare d jsonb := p.data || p_patch; u date := coalesce(p_until, p.until); b jsonb; a jsonb; f date;
begin
  if u is distinct from p.until then f := private.iso_date(p.data->>'date'); d := d || jsonb_build_object('dur', case when f is not null and coalesce(p.data->>'rep', '') <> 'once' then 'من ' || to_char(f, 'DD/MM/YYYY') || ' إلى ' || to_char(u, 'DD/MM/YYYY') else p.data->>'dur' end); end if;
  select coalesce(jsonb_object_agg(k, p.data->k), '{}'), coalesce(jsonb_object_agg(k, d->k), '{}') into b, a from jsonb_object_keys(d) k where p.data->k is distinct from d->k and k <> 'dur';
  if u is distinct from p.until then b := b || jsonb_build_object('until', p.until); a := a || jsonb_build_object('until', u); end if;
  if a = '{}' then return; end if;
  begin update permits set data = d, until = u where id = p.id;
    insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after) values (p.dept, p_src, p_sid, p_why, 'permits', p.id::text, p.no, b, a);
  exception when others then insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after, err) values (p.dept, p_src, p_sid, p_why, 'permits', p.id::text, p.no, b, a, left(sqlerrm, 200)); end;
end $$;

create or replace function private.act_link_sync() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare o jsonb := old.data; w jsonb := new.data; td date := (now() at time zone 'Asia/Kuwait')::date; n int; p permits; x jsonb; u date; od jsonb := private.days_of(old.data); nd jsonb := private.days_of(new.data); oe date; ne date; de date; lb text; ref text := private.ref_id(new.dept, 'docs'); dc text;
begin
  if coalesce(current_setting('enjaz.link_back', true), '') = '1' or o is not distinct from w then return null; end if;
  select count(*) into n from permits where act_id = new.id and not coalesce(revoked, false) and until >= td;
  if n > 0 then
    if o->>'mosque' is distinct from w->>'mosque' or o->>'gov' is distinct from w->>'gov' then lb := private.mosque_label(new.dept, w->>'mosque', w->>'gov'); end if;
    if o->>'doc' is distinct from w->>'doc' or o->>'end' is distinct from w->>'end' then de := private.doc_end(new.dept, w->>'doc'); oe := least(private.iso_date(o->>'end'), private.doc_end(new.dept, o->>'doc')); ne := least(private.iso_date(w->>'end'), de); end if;
    for p in select * from permits where act_id = new.id and not coalesce(revoked, false) and until >= td for update loop
      x := '{}'; u := null;
      if o->>'lect' is distinct from w->>'lect' and btrim(coalesce(w->>'lect', '')) <> '' and (n = 1 or private.lect_key(p.data->>'sheikh') = private.lect_key(o->>'lect')) then x := x || jsonb_build_object('sheikh', regexp_replace(btrim(w->>'lect'), '\s+/\s+', ' و ', 'g')); end if;
      if lb is not null then x := x || jsonb_build_object('mosque', lb); end if;
      /* نشاط له أكثر من تصريح: يتبع التعديل التصريح الذي كان على الوقت السابق نفسه */
      if (od <> nd or btrim(coalesce(o->>'time', '')) is distinct from btrim(coalesce(w->>'time', ''))) and (n = 1 or private.days_of(p.data) = od and (p.data->>'prayer' = o->>'time' or right(p.data->>'time', length(btrim(o->>'time'))) = btrim(o->>'time'))) then x := x || private.permit_time(w->>'time', nd, p.data); end if;
      if o->>'comm' is distinct from w->>'comm' and coalesce(w->>'comm', '') <> '' then x := x || jsonb_build_object('comm', w->>'comm', 'coord', null); end if;
      if o->>'lang' is distinct from w->>'lang' and coalesce(w->>'lang', '') <> '' then x := x || jsonb_build_object('lang', w->>'lang'); end if;
      if o->>'title' is distinct from w->>'title' and coalesce(w->>'title', '') <> '' then x := x || jsonb_build_object('topic', w->>'title'); end if;
      if o->>'type' is distinct from w->>'type' and coalesce(w->>'type', '') <> '' then x := x || jsonb_build_object('kind', w->>'type') || case when coalesce(w->>'title', '') in ('', o->>'type') then jsonb_build_object('topic', w->>'type') else '{}' end; end if;
      if ne is not null and (p.until = oe or p.until > ne) then u := ne; if de is null or u > de then u := least(u, (coalesce(private.iso_date(p.data->>'date'), td) + interval '6 months')::date); end if; end if;
      if (o->>'doc' is distinct from w->>'doc' or u is not null) and de is not null and coalesce(p.data->>'note', '') ~ '^موافقة \S+ سارية حتى \S+$' then x := x || jsonb_build_object('note', 'موافقة ' || (w->>'doc') || ' سارية حتى ' || to_char(de, 'DD/MM/YYYY')); end if;
      perform private.permit_put(p, x, u, 'acts', new.id, 'تعديل النشاط ' || coalesce(w->>'n', ''));
    end loop;
  end if;
  /* الموافقة التي صارت كل أنشطتها لمنسق واحد تُنسب إليه */
  if o->>'comm' is distinct from w->>'comm' and coalesce(w->>'doc', '') <> '' and coalesce(w->>'comm', '') <> '' and coalesce(current_setting('enjaz.link_ref', true), '') <> '1' then
    select d->>'comm' into dc from refs r, jsonb_array_elements(r.data->'list') d where r.id = ref and d->>'no' = w->>'doc' limit 1;
    if dc is distinct from w->>'comm' and dc in (o->>'comm', nullif(pa_family(w->>'comm'), '')) and not exists (select 1 from acts a where a.dept = new.dept and a.data->>'doc' = w->>'doc' and coalesce(a.data->>'status', '') <> 'ملغى' and a.data->>'comm' is distinct from w->>'comm') then
      update refs set data = jsonb_set(data, '{list}', (select jsonb_agg(case when d->>'no' = w->>'doc' then d || jsonb_build_object('comm', w->>'comm') else d end order by i) from jsonb_array_elements(data->'list') with ordinality t(d, i))) where id = ref;
      insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after) values (new.dept, 'acts', new.id, 'تعديل النشاط ' || coalesce(w->>'n', ''), 'docs', w->>'doc', w->>'doc', jsonb_build_object('comm', dc), jsonb_build_object('comm', w->>'comm')); end if; end if;
  return null; end $$;
drop trigger if exists t_acts_link on public.acts;
create trigger t_acts_link after update of data on public.acts for each row execute function private.act_link_sync();

-- المنسق الأول لكل جالية: الاختيار نفسه في jl_permit_fill_links
create or replace function private.coord_of(p jsonb) returns table(comm text, name text, phone text) language sql immutable set search_path to 'pg_catalog' as $$
  select distinct on (x->>'comm') x->>'comm', x->>'name', x->>'phone' from jsonb_array_elements(case when jsonb_typeof(p->'list') = 'array' then p->'list' else '[]' end) with ordinality t(x, i)
   where coalesce(x->>'status', '') <> 'سابق' and coalesce(x->>'name', '') <> '' and coalesce(x->>'phone', '') <> '' and coalesce(x->>'comm', '') <> '' order by x->>'comm', (x->>'role' = 'منسق') desc nulls last, i $$;

create or replace function private.ref_link_sync() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare k text := split_part(new.id, ':', case when position(':' in new.id) > 0 then 2 else 1 end); dp text := case when position(':' in new.id) > 0 then split_part(new.id, ':', 1) else 'com_m' end; td date := (now() at time zone 'Asia/Kuwait')::date; r record; p permits; a text; keep text := coalesce(current_setting('enjaz.bulk', true), ''); why text;
begin
  if new.data->'list' is not distinct from old.data->'list' or k not in ('docs', 'mosques', 'coords') then return null; end if;
  perform set_config('enjaz.bulk', '1', true); perform set_config('enjaz.link_ref', '1', true);
  if k = 'docs' then
    for r in with q as (select x->>'no' no, max(private.iso_date(x->>'end')) e, min(x->>'comm') c, count(distinct x->>'comm') kc from jsonb_array_elements(old.data->'list') x group by 1), z as (select x->>'no' no, max(private.iso_date(x->>'end')) e, min(x->>'comm') c, count(distinct x->>'comm') kc from jsonb_array_elements(new.data->'list') x group by 1)
        select z.no, q.e oe, z.e ne, q.c oc, z.c nc, q.kc = 1 and z.kc = 1 one from z join q using (no) where coalesce(z.no, '') <> '' and (z.e is distinct from q.e or z.c is distinct from q.c) loop
      why := 'تعديل الموافقة ' || r.no;
      if r.ne is not null and r.ne is distinct from r.oe then
        for a in select id from acts where dept = dp and data->>'doc' = r.no loop
          for p in select * from permits where act_id = a and not coalesce(revoked, false) and until >= td and (until = r.oe or until > r.ne) for update loop
            perform private.permit_put(p, case when coalesce(p.data->>'note', '') ~ '^موافقة \S+ سارية حتى \S+$' then jsonb_build_object('note', 'موافقة ' || r.no || ' سارية حتى ' || to_char(r.ne, 'DD/MM/YYYY')) else '{}' end, r.ne, 'docs', r.no, why); end loop; end loop;
        with u as (update acts set data = data || jsonb_build_object('end', r.ne::text) where dept = dp and data->>'doc' = r.no and r.oe is not null and data->>'end' = r.oe::text returning id, data->>'n' n)
          insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after) select dp, 'docs', r.no, why, 'acts', u.id, u.n, jsonb_build_object('end', r.oe), jsonb_build_object('end', r.ne) from u; end if;
      if r.one and coalesce(r.nc, '') <> '' and coalesce(r.oc, '') <> '' and r.nc <> r.oc then
        with u as (update acts set data = data || jsonb_build_object('comm', r.nc) where dept = dp and data->>'doc' = r.no and data->>'comm' = r.oc returning id, data->>'n' n)
          insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after) select dp, 'docs', r.no, why, 'acts', u.id, u.n, jsonb_build_object('comm', r.oc), jsonb_build_object('comm', r.nc) from u; end if;
    end loop;
  elsif k = 'mosques' then
    for r in select z->>'id' id, z->>'name' nm, q->>'gov' og, z->>'gov' ng from jsonb_array_elements(new.data->'list') z join jsonb_array_elements(old.data->'list') q on q->>'id' = z->>'id' where coalesce(z->>'name', '') <> '' and (z->>'name' is distinct from q->>'name' or z->>'area' is distinct from q->>'area' or z->>'gov' is distinct from q->>'gov') loop
      if r.ng is distinct from r.og and coalesce(r.ng, '') <> '' then update acts set data = data || jsonb_build_object('gov', r.ng) where dept = dp and data->>'mosque' = r.id and data->>'gov' is distinct from r.ng; end if;
      for p in select pm.* from permits pm join acts ac on ac.id = pm.act_id where ac.dept = dp and ac.data->>'mosque' = r.id and not coalesce(pm.revoked, false) and pm.until >= td for update of pm loop
        perform private.permit_put(p, jsonb_build_object('mosque', private.mosque_label(dp, r.id, r.ng)), null, 'mosques', r.id, 'تعديل المسجد ' || r.nm); end loop; end loop;
  else
    for r in select z.*, q.name o_name, q.phone o_phone from private.coord_of(new.data) z left join private.coord_of(old.data) q on q.comm = z.comm where z.name is distinct from q.name or z.phone is distinct from q.phone loop
      for p in select * from permits where dept = dp and data->>'comm' = r.comm and not coalesce(revoked, false) and until >= td and (coalesce(data->'coord'->>'phone', '') in ('', coalesce(r.o_phone, '')) or data->'coord'->>'name' = r.o_name) for update loop
        perform private.permit_put(p, jsonb_build_object('coord', jsonb_build_object('name', r.name, 'phone', r.phone, 'comm', r.comm, 'src', 'سجل المنسقين')), null, 'coords', r.comm, 'تعديل المنسق ' || r.name); end loop;
      with u as (update bookings b set data = b.data || jsonb_build_object('coord', r.name, 'phone', r.phone), updated_at = now() where b.dept = dp and b.data->>'comm' = r.comm and b.day >= td and (b.data->>'coord' is distinct from r.name or b.data->>'phone' is distinct from r.phone) returning b.id, b.data->>'title' t)
        insert into link_changes(dept, src, src_id, why, tbl, row_id, label, after) select dp, 'coords', r.comm, 'تعديل المنسق ' || r.name, 'bookings', u.id::text, u.t, jsonb_build_object('coord', r.name, 'phone', r.phone) from u; end loop;
  end if;
  perform set_config('enjaz.bulk', keep, true); perform set_config('enjaz.link_ref', '', true); return null; end $$;
drop trigger if exists t_refs_link on public.refs;
create trigger t_refs_link after update of data on public.refs for each row execute function private.ref_link_sync();

-- تعديل التصريح نفسه (رئيس القسم أو المدير) يرجع إلى نشاطه إن كان تصريحه الوحيد
create or replace function private.permit_link_back() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare x jsonb := '{}'; a acts; mid text; gv text; k int; td date := (now() at time zone 'Asia/Kuwait')::date; t text;
begin
  if pg_trigger_depth() > 1 or auth.uid() is null or coalesce(new.act_id, '') = '' or coalesce(new.revoked, false) or new.data is not distinct from old.data then return null; end if;
  select * into a from acts where id = new.act_id for update; if not found then return null; end if;
  if (select count(*) from permits where act_id = new.act_id and not coalesce(revoked, false) and until >= td) <> 1 then return null; end if;
  if private.lect_key(new.data->>'sheikh') <> private.lect_key(old.data->>'sheikh') and btrim(coalesce(new.data->>'sheikh', '')) <> '' then x := x || jsonb_build_object('lect', regexp_replace(btrim(new.data->>'sheikh'), '\s+(و|-)\s+', ' / ', 'g')); end if;
  if private.days_of(new.data) <> private.days_of(old.data) and private.days_of(new.data) <> '[]' then x := x || jsonb_build_object('days', private.days_of(new.data), 'daily', jsonb_array_length(private.days_of(new.data)) = 7); end if;
  t := coalesce(nullif(new.data->>'prayer', ''), regexp_replace(coalesce(new.data->>'time', ''), '^[^،]*،\s*', ''));
  if (new.data->>'prayer', new.data->>'t_from', new.data->>'t_to') is distinct from (old.data->>'prayer', old.data->>'t_from', old.data->>'t_to') and t <> '' then x := x || jsonb_build_object('time', t); end if;
  if new.data->>'mosque' is distinct from old.data->>'mosque' then
    select min(m->>'id'), min(m->>'gov'), count(*) into mid, gv, k from refs r, jsonb_array_elements(r.data->'list') m where r.id = private.ref_id(new.dept, 'mosques') and (private.mosque_text(m->>'name', m->>'area', m->>'gov') = new.data->>'mosque' or 'مسجد ' || (m->>'name') || '، ' || (m->>'area') = new.data->>'mosque');
    if k = 1 then x := x || jsonb_build_object('mosque', mid, 'gov', coalesce(nullif(gv, ''), a.data->>'gov')); end if; end if;
  if x = '{}' or a.data @> x then return null; end if;
  perform set_config('enjaz.link_back', '1', true); update acts set data = data || x where id = a.id; perform set_config('enjaz.link_back', '', true);
  insert into link_changes(dept, src, src_id, why, tbl, row_id, label, before, after) select new.dept, 'permits', new.id::text, 'تعديل التصريح ' || coalesce(new.no, ''), 'acts', a.id, a.data->>'n', (select jsonb_object_agg(q, a.data->q) from jsonb_object_keys(x) q), x;
  return null; end $$;
drop trigger if exists t_permits_link on public.permits;
create trigger t_permits_link after update of data on public.permits for each row execute function private.permit_link_back();

do $$ declare f regprocedure; begin for f in select p.oid from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname in ('ref_id','iso_date','doc_end','mosque_text','mosque_label','days_of','lect_key','permit_time','permit_put','act_link_sync','coord_of','ref_link_sync','permit_link_back') loop execute format('revoke all on function %s from public, anon, authenticated', f); end loop; end $$;
-- الحجز يعرف جاليته ومنسقه من كتابه: هاتف المنسق في الكتاب، أو اسمه الثلاثي كاملًا، ولمنسق واحد فقط. الغامض يبقى للموظف
create or replace function private.letter_comm(p_dept text, p_nos jsonb) returns text language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  with w as (select translate(string_agg(concat_ws(' ', x.subj, x.body, x.att_text::text), ' '), 'أإآةى', 'اااهي') t from watheqa_docs x where x.dept = p_dept and jsonb_typeof(p_nos) = 'array' and p_nos ? x.no),
  c as (select distinct x->>'comm' comm, (x->>'phone' ~ '^[0-9]{8}$' and w.t ~ ('(^|[^0-9])(965)?' || (x->>'phone') || '([^0-9]|$)')) ph, (array_length(string_to_array(btrim(x->>'name'), ' '), 1) >= 3 and position(translate(btrim(x->>'name'), 'أإآةى', 'اااهي') in w.t) > 0) nm
        from w, refs r, jsonb_array_elements(r.data->'list') x where r.id = private.ref_id(p_dept, 'coords') and coalesce(x->>'status', '') <> 'سابق' and coalesce(x->>'comm', '') <> '')
  select case when count(distinct comm) filter (where ph) = 1 then min(comm) filter (where ph) when count(distinct comm) filter (where ph) = 0 and count(distinct comm) filter (where nm) = 1 then min(comm) filter (where nm) end from c $$;
create or replace function private.booking_link() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare c text := nullif(btrim(coalesce(new.data->>'comm', '')), ''); g record;
begin
  if c is null and coalesce(new.data->>'src', '') = 'watheqa' and (tg_op = 'INSERT' or new.data->'watheqa_docs' is distinct from old.data->'watheqa_docs' or old.data->>'comm' is null) then
    c := private.letter_comm(new.dept, new.data->'watheqa_docs'); if c is not null then new.data := new.data || jsonb_build_object('comm', c, 'comm_src', 'كتاب الحجز'); end if; end if;
  if c is not null and (tg_op = 'INSERT' or old.data->>'comm' is distinct from c) then
    select z.* into g from refs r, private.coord_of(r.data) z where r.id = private.ref_id(new.dept, 'coords') and z.comm = c;
    if found and (tg_op = 'UPDATE' and old.data->>'comm' is not null or coalesce(new.data->>'coord', '') = '') then new.data := new.data || jsonb_build_object('coord', g.name, 'phone', case when coalesce(new.data->>'phone', '') = '' or tg_op = 'UPDATE' then g.phone else new.data->>'phone' end); end if; end if;
  return new; end $$;
revoke all on function private.letter_comm(text, jsonb), private.booking_link() from public, anon, authenticated;
drop trigger if exists t_bookings_link on public.bookings; create trigger t_bookings_link before insert or update of data on public.bookings for each row execute function private.booking_link();
