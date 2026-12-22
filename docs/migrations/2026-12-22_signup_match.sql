-- مطابقة طلبات الحسابات بسجلاتنا (بلاغ يوسف 22/12/2026): حساب «تسجيل الخطب والدروس» كان يُكتب له «غير مسجل عندنا» دون بحث.
-- name_same: تسامح في المسافات والهمزات و«ال» وحرف أو حرفين في الأسماء الطويلة، ولا يكفي لقب (شيخ، سيد) ولا اسم أول مشترك وحده.
create or replace function private.name_toks(t text) returns text[] language sql immutable set search_path to 'pg_catalog', 'public' as $f$
  with k as (select array(select case when length(x) > 4 and x ~ '^ال' then substr(x, 3) else x end from regexp_split_to_table(regexp_replace(regexp_replace(translate(coalesce(public.norm_ar(t), ''), 'فڤؤئء', 'وووي'), '[^ء-يa-z0-9 ]', ' ', 'g'), '(^|\s)(عبد|ابو|ابي)\s+', '\1\2', 'g'), '\s+') x where x <> '') a),
  r as (select array(select x from k, unnest(a) x where x not in ('شيخ', 'سيد', 'الشيخ', 'السيد', 'استاذ', 'دكتور', 'داعيه', 'حافظ')) b, a from k)
  select case when cardinality(b) > 0 then b else a end from r $f$;

-- كم كلمة من الأول لها نظير في الثاني، ولو كُتبت هناك كلمتين (بدرالتجربة، بدر التجربة)
create or replace function private.name_hits(x text[], y text[]) returns int language sql immutable set search_path to 'pg_catalog', 'extensions' as $f$
  with q as (select w from unnest(y) w union select y[i] || s || y[i + 1] from generate_subscripts(y, 1) i, unnest(array['', 'ال']) s where i < cardinality(y))
  select count(distinct p)::int from unnest(x) p where exists (select 1 from q where p = w or least(length(p), length(w)) >= 5 and levenshtein(left(p, 60), left(w, 60)) <= case when least(length(p), length(w)) >= 7 and p !~ '^عبد' then 2 else 1 end) $f$;

create or replace function private.name_same(a text, b text) returns boolean language sql immutable set search_path to 'pg_catalog', 'public', 'extensions' as $f$
  with k as (select private.name_toks(a) x, private.name_toks(b) y), j as (select x, y, array_to_string(x, '') jx, array_to_string(y, '') jy, greatest(private.name_hits(x, y), private.name_hits(y, x)) n from k)
  select coalesce(cardinality(x) > 0 and cardinality(y) > 0 and (n >= 2 or n >= least(cardinality(x), cardinality(y)) or least(length(jx), length(jy)) >= 6 and (jx like jy || '%' or jy like jx || '%')
    or least(length(jx), length(jy)) >= 10 and levenshtein(left(jx, 120), left(jy, 120)) <= greatest(length(jx), length(jy)) / 7), false) from j $f$;

-- أين نعرف هذا الهاتف أو هذا الاسم: كشف الخطباء، ثم المنسقون، ثم محاضرو الدروس (بلا هاتف)
create or replace function private.signup_known(g public.portal_signups) returns table(nm text, ph text, cm text, l text, pr int) language sql stable security definer set search_path to 'pg_catalog', 'public' as $f$
  select k.data->>v.n, right(pa_digits(k.data->>v.p), 8), k.data->>'comm', v.l || ' في مسجد ' || concat_ws('، ', regexp_replace(coalesce(k.data->>'mosque', ''), '^مسجد\s+', ''), nullif(k.data->>'area', '')), 1
    from public.khatibs k, (values ('pri', 'pph', 'الخطيب الأساسي'), ('bak', 'bph', 'الخطيب الاحتياط')) v(n, p, l) where k.dept = g.dept and coalesce(k.data->>v.n, '') <> ''
  union all select x->>'name', right(pa_digits(x->>'phone'), 8), x->>'comm', coalesce(nullif(x->>'role', ''), 'منسق') || ' في سجل المنسقين', 2
    from public.refs r, jsonb_array_elements(r.data->'list') x where r.id = private.ref_id(g.dept, 'coords') and coalesce(x->>'name', '') <> '' and coalesce(x->>'status', '') <> 'سابق'
  union all select distinct a.data->>'lect', '', a.data->>'comm', 'محاضر في الأنشطة المسجلة', 3 from public.acts a where a.dept = g.dept and coalesce(a.data->>'lect', '') not in ('') and coalesce(a.data->>'status', '') <> 'ملغى' $f$;

