-- v839a (أمر يوسف 31/12/2026): التصريح لصاحبه. منسق الكتاب يُعرف من هاتفه أو من اسمه بجوار «منسق» أو من ترويسة جمعيته، ولا يصدر تصريح لجالية غير جالية كتابه
-- وصفة حساب البوابة الجديد تؤخذ من كشف المنسقين، فلا يصير المنسق أو نائبه محاضرًا
create table if not exists private.coord_marks(dept text not null, mark text not null, comm text not null, primary key (dept, mark));
comment on table private.coord_marks is 'علامة في ترويسة طلب الجالية (اسم المركز أو موقعه) تدل على منسقه. تُملأ من القاعدة لا من المستودع';
revoke all on private.coord_marks from public, anon, authenticated;
create or replace function private.letter_coords(p_dept text, p_nos text[]) returns table(no text, cms text[])
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with co as materialized (select distinct e->>'comm' cm, right(regexp_replace(coalesce(e->>'phone', ''), '\D', '', 'g'), 8) ph, string_to_array(public.norm_ar(e->>'name'), ' ') nm
      from public.refs f, jsonb_array_elements(case when jsonb_typeof(f.data->'list') = 'array' then f.data->'list' else '[]' end) e
      where f.dept = p_dept and regexp_replace(f.id, '^.*:', '') = 'coords' and coalesce(e->>'status', '') <> 'سابق' and coalesce(e->>'comm', '') <> ''),
    /* رقم الموافقة قد يكون رقم رد الجهة: يُقرأ كتابنا الذي جاء الرد عليه */
    lk as materialized (select w.no, w.id from public.watheqa_docs w where w.dept = p_dept and w.dir = 'out' and w.no = any(p_nos)
      union select r.no, r.parent from public.watheqa_docs r where r.dept = p_dept and r.dir = 'in' and r.no = any(p_nos) and r.parent is not null),
    tx as materialized (select lk.no, translate(concat_ws(' | ', w.body, w.actions::text, w.att_text), '٠١٢٣٤٥٦٧٨٩', '0123456789') t from lk join public.watheqa_docs w on w.id = lk.id and w.dept = p_dept and w.dir = 'out'),
    /* الاسم بعد كلمة «منسق» وحدها: ما قبلها قد يكون المحاضر. واسم من كلمتين لا يكفي دليلًا */
    sn as materialized (select tx.no, public.norm_ar(translate(m[1], ':()[]{}،,.;؛/\-–—_"«»*؟' || chr(8206) || chr(8207), repeat(' ', 25))) s from tx, regexp_matches(tx.t, 'منسق([^|]{0,90})', 'g') m where strpos(tx.t, 'منسق') > 0),
    h as materialized (select tx.no, co.cm from tx join co on length(co.ph) = 8 and strpos(tx.t, co.ph) > 0 and tx.t ~ ('(^|[^0-9])((00)?965)?' || co.ph || '([^0-9]|$)')
      union select sn.no, co.cm from sn join co on cardinality(co.nm) >= 3 and strpos(' ' || sn.s || ' ', ' ' || array_to_string(co.nm[1:3], ' ') || ' ') > 0
      union select tx.no, k.comm from tx join private.coord_marks k on k.dept = p_dept and strpos(lower(tx.t), lower(k.mark)) > 0),
    /* بلا منسق مقروء: الجالية أو المركز في موضوع الكتاب إن لم يكن له إلا منسق واحد */
    sb as (select lk.no, min(n.name) cm from lk join public.watheqa_docs w on w.id = lk.id and w.dept = p_dept join public.comms_n n on n.dept = p_dept and n.in_ref and length(split_part(n.name_norm, ' - ', 1)) > 3
        and strpos(' ' || public.norm_ar(translate(w.subj, '،,.()', '     ')) || ' ', ' ' || split_part(n.name_norm, ' - ', 1) || ' ') > 0
      where lk.no not in (select h.no from h) group by lk.no having count(distinct n.name) = 1)
  select z.no, array_agg(distinct z.cm) from (select * from h union all select * from sb) z group by z.no $f$;
