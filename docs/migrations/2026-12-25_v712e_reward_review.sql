-- v712e (أمر المالك 25/12/2026): المكافآت قبل يناير 2027. توصية لكل خطبة من التسجيل والتكليف، ومراجعة جماعية لما يختاره الموظف، بلا اعتماد مالي آلي.
-- طُبّق على الإنتاج جزأين: v712e_reward_review_1 (القراءة) ثم v712e_reward_review_2 (التأكيد والشرط والقرار).

-- الأشهر تبدأ بالنظام من يناير 2027 (قرار المالك)؛ كان الحد ديسمبر 2026
create or replace function public.reward_first_live_month() returns text language sql immutable set search_path to 'pg_catalog' as $$ select '2027-01'::text $$;

create or replace function private.fs_name(p text) returns text language sql immutable set search_path to 'pg_catalog' as $$
  select nullif(btrim(regexp_replace(translate(regexp_replace(coalesce(p, ''), '[ًٌٍَُِّْٰـ]', '', 'g'), 'أإآٱىة', 'اااايه'), '^\s*(الشيخ|شيخ|الاستاذ|الدكتور|د\.|ا\.)\s+|\s+', ' ', 'g')), '') $$;

create or replace function private.reward_rows(p_month text, p_dept text) returns table(fri date, kh_id text, mosque text, comm text, plan text, plan_name text, plan_pid text, plan_src text,
  who text, name text, pid text, rec_n int, rec_id uuid, secs int, state text, why text[], saved jsonb)
