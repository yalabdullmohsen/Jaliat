-- 2026-12-10 (v223، JL-ACT-VIEWS): عرض الأنشطة بحسب حالتها المشتقة، والفصل بين «انتهى موعده» و«نُفّذ فعليًا» و«أُلغي».
-- قرار المالك: لا تُخفى المنتهية نهائيًا؛ القوائم تعرض الحالية والقادمة افتراضيًا مع فلاتر (الحالية، القادمة، المنتهية، الملغاة والمؤجلة)،
-- والتقويم يُبقي المنتهية في أيامها بتمييز بصري، وانتهاء الموعد ليس دليل تنفيذ.
-- 1) act_group: الحالة المشتقة (act_effective_status / effAct) ← مجموعة العرض now/next/past/off. نفس الجدول في JS: actGroup (src/modules/add219.js) وPC.grp (portal-cal.js).
-- 2) act_exec: تأكيد التنفيذ من مصادر حقيقية فقط (تحقق إمام عبر التصريح held، وتسجيل درس مكتمل في البوابة). لا استنتاج من التاريخ.
--    جدول attendance غير داخل: ميزة الحضور أُزيلت (add15.js) وصلاحية القراءة مسحوبة منه، فيفشل الاستدعاء بصلاحيات الموظف.
--    SECURITY INVOKER: يقرأ بصلاحيات المستدعي وسياسات RLS نفسها، فلا يكشف للموظف ما لا يقرؤه أصلًا. مسحوبة من anon وpublic.
-- 3) portal_me: يضيف لكل نشاط grp وexec، ويضيف acts_off (أنشطة الجالية الملغاة، حتى 100، للشيخ أنشطته فقط) لفلتر «الملغاة والمؤجلة».
-- 4) portal_me_calendar: يضيف grp وexec لكل نشاط.
-- لا تعديل لبيانات acts، ولا لصلاحيات الدوال القائمة (CREATE OR REPLACE يحفظ المنح).

-- ======================= التطبيق =======================

create or replace function public.act_group(p_status text)
returns text language sql immutable set search_path = public as $$
  select case when p_status in ('جارٍ', 'ينتهي قريباً', 'بلا تاريخ') then 'now'
              when p_status = 'قادم' then 'next'
              when p_status in ('منتهٍ', 'مكتمل') then 'past'
              when p_status in ('ملغى', 'مؤجل') then 'off'
              else 'now' end $$;
revoke execute on function public.act_group(text) from public, anon, authenticated;

create or replace function public.act_exec(p_ids text[] default null)
returns jsonb language sql stable security invoker set search_path = public as $$
  with ev as (
    select p.act_id id, c.day, 'checkin' src from permit_checkins c join permits p on p.id = c.permit_id
      where c.held and p.act_id is not null and (p_ids is null or p.act_id = any(p_ids))
    union all
    select r.act_id, coalesce((r.recorded_at at time zone 'Asia/Kuwait')::date, r.fri), 'rec' from sermon_recs r
      where r.kind = 'lesson' and r.act_id is not null and (r.status = 'done' or coalesce(r.secs, 0) > 0) and (p_ids is null or r.act_id = any(p_ids)))
  select coalesce(jsonb_object_agg(id, jsonb_build_object('n', n, 'last', last, 'src', src)), '{}'::jsonb)
  from (select id, count(distinct day)::int n, max(day) last, jsonb_agg(distinct src) src from ev where day is not null group by id) s $$;
revoke execute on function public.act_exec(text[]) from public, anon;
grant execute on function public.act_exec(text[]) to authenticated;

CREATE OR REPLACE FUNCTION public.portal_me(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r jsonb := public.jlp_portal_me(p_s); ids text[]; ex jsonb; c text; rl text; nm text;
begin
  if jsonb_typeof(r) = 'object' then
    r := r || jsonb_build_object('dept', public.jl_acc_dept(p_s));
    if jsonb_typeof(r->'acts') = 'array' then
      select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(r->'acts') x;
      c := r->>'comm'; rl := r#>>'{me,role}'; nm := r#>>'{me,name}';
      if not coalesce((r->>'rec_only')::boolean, false) and c is not null then
        r := r || jsonb_build_object('acts_off', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'type', a.data->>'type', 'title', a.data->>'title',
            'mosque', coalesce((select m->>'name' from refs rr, jsonb_array_elements(rr.data->'list') m where rr.id = public.jl_ref('mosques') and m->>'id' = a.data->>'mosque' limit 1), a.data->>'mosRaw', ''),
            'days', a.data->'days', 'daily', a.data->'daily', 'time', a.data->>'time', 'lect', a.data->>'lect', 'doc', a.data->>'doc',
            'end', nullif(public.act_effective(a.data, a.dept)->>'end', ''), 'status', 'ملغى', 'grp', 'off') order by a.o), '[]')
          from (select x.*, row_number() over (order by x.data->>'end' desc nulls last, x.id) o from acts x
                where x.data->>'status' = 'ملغى' and x.data->>'comm' in (c, public.pa_family(c))
                  and (rl is distinct from 'شيخ' or public.pa_lect_match(x.data->>'lect', nm))) a where a.o <= 100));
      end if;
      ex := public.act_exec(ids);
      r := jsonb_set(r, '{acts}', (select coalesce(jsonb_agg(x || jsonb_build_object('grp', public.act_group(x->>'status'), 'exec', ex->(x->>'id')) order by o), '[]')
                                   from jsonb_array_elements(r->'acts') with ordinality t(x, o)));
    end if;
  end if;
  return r;
