-- تراجع v780b (بعد تراجع v780c)
do $do$ declare d text := pg_get_functiondef('public.source_conflicts()'::regprocedure); a text := $a$  union all select 'permit_act', 'تصريح يختلف عن نشاطه في المحاضر أو الوقت', y.dept, y.no, concat_ws('، ', case when y.bl then 'المحاضر في التصريح ' || y.s || '، وفي النشاط ' || y.l end, case when y.bt then 'الوقت في التصريح ' || y.pt0 || '، وفي النشاط ' || y.at0 end, case when y.nt then 'التصريح بلا وقت، وفي النشاط ' || y.at0 end), 'قرار بشري: راجع كتاب الموافقة، ثم صحّح التصريح أو النشاط', 'permits', y.id::text
    from (select z.*, coalesce(z.l, '') <> '' and not exists (select 1 from unnest(regexp_split_to_array(z.l, '\s*/\s*')) q where private.kh_like(q, z.s) or strpos(public.norm_ar(z.s), split_part(public.norm_ar(q), ' ', 1) || ' ' || split_part(public.norm_ar(q), ' ', 2)) > 0) bl,
            (z.pp is not null or z.pt ~ '[0-9]') and (z.ap is not null or z.at ~ '[0-9]') and z.pp is distinct from z.ap and not (z.pp is not null and strpos(z.at, z.pp) > 0) bt, z.pp is null and z.pt !~ '[0-9]' and (z.ap is not null or z.at ~ '[0-9]') nt
          from (select w.*, substring(w.pt from '(?:صلاه|بعد) (?:ال)?(فجر|ظهر|عصر|مغرب|عشاء|جمعه)') pp, substring(w.at from '(?:صلاه|بعد) (?:ال)?(فجر|ظهر|عصر|مغرب|عشاء|جمعه)') ap
                from (select p.id, p.dept, p.no, p.data->>'sheikh' s, p.ad->>'lect' l, coalesce(p.data->>'time', '') pt0, coalesce(p.ad->>'time', '') at0, public.norm_ar(coalesce(p.data->>'time', '')) pt, public.norm_ar(coalesce(p.ad->>'time', '')) at from lp p where p.ad->>'status' = 'مجدول') w) z) y where y.bl or y.bt or y.nt
  union all select 'act_hall', $a$; b text := $b$  union all select 'act_hall', $b$;
begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v780b down: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, b); end $do$;