revoke all on function private.letter_coords(text, text[]) from public, anon, authenticated;
-- النشاط المجدول: منسقه غير منسق كتابه، أو بلا منسق وله تصريح ساري فلا يراه أحد
create or replace function private.act_coord_diff(p_depts text[]) returns table(dept text, act_id text, n text, lect text, doc text, comm text, book_comm text)
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  with la as materialized (select a.dept dp, a.id, a.data d, substring(a.data->>'doc' from '^\d{4}-\d+') no from public.acts a where a.dept = any(p_depts) and a.data->>'status' = 'مجدول' and a.data->>'doc' ~ '^\d{4}-\d+'),
    bk as materialized (select x.dp, c.no, c.cms from (select la.dp, array_agg(distinct la.no) nos from la group by la.dp) x, private.letter_coords(x.dp, x.nos) c)
  select la.dp, la.id, la.d->>'n', la.d->>'lect', la.d->>'doc', coalesce(nullif(la.d->>'comm', ''), 'بلا منسق'), coalesce(array_to_string(bk.cms, '، '), 'منسقه غير مكتوب') from la left join bk on bk.dp = la.dp and bk.no = la.no
   where case when coalesce(la.d->>'comm', '') = '' then exists (select 1 from public.permits p where p.act_id = la.id and not coalesce(p.revoked, false) and p.until >= (now() at time zone 'Asia/Kuwait')::date) else bk.cms is not null and not (la.d->>'comm' = any(bk.cms)) end
     and la.d->'coord_ok' is distinct from jsonb_build_object('comm', la.d->>'comm', 'doc', la.d->>'doc') $f$;
revoke all on function private.act_coord_diff(text[]) from public, anon, authenticated;
-- جالية الكتاب إن كانت واحدة
create or replace function private.letter_one_comm(p_dept text, p_no text) returns text
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select x.cms[1] from private.letter_coords(p_dept, array[substring(p_no from '^\d{4}-\d+')]) x where cardinality(x.cms) = 1 $f$;
revoke all on function private.letter_one_comm(text, text) from public, anon, authenticated;
-- قبل الإصدار من أي زر أو تلقائيًا (يسبق permit_excluded_guard ويلي jl_permit_fill_links)
create or replace function private.permit_coord_guard() returns trigger
 language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare a public.acts; b text[]; c text; v text[]; x jsonb;
begin
  if coalesce(new.revoked, false) then return new; end if;
  /* التعديل يُفحص حين يعود الملغى ساريًا أو يُربط بنشاط آخر وحدهما */
  if tg_op = 'UPDATE' and not coalesce(old.revoked, false) and new.act_id is not distinct from old.act_id then return new; end if;
  if coalesce(new.act_id, '') <> '' then select * into a from public.acts where id = new.act_id; end if;
  c := coalesce(nullif(new.data->>'comm', ''), nullif(a.data->>'comm', ''));
  select array_agg(distinct q.m) into b from (select substring(u from '^\d{4}-\d+') m from unnest(array[new.data->'book'->>'no', new.data->'book'->>'req', a.data->>'doc']) u) q where q.m is not null;
  if b is null then return new; end if;
  select array_agg(distinct k) into v from private.letter_coords(new.dept, b) l, unnest(l.cms) k;
  if v is null then return new; end if;
  if c is null then
    if cardinality(v) <> 1 then return new; end if;
    new.data := new.data || jsonb_build_object('comm', v[1]);
    select e into x from public.refs r, jsonb_array_elements(r.data->'list') e where r.id = private.ref_id(new.dept, 'coords') and e->>'comm' = v[1] and coalesce(e->>'status', '') <> 'سابق' and coalesce(e->>'phone', '') <> '' order by (e->>'role' = 'منسق') desc nulls last limit 1;
    if x is not null and coalesce(new.data->'coord'->>'phone', '') = '' then new.data := new.data || jsonb_build_object('coord', jsonb_build_object('name', x->>'name', 'phone', x->>'phone', 'comm', v[1], 'src', 'سجل المنسقين')); end if;
    return new; end if;
  if c = any(v) or (a.id is not null and a.data->'coord_ok' is not distinct from jsonb_build_object('comm', c, 'doc', a.data->>'doc')) then return new; end if;
  raise exception 'الكتاب % يخص %، والتصريح مكتوب لـ%. صحّح منسق النشاط، أو أكّد «النقل مقصود» في «تعارض بين السجلات»، ثم أصدر التصريح', array_to_string(b, '، '), array_to_string(v, '، '), c using errcode = '22023';