end $function$;

CREATE OR REPLACE FUNCTION public.portal_me_calendar(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a portal_accounts := pa_acc_nr(p_s); me jsonb := portal_me(p_s); ids text[]; ex jsonb;
begin
  select coalesce(array_agg(x->>'id'), '{}') into ids from jsonb_array_elements(coalesce(me->'acts', '[]')) x;
  ex := public.act_exec(ids);
  return jsonb_build_object('ok', true, 'acts', (select coalesce(jsonb_agg(jsonb_build_object('id', ac.id, 'n', ac.data->>'n', 'type', ac.data->>'type', 'title', ac.data->>'title',
      'mosque', coalesce(mm.m->>'name', ac.data->>'mosRaw', ''), 'area', mm.m->>'area', 'gov', coalesce(nullif(mm.m->>'gov', ''), ac.data->>'gov'),
      'days', ac.data->'days', 'daily', ac.data->'daily', 'time', ac.data->>'time', 'lect', ac.data->>'lect',
      'start', nullif(ef.e->>'start', ''), 'end', nullif(ef.e->>'end', ''), 'status', ef.e->>'status', 'doc', ac.data->>'doc',
      'grp', public.act_group(ef.e->>'status'), 'exec', ex->ac.id) order by ef.e->>'start', ac.id), '[]')
    from acts ac cross join lateral (select public.act_effective(ac.data, ac.dept) e) ef
    left join lateral (select x m from refs r, jsonb_array_elements(r.data->'list') x where r.id = public.jl_ref('mosques') and x->>'id' = ac.data->>'mosque' limit 1) mm on true
    where ac.id = any(ids)));
end $function$;

-- ======================= الاختبار =======================
-- يُشغَّل يدويًا عبر execute_sql؛ ينتهي دائمًا بـ raise exception فيُلغى كل شيء (لا أثر).
/*
do $t$
declare r jsonb; k text; n int;
begin
  -- منطق المجموعات
  if public.act_group('جارٍ') <> 'now' or public.act_group('ينتهي قريباً') <> 'now' or public.act_group('بلا تاريخ') <> 'now'
     or public.act_group('قادم') <> 'next' or public.act_group('منتهٍ') <> 'past' or public.act_group('مكتمل') <> 'past'
     or public.act_group('ملغى') <> 'off' or public.act_group('مؤجل') <> 'off' then raise exception 'FAIL act_group'; end if;
  -- مصدر حقيقي: تحقق إمام على تصريح نشاط اصطناعي
  insert into acts(id, data, dept) values ('__t_av1', '{"n":0,"comm":"__test__","start":"2026-01-01","end":"2026-02-01","days":[0]}', 'com_m');
  insert into permits(id, no, code, data, act_id, until, dept) values ('00000000-0000-0000-0000-0000000000a1', '__T-AV', 'ZZZZ', '{}', '__t_av1', '2026-02-01', 'com_m');
  insert into permit_checkins(permit_id, day, held, dept) values ('00000000-0000-0000-0000-0000000000a1', '2026-01-04', true, 'com_m'), ('00000000-0000-0000-0000-0000000000a1', '2026-01-11', false, 'com_m');
  r := public.act_exec(array['__t_av1', '__none']);
  if (r->'__t_av1'->>'n')::int <> 1 or r ? '__none' then raise exception 'FAIL act_exec %', r; end if;
  -- موظف حقيقي (claims) يرى المصدر عبر RLS، وauthenticated بلا هوية لا يرى شيئًا
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from profiles where active and dept in ('com_m','all') and role in ('admin','editor') limit 1), 'role', 'authenticated')::text, true);
  set local role authenticated; r := public.act_exec(array['__t_av1']); reset role;
  if (r->'__t_av1'->>'n')::int <> 1 then raise exception 'FAIL staff %', r; end if;
  -- تقليد الأدوار: anon لا ينفّذ، والموظف ينفّذ بسياساته (invoker)
  set local role anon;
  begin perform public.act_exec(null); raise exception 'FAIL anon executed'; exception when insufficient_privilege then null; end;
  reset role;
  begin set local role authenticated; perform public.act_group('x'); raise exception 'FAIL act_group public'; exception when insufficient_privilege then null; end;
  reset role;
  -- جلسة بوابة لمنسق: portal_me وportal_me_calendar يضيفان grp المطابقة لـ act_group وacts_off
  -- (نُفّذ في 10/12/2026: ROLLBACK_OK acts=6 off=0 cal=6، وللموظف n=1 من checkin)
  raise exception 'ROLLBACK_OK';
end $t$;
*/

-- ======================= التراجع =======================
/*
CREATE OR REPLACE FUNCTION public.portal_me(p_s text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r jsonb := public.jlp_portal_me(p_s);
begin if jsonb_typeof(r) = 'object' then r := r || jsonb_build_object('dept', public.jl_acc_dept(p_s)); end if; return r; end $function$;

-- portal_me_calendar: نص v219 كما في docs/migrations/2026-12-10_act_effective.sql (القسم «1) تقويم البوابة»).

drop function if exists public.act_exec(text[]);
drop function if exists public.act_group(text);
*/