create or replace function private.signup_check_rec(g public.portal_signups) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $f$
declare p text := right(pa_digits(g.phone), 8); r record; f jsonb; why text; latin boolean := coalesce(g.name, '') ~ '[A-Za-z]'; hit boolean; same boolean; cmok boolean; acc text; who text; n int;
begin
  -- بالهاتف أولًا، والأقرب اسمًا ثم الجالية نفسها
  select q.*, private.name_same(q.nm, g.name) s, private.signup_comm_ok(g.comm, q.cm) c into r from private.signup_known(g) q where length(p) = 8 and q.ph = p order by private.name_same(q.nm, g.name) desc, private.signup_comm_ok(g.comm, q.cm) desc, q.pr limit 1;
  hit := found;
  -- ثم بالاسم داخل الجالية نفسها، بشرط أن يكون شخصًا واحدًا
  if not hit and not latin then
    select count(distinct coalesce(nullif(q.ph, ''), array_to_string(private.name_toks(q.nm), ''))) into n from private.signup_known(g) q where q.pr < 3 and private.name_same(q.nm, g.name) and private.signup_comm_ok(g.comm, q.cm);
    select q.*, true s, true c into r from private.signup_known(g) q where private.name_same(q.nm, g.name) and private.signup_comm_ok(g.comm, q.cm) order by q.pr limit 1;
    if not found then
      return jsonb_build_object('ok', false, 'why', 'لم نجد هاتفه ولا اسمه في كشف الخطباء ولا المنسقين ولا محاضري الدروس', 'f', '{"name":{"st":"none"},"phone":{"st":"none"},"comm":{"st":"none"}}'::jsonb); end if;
    if n > 1 then return jsonb_build_object('ok', false, 'why', 'الاسم يشبه أكثر من شخص في سجلاتنا، والهاتف غير مسجل عندنا', 'f', '{"phone":{"st":"none"}}'::jsonb); end if;
  elsif not hit then
    return jsonb_build_object('ok', false, 'why', 'الهاتف غير مسجل عندنا، والاسم مكتوب بالإنجليزية', 'f', '{"phone":{"st":"none"}}'::jsonb); end if;
  same := r.s; cmok := r.c; who := r.nm || '، ' || r.l;
  f := jsonb_build_object(
    'name', case when same then jsonb_strip_nulls(jsonb_build_object('st', 'ok', 'ours', case when btrim(g.name) <> btrim(r.nm) then r.nm end)) else jsonb_build_object('st', case when latin then 'latin' else 'diff' end, 'ours', r.nm) end,
    'phone', case when hit then '{"st":"ok"}'::jsonb when coalesce(r.ph, '') <> '' then jsonb_build_object('st', 'diff', 'ours', r.ph) else '{"st":"none"}' end,
    'comm', case when cmok then '{"st":"ok"}'::jsonb when coalesce(g.comm, '') = '' then jsonb_strip_nulls(jsonb_build_object('st', 'empty', 'ours', nullif(r.cm, ''))) when coalesce(r.cm, '') = '' then '{"st":"none"}' else jsonb_build_object('st', 'diff', 'ours', r.cm) end);
  if hit then select string_agg(distinct a.role, ' و') into acc from public.portal_accounts a where a.active and a.civil not like 'recp:%' and right(pa_digits(a.phone), 8) = p; end if;
  why := case when hit and same and cmok then 'مطابق لسجلاتنا: ' || who when not hit and coalesce(r.ph, '') <> '' then 'الاسم مسجل عندنا (' || who || ')، والهاتف مختلف عن المسجل' when not hit then 'الاسم مسجل عندنا (' || who || ')، ولا هاتف له في سجلاتنا'
    when latin then 'الهاتف مسجل عندنا: ' || who || '، والاسم مكتوب بالإنجليزية' when not same then 'الهاتف مسجل عندنا لاسم آخر: ' || who else 'مسجل عندنا (' || who || ')، والجالية مختلفة' end || case when acc is not null then '. وله حساب ' || acc || ' مفعّل في البوابة' else '' end;
  return jsonb_strip_nulls(jsonb_build_object('ok', false, 'match', case when hit and same and cmok then true end, 'why', why, 'f', f));
end $f$;
revoke all on function private.name_toks(text), private.name_same(text, text), private.name_hits(text[], text[]), private.signup_known(public.portal_signups), private.signup_check_rec(public.portal_signups) from public, anon, authenticated;

do $m$ declare d text := pg_get_functiondef('private.signup_check'::regproc); a text; b text; i int; begin
  if strpos(d, 'signup_check_rec') > 0 then return; end if;
  -- أ) حساب التسجيل يُبحث عنه فعلًا، والنوع الذي لا فحص له لا يُكتب عنه «غير مسجل»
  a := E'\nbegin\n'; i := strpos(d, a); if i = 0 then raise exception 'بداية الدالة'; end if;
  d := left(d, i - 1) || E'\nbegin\n  if g.kind = ''recorder'' then return private.signup_check_rec(g); end if;\n' || substr(d, i + length(a));
  a := $a$'{"name":{"st":"none"},"civil":{"st":"none"},"phone":{"st":"none"},"comm":{"st":"none"}}'::jsonb);$a$; if strpos(d, a) = 0 then raise exception 'النهاية'; end if;
  d := replace(d, a, $a$'{}'::jsonb);$a$);
  -- ب) الأسماء بالمقارنة المتسامحة
  if strpos(d, 'private.name_close(') = 0 then raise exception 'name_close'; end if; d := replace(d, 'private.name_close(', 'private.name_same(');
  a := $a$x->>'comm' = cm and x->>'name' = g.name$a$; if strpos(d, a) = 0 then raise exception 'المنسق 1'; end if; d := replace(d, a, $a$x->>'comm' = cm and private.name_same(x->>'name', g.name)$a$);
  a := $a$coalesce(x->>'status', '') <> 'سابق' and x->>'name' = g.name;$a$; if strpos(d, a) = 0 then raise exception 'المنسق 2'; end if; d := replace(d, a, $a$coalesce(x->>'status', '') <> 'سابق' and private.name_same(x->>'name', g.name);$a$);
  execute d; end $m$;