end $f$;
revoke all on function private.permit_coord_guard() from public, anon, authenticated;
drop trigger if exists permit_coord_guard on public.permits;
create trigger permit_coord_guard before insert or update of revoked, act_id on public.permits for each row execute function private.permit_coord_guard();
-- النشاط الذي يُضاف من كتاب بلا منسق يأخذ منسق كتابه
create or replace function private.act_comm_fill() returns trigger
 language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare c text;
begin
  if coalesce(new.data->>'comm', '') = '' and new.data->>'doc' ~ '^\d{4}-\d+' then c := private.letter_one_comm(new.dept, new.data->>'doc'); if c is not null then new.data := new.data || jsonb_build_object('comm', c); end if; end if;
  return new;
end $f$;
revoke all on function private.act_comm_fill() from public, anon, authenticated;
drop trigger if exists c_act_comm on public.acts;
create trigger c_act_comm before insert on public.acts for each row execute function private.act_comm_fill();
-- صفة الشخص من كشف المنسقين النشط بهاتفه وجاليته، أو جاليته هو إن كان منسقًا لغيرها
create or replace function private.coord_role(p_dept text, p_comm text, p_phone text) returns text
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select case when x->>'role' like 'نائب%' then 'نائب' else 'منسق' end from public.refs r, jsonb_array_elements(r.data->'list') x
   where r.id = private.ref_id(p_dept, 'coords') and x->>'comm' = p_comm and coalesce(x->>'status', '') not in ('سابق', 'موقوف') and length(right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 8)) = 8
     and right(regexp_replace(coalesce(x->>'phone', ''), '\D', '', 'g'), 8) = right(regexp_replace(p_phone, '\D', '', 'g'), 8) order by (x->>'role' like 'نائب%') limit 1 $f$;
create or replace function private.coord_elsewhere(p_dept text, p_comm text, p_phone text) returns text
 language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select min(x->>'comm') from public.refs r, jsonb_array_elements(r.data->'list') x where r.id = private.ref_id(p_dept, 'coords') and x->>'comm' <> p_comm and private.coord_role(p_dept, p_comm, p_phone) is null and private.coord_role(p_dept, x->>'comm', p_phone) is not null $f$;
revoke all on function private.coord_role(text, text, text), private.coord_elsewhere(text, text, text) from public, anon, authenticated;
do $do$ declare d text; f text; begin
  f := 'public.jlm_staff_portal_decide(uuid,boolean,text,text)'; d := pg_get_functiondef(f::regprocedure);
  if d !~ 'coord_elsewhere' then
    perform private.fn_patch(f, $a$and role in ('منسق','نائب')) then raise exception 'لهذا الرقم المدني حساب منسق في الجالية نفسها'; end if;$a$, $b$and role in ('منسق','نائب')) then raise exception 'لهذا الرقم المدني حساب منسق في الجالية نفسها'; end if;
    if private.coord_elsewhere('com_m', cm, g.phone) is not null then raise exception 'صاحب الطلب مسجّل في كشف المنسقين لجالية «%». اخترها ثم وافق', private.coord_elsewhere('com_m', cm, g.phone); end if;
    rl := coalesce(private.coord_role('com_m', cm, g.phone), 'شيخ');$b$);
    perform private.fn_patch(f, $a$g.phone, 'شيخ', g.pin_hash, (select id$a$, $b$g.phone, rl, g.pin_hash, (select id$b$);
    perform private.fn_patch(f, $a$phone = excluded.phone, role = 'شيخ', pin_hash$a$, $b$phone = excluded.phone, role = excluded.role, pin_hash$b$);
  end if;
  f := 'public.portal_auto_decide(uuid)'; d := pg_get_functiondef(f::regprocedure);
  if d !~ 'coord_elsewhere' then
    perform private.fn_patch(f, $a$    rl := 'شيخ'; nm := k.nm;$a$, $b$    if private.coord_elsewhere('com_m', cm, g.phone) is not null or private.coord_role('com_m', cm, g.phone) is not null then return 'مسجّل في كشف المنسقين، يحتاج قرار الموظف'; end if;
    rl := 'شيخ'; nm := k.nm;$b$); end if;
  if pg_get_functiondef('public.jlm_staff_portal_decide(uuid,boolean,text,text)'::regprocedure) !~ 'g\.phone, rl, g\.pin_hash, \(select id' or pg_get_functiondef('public.portal_auto_decide(uuid)'::regprocedure) !~ 'coord_elsewhere' then raise exception 'لم يكتمل v839a'; end if;
end $do$;