language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  with d as (select (public.reward_clock() at time zone 'Asia/Kuwait')::date t, (p_month || '-01')::date m0),
  f as (select g::date fri from d, generate_series(d.m0, d.m0 + interval '1 month' - interval '1 day', interval '1 day') g where extract(dow from g) = 5),
  k as (select f.fri, h.id, h.data x, coalesce(h.data ->> 'pid', '') pid, coalesce(h.data ->> 'bid', '') bid from f, public.khatibs h where h.dept = p_dept),
  p as (select k.*, w.sub_name, coalesce(w.sub_cid, '') sub_cid, t.name tname, coalesce(t.cid, '') tcid,
          case when w.id is not null or t.id is not null then 'other' else 'pri' end plan
        from k left join public.khatib_swaps w on w.fri = k.fri and w.kh_id = k.id and w.dept = p_dept
          left join lateral (select z.* from public.khatib_temp z where z.kh_id = k.id and k.fri between z.d_from and z.d_to order by z.d_from desc limit 1) t on w.id is null),
  r as (select s.id, s.fri, s.kh_id, coalesce(s.secs, 0) secs, s.khatib, coalesce(s.proof ->> 'civil', '') civil,
          ((s.proof ? 'ref' or s.proof ? 'check') and coalesce(s.proof -> 'ref_dec' ->> 'ok', '') <> 'true') chk
        from public.sermon_recs s, d where s.dept = p_dept and s.kind = 'sermon' and s.fri >= d.m0 and s.fri < d.m0 + interval '1 month' and s.kh_id is not null
          and coalesce(s.path, '') <> '' and not s.proof ? 'withdrawn' and coalesce(s.proof -> 'ref_dec' ->> 'ok', '') <> 'false' and coalesce((s.proof ->> 'bytes')::numeric, 0) > 0),
  -- كل متحدث في تسجيلات المسجد لذلك اليوم، وأطول تسجيل له
  sp as (select r.fri, r.kh_id, r.civil, max(r.khatib) khatib, max(r.secs) secs, (array_agg(r.id order by r.chk, r.secs desc))[1] id, bool_and(r.chk) chk from r group by 1, 2, 3),
  s1 as (select sp.fri, sp.kh_id, count(*)::int n from sp group by 1, 2),
  q as (select p.*, coalesce(s1.n, 0) n, sp.id rec_id, sp.secs, sp.chk, sp.civil, sp.khatib,
          case when sp.id is null then null when p.plan = 'other' and sp.civil <> '' and sp.civil in (p.sub_cid, p.tcid) then 'other' when sp.civil <> '' and sp.civil = p.pid then 'pri' when sp.civil <> '' and sp.civil = p.bid then 'bak'
               when p.plan = 'other' and private.fs_name(sp.khatib) = private.fs_name(coalesce(p.sub_name, p.tname)) then 'other' when private.fs_name(sp.khatib) = private.fs_name(p.x ->> 'pri') then 'pri' when private.fs_name(sp.khatib) = private.fs_name(p.x ->> 'bak') then 'bak' end spk
        from p left join s1 on s1.fri = p.fri and s1.kh_id = p.id left join sp on sp.fri = p.fri and sp.kh_id = p.id and s1.n = 1),
  e as (select q.*, coalesce(q.spk, case when q.rec_id is null then q.plan end) w from q),
  g as (select e.*, case e.w when 'pri' then e.x ->> 'pri' when 'bak' then e.x ->> 'bak' when 'other' then coalesce(e.sub_name, e.tname) end nm,
          case e.w when 'pri' then e.pid when 'bak' then e.bid when 'other' then coalesce(nullif(e.sub_cid, ''), nullif(e.tcid, ''), nullif(e.civil, ''), '') end pd from e),
  h as (select g.*, b.cid bcid, case when b.cid is not null then public.reward_iban_issue(b.iban) end bw,
          count(*) filter (where g.pd ~ '^\d{12}$' and g.rec_id is not null) over (partition by g.fri, g.pd) same from g left join public.khatib_bank b on b.cid = g.pd and b.dept = p_dept),
  z as (select h.*, array_remove(array[
      case when h.n = 0 then 'لا تسجيل صوتي لهذه الجمعة' end, case when h.n > 1 then 'تسجيلان لشخصين مختلفين في المسجد نفسه' end,
      case when h.rec_id is not null and h.spk is null then 'المسجِّل ليس الأساسي ولا الاحتياط ولا بديلًا معتمدًا: ' || coalesce(h.khatib, '') end,
      case when h.rec_id is not null and h.plan = 'other' and h.spk in ('pri', 'bak') then 'المعتمد للجمعة بديل، ومن خطب فعلًا ' || case h.spk when 'pri' then 'الأساسي' else 'الاحتياط' end end,
      case when h.rec_id is not null and h.chk then 'مكان التسجيل يحتاج قرارًا' end,
      case when h.secs < 600 then 'مدة التسجيل أقل من 10 دقائق' when h.secs > 1500 then 'مدة التسجيل أكثر من 25 دقيقة' end,
      case when h.same > 1 and h.rec_id is not null then 'الشخص نفسه مسجَّل في مسجدين في الجمعة نفسها' end,
      case when h.w is not null and h.pd !~ '^\d{12}$' then 'الرقم المدني غير صالح' when h.w is not null and h.bcid is null then 'لا بيانات بنكية للمستحق' when h.bw is not null then 'الآيبان: ' || h.bw end], null) why from h)
  select z.fri, z.id, z.x ->> 'mosque', z.x ->> 'comm', z.plan, case z.plan when 'pri' then z.x ->> 'pri' else coalesce(z.sub_name, z.tname) end, case z.plan when 'pri' then z.pid else coalesce(nullif(z.sub_cid, ''), z.tcid) end,
    case when z.sub_name is not null then 'استبدال معتمد' when z.tname is not null then 'خطيب مؤقت' else 'الأساسي' end,
    z.w, z.nm, z.pd, z.n, z.rec_id, z.secs, case when z.fri > d.t then 'future' when z.n = 0 then 'norec' when cardinality(z.why) = 0 then 'ready' else 'look' end, z.why,
    case when m.id is not null then jsonb_build_object('who', m.who, 'name', m.name, 'pid', m.pid, 'note', m.note, 'at', m.updated_at, 'by', m.updated_by, 'id', m.id, 'held', coalesce(m.src, '') = 'held', 'done', coalesce(m.src, '') not in ('swap', 'temp', 'auto', 'khatib', 'held')) end
  from z cross join d left join public.sermons m on m.fri = z.fri and m.kh_id = z.id order by z.fri, (z.x ->> 'n')::int nulls last $$;

-- ما يراه الموظف: التوصية وسببها لكل خطبة، ولا يُكتب شيء
create or replace function public.reward_review(p_month text) returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $$
declare d text := public.cur_dept_strict();
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') or d is distinct from 'com_m' or not public.dept_ok(d) then raise exception 'مراجعة الخطب لموظفي قسم الجاليات' using errcode = '42501'; end if;
  if p_month is null or p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'شهر غير صالح' using errcode = '22023'; end if;
  return jsonb_build_object('month', p_month, 'live', p_month >= public.reward_first_live_month(), 'locked', coalesce(public.reward_month_locked(p_month, d), false),
    'rows', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from private.reward_rows(p_month, d) r));
end $$;

-- تأكيد جماعي لما اختاره الموظف صراحة. الاسم والرقم المدني من سجلاتنا لا من المتصفح، ومن عدّله زميل بعد العرض لا يُكتب فوقه.
-- p_items: [{fri, kh_id, who: pri|bak|other|none, seen: وقت آخر تعديل رآه أو null, why: سبب إن لم يوجد تسجيل}]
create or replace function public.reward_mark_batch(p_month text, p_items jsonb) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare d text := public.cur_dept_strict(); i jsonb; r record; o jsonb := '[]'; ok_n int := 0; nm text; pd text; w text; rs text; e text; nt text; k public.khatibs; sr text; hd int := 0;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') or d is distinct from 'com_m' or not public.dept_ok(d) or not public.perm_area_can('sermons', 'add') or not public.perm_area_can('sermons', 'edit') then raise exception 'لا تملك صلاحية تسجيل الخطب' using errcode = '42501'; end if;
  if p_month is null or p_month < public.reward_first_live_month() then raise exception 'تسجيل الخطب بالنظام من يناير 2027' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 500 then raise exception 'اختر من 1 إلى 500 خطبة' using errcode = '22023'; end if;
  if public.reward_month_locked(p_month, d) then raise exception 'شهر % معتمد ومقفل', p_month using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('reward_mark:' || d || ':' || p_month));   -- تأكيدان في اللحظة نفسها يمران بالتتابع
  create temp table if not exists _rw on commit drop as select * from private.reward_rows(p_month, d) with no data; delete from _rw; insert into _rw select * from private.reward_rows(p_month, d);
  for i in select x from jsonb_array_elements(p_items) x loop
    e := null; w := i ->> 'who'; rs := btrim(coalesce(i ->> 'why', '')); nt := '';
    select * into r from _rw z where z.fri::text = i ->> 'fri' and z.kh_id = i ->> 'kh_id';
    if not found then e := 'الخطبة غير موجودة في هذا الشهر';
    elsif r.state = 'future' then e := 'الجمعة لم تحن بعد';
    elsif w is null or w not in ('pri', 'bak', 'other', 'none') then e := 'حدّد من ألقى الخطبة';
    elsif (r.saved ->> 'at') is distinct from (i ->> 'seen') then e := 'عدّلها زميلك بعد عرضها';
    else
      select * into k from public.khatibs where id = r.kh_id;
      nm := case w when 'pri' then k.data ->> 'pri' when 'bak' then k.data ->> 'bak' when 'other' then case when r.plan = 'other' then r.plan_name end else '' end;
      pd := case w when 'pri' then k.data ->> 'pid' when 'bak' then k.data ->> 'bid' when 'other' then case when r.plan = 'other' then coalesce(nullif(r.plan_pid, ''), case when r.who = 'other' then r.pid end) end else '' end;
      if w <> 'none' and (coalesce(nm, '') = '' or coalesce(pd, '') !~ '^\d{12}$') then e := case when w = 'other' and r.plan <> 'other' then 'لا بديل معتمدًا لهذه الجمعة' else 'الاسم أو الرقم المدني ناقص' end;
      elsif w <> 'none' and (r.rec_id is null or r.who is distinct from w) and length(rs) < 3 then e := 'لا تسجيل يثبتها: اكتب السبب';
      elsif w <> 'none' and exists (select 1 from public.sermons s where s.dept = d and s.fri = r.fri and s.pid = pd and s.kh_id <> r.kh_id and s.who <> 'none' and coalesce(s.src, '') not in ('swap', 'temp', 'auto', 'khatib', 'held')) then e := 'الشخص نفسه مسجَّل في مسجد آخر في هذه الجمعة'; end if;
      nt := left(rs, 280);   -- بلا دليل: الحارس يعلّقها ولا تُحتسب
    end if;
    if e is null then
      begin
        insert into public.sermons(fri, kh_id, who, name, pid, amount, note, src, dept) values (r.fri, r.kh_id, w, nm, pd, case when w = 'none' then 0 else 20 end, nt, null, d)
          on conflict (fri, kh_id) do update set who = excluded.who, name = excluded.name, pid = excluded.pid, amount = excluded.amount, note = excluded.note, src = null
            where sermons.updated_at is not distinct from (i ->> 'seen')::timestamptz returning src into sr;
        if found then ok_n := ok_n + 1; hd := hd + (sr is not distinct from 'held')::int; else e := 'عدّلها زميلك بعد عرضها'; end if;
      exception when others then e := left(sqlerrm, 160); end;
    end if;
    if e is not null then o := o || jsonb_build_object('fri', i ->> 'fri', 'kh_id', i ->> 'kh_id', 'mosque', r.mosque, 'why', e); end if;
  end loop;
  insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (auth.uid(), public.my_role(), 'sermons', d || ':' || p_month, 'mark_batch', jsonb_build_object('asked', jsonb_array_length(p_items), 'saved', ok_n, 'held', hd, 'left', jsonb_array_length(o)));
  return jsonb_build_object('saved', ok_n, 'held', hd, 'left', o);
end $$;

-- قرار المالك 25/12/2026: التسجيل الصوتي شرط لاستحقاق المكافأة من 1/1/2027. ما لا يثبته تسجيل يُحفظ «معلّقًا» (src = held) بسببه المكتوب،
-- ولا يدخل الكشف ولا الإجمالي ولا الاعتماد، من أي شاشة كُتب. لا يخرج من التعليق إلا بوصول التسجيل وتأكيد الموظف، أو بقرار صريح من رئيس القسم أو مدير النظام.
create or replace function private.sermon_evidence_guard() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare t text := regexp_replace(btrim(coalesce(new.note, '')), '^(بلا تسجيل|بخلاف التسجيل|استثناء معتمد|غير مستحقة):\s*', ''); mine boolean; other boolean;
begin
  if auth.uid() is null or new.fri < date '2027-01-01' or coalesce(current_setting('app.sermon_hold', true), '') = 'on' then return new; end if;
  if tg_op = 'UPDATE' and (new.who, new.pid, new.name, new.fri, new.kh_id, coalesce(new.src, ''), coalesce(new.note, '')) is not distinct from (old.who, old.pid, old.name, old.fri, old.kh_id, coalesce(old.src, ''), coalesce(old.note, '')) then return new; end if;
  if new.who = 'none' or coalesce(new.src, '') in ('swap', 'temp', 'auto', 'khatib') then return new; end if;
  -- استثناء اعتُمد لصاحبه نفسه: تصحيح إملاء اسمه لا يلغيه
  if tg_op = 'UPDATE' and old.src is null and old.note like 'استثناء معتمد:%' and new.src is null and (new.who, new.pid, new.fri, new.kh_id) is not distinct from (old.who, old.pid, old.fri, old.kh_id) then new.note := old.note; return new; end if;
  select coalesce(bool_or(coalesce(s.proof ->> 'civil', '') = new.pid or private.fs_name(s.khatib) = private.fs_name(new.name)), false), count(*) > 0 into mine, other
    from public.sermon_recs s where s.kind = 'sermon' and s.fri = new.fri and s.kh_id = new.kh_id and coalesce(s.path, '') <> '' and not s.proof ? 'withdrawn' and coalesce(s.proof -> 'ref_dec' ->> 'ok', '') <> 'false';
  if mine then new.note := t; new.src := null; return new; end if;
  if length(t) < 3 then raise exception 'لا تسجيل صوتي يثبت هذه الخطبة. اكتب السبب لتُحفظ معلّقة' using errcode = '23514', hint = 'enjaz_need_reason'; end if;
  new.src := 'held'; new.note := left(case when other then 'بخلاف التسجيل: ' else 'بلا تسجيل: ' end || t, 300);
  return new;
end $$;
drop trigger if exists sermon_evidence_guard on public.sermons;
create trigger sermon_evidence_guard before insert or update on public.sermons for each row execute function private.sermon_evidence_guard();

-- قرار صريح في خطبة معلّقة: رئيس القسم المعيّن أو مدير النظام وحدهما، بسبب مكتوب. القبول يُدخلها الكشف، والاعتماد المالي خطوة مستقلة بعده
create or replace function public.reward_hold_decide(p_id bigint, p_ok boolean, p_reason text, p_seen timestamptz) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare s public.sermons; o public.sermons; rs text := btrim(coalesce(p_reason, ''));
begin
  select * into s from public.sermons where id = p_id for update;
  if not found or s.dept is distinct from public.cur_dept_strict() then raise exception 'السجل غير متاح' using errcode = 'P0002'; end if;
  if not coalesce(private.injaz_can_officially_approve(s.dept), false) then raise exception 'القرار لرئيس القسم أو مدير النظام' using errcode = '42501'; end if;
  if p_ok is null or length(rs) < 5 then raise exception 'اكتب سبب القرار (5 أحرف على الأقل)' using errcode = '22023'; end if;
  if s.src is distinct from 'held' or s.updated_at is distinct from p_seen then raise exception 'تغيّر السجل بعد عرضه. حدّث الصفحة' using errcode = '40001'; end if;
  o := s; perform set_config('app.sermon_hold', 'on', true);
  if p_ok then update public.sermons set src = null, note = left('استثناء معتمد: ' || rs, 300) where id = p_id returning * into s;
  else update public.sermons set note = left('غير مستحقة: ' || rs, 300) where id = p_id returning * into s; end if;
  perform set_config('app.sermon_hold', '', true);
  insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, old_v, new_v) values (auth.uid(), public.my_role(), 'sermons', p_id::text, case when p_ok then 'hold_accept' else 'hold_reject' end, jsonb_build_object('note', o.note, 'src', o.src), jsonb_build_object('note', s.note, 'src', s.src));
  return to_jsonb(s);
end $$;

-- الكشف: المعلّق خارج الحساب كله، ويُعرض لرئيس القسم مع ما قُبل استثناءً
do $m$ declare f text := pg_get_functiondef('public.reward_sheet_compute(text,text)'::regprocedure); a text := $q$not in ('swap', 'temp', 'auto', 'khatib')$q$; begin
  if (length(f) - length(replace(f, a, ''))) / length(a) <> 6 then raise exception 'reward_sheet_compute: نص غير متوقع'; end if;
  execute replace(f, a, $q$not in ('swap', 'temp', 'auto', 'khatib', 'held')$q$); end $m$;
select private.fn_patch('public.reward_sheet_compute(text,text)'::regprocedure, $q$'total', tot, 'issues', to_jsonb(iss)$q$,
  $q$'total', tot, 'noted', (select coalesce(jsonb_agg(jsonb_build_object('fri', s.fri, 'name', s.name, 'note', s.note, 'held', coalesce(s.src, '') = 'held') order by s.fri), '[]') from public.sermons s where s.dept = p_dept and s.fri >= m0 and s.fri < m1 and s.who <> 'none' and (s.src = 'held' or s.note like 'استثناء معتمد:%')), 'issues', to_jsonb(iss)$q$);

revoke all on function private.reward_rows(text, text), private.fs_name(text), private.sermon_evidence_guard() from public, anon;
revoke all on function public.reward_review(text), public.reward_mark_batch(text, jsonb), public.reward_hold_decide(bigint, boolean, text, timestamptz) from public, anon;
grant execute on function public.reward_review(text), public.reward_mark_batch(text, jsonb), public.reward_hold_decide(bigint, boolean, text, timestamptz) to authenticated;
