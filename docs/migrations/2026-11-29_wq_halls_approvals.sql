-- JL-HALLS-4 (تصحيح يوسف 2026-11-29): «لا تنظر إلى الطلبات التي أرسلناها، انظر إلى الموافقة… فركز على الموافقات»،
-- و«الحجوزات إذا قديمة، من تاريخ اليوم وقبل، ما لها داعي… حطها من اليوم وقادمًا».
-- 1) الحجز في bookings ينشأ من كتاب الموافقة الوارد فقط (متاح/لا مانع/موافقة…)، ولو منفصلًا؛ القاعة واليوم والوقت من الموافقة أولًا،
--    ثم من طلبها المرتبط لإكمال الناقص فقط. ولا حجز لموعد قبل اليوم بتوقيت الكويت.
-- 2) الطلب الصادر لا يُنشئ حجزًا ولا يحجز القاعة: حجوزاته الآلية المبدئية ← «طلب بلا موافقة» (بلا حذف)، واليدوية لا تُمس.
-- 3) الحجوزات الآلية التي مضى موعدها ← «منتهٍ» (بلا حذف).
-- 4) القيد bookings_no_overlap يعمل على «مبدئي» و«مؤكد» فقط، فلا تحجز «طلب بلا موافقة»/«منتهٍ»/«ملغى» القاعة،
--    والتعارض المعروض للمراجعة يُعدّ بين الحجوزات المؤكدة فقط.
-- النسخة الاحتياطية: jl_halls_bk_20261129 (bookings) وjl_halls_rev_20261129 (المراجعة). التراجع: 2026-11-29_wq_halls_approvals.rollback.sql

create table if not exists public.jl_halls_bk_20261129 as select * from public.bookings;
create table if not exists public.jl_halls_rev_20261129 as select * from public.watheqa_hall_review;
create table if not exists public.jl_halls_fn_20261129 as select 'wq_hall_sync'::text fn, pg_get_functiondef('public.wq_hall_sync'::regproc) def;
alter table public.jl_halls_bk_20261129 enable row level security;
alter table public.jl_halls_rev_20261129 enable row level security;
alter table public.jl_halls_fn_20261129 enable row level security;

alter table public.bookings drop constraint bookings_no_overlap;
alter table public.bookings add constraint bookings_no_overlap exclude using gist
  (hall with =, day with =, tsrange('2000-01-01'::date + t_from, '2000-01-01'::date + t_to) with &&) where (status in ('مبدئي', 'مؤكد'));

create or replace function public.wq_hall_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Kuwait')::date $$;

create or replace function public.wq_hall_sync(p_id text)
returns text language plpgsql security definer set search_path to 'public' as $function$
declare d watheqa_docs; q watheqa_docs; p jsonb; pp jsonb; root text; cls text; rid text; r record; sl jsonb := '[]'; s jsonb;
  conf uuid[] := '{}'; made int := 0; title text; vh text; cand text[]; dys jsonb; t0 date := wq_hall_today(); ex bookings; miss text;
begin
  select * into d from watheqa_docs where id = p_id;
  if not found then return 'skip'; end if;

  -- طلبنا الصادر: لا حجز ولا سؤال؛ فقط يُعاد فحص ردوده (قد يصل الرد قبل الطلب)
  if d.dir is not distinct from 'out' then
    if coalesce(d.subj, '') !~ '(حجز|جدز)' then return 'skip'; end if;
    update watheqa_hall_review set dismissed = true, reason = 'طلب بلا موافقة', updated_at = now() where doc_id = d.id and not dismissed;
    root := coalesce(substring(d.no from '^\d{4}-\d{4}'), d.no);
    for r in select w.id from watheqa_docs w where w.dir is distinct from 'out' and w.id <> d.id
        and (w.parent = d.id or w.no like root || '-%' or root = any(coalesce(w.refs, '{}'))) order by w.no loop
      perform wq_hall_sync(r.id);
    end loop;
    return 'request';
  end if;

  rid := wq_hall_request_of(d.id);
  if rid is null and coalesce(d.subj, '') !~ '(حجز|جدز)' then return 'skip'; end if;
  if rid is not null then select * into q from watheqa_docs where id = rid; end if;
  cls := wq_hall_reply(d.body, d.actions);
  root := coalesce(substring(coalesce(q.no, d.no) from '^\d{4}-\d{4}'), coalesce(q.no, d.no));

  -- ليس موافقة (رفض، تحويل، غير واضح): لا حجز؛ والرفض يلغي ما أنشأته موافقة سابقة لهذا الطلب
  if cls is distinct from 'ok' then
    delete from watheqa_hall_review where doc_id = d.id;
    if cls = 'no' and q.id is not null then
      update bookings set status = 'ملغى', updated_at = now(),
        data = data || jsonb_build_object('watheqa_docs', (select to_jsonb(array(select distinct x from jsonb_array_elements_text(coalesce(data->'watheqa_docs', '[]') || to_jsonb(d.no)) x))), 'reply', d.no, 'reply_state', 'رفض')
       where data->>'src' = 'watheqa' and data->>'watheqa_no' = root and status in ('مبدئي', 'مؤكد');
    end if;
    return coalesce(case cls when 'fwd' then 'forward' when 'no' then 'refused' end, 'skip');
  end if;

  -- موافقة: بياناتها أولًا، ثم الطلب المرتبط لإكمال الناقص
  p := wq_hall_parse(d.subj, d.body, d.doc_date);
  if (p->>'ok')::boolean then sl := p->'slots'; vh := p->>'hall';
  else
    vh := p->>'hall';
    if q.id is not null then
      pp := wq_hall_parse(q.subj, q.body, q.doc_date); vh := coalesce(vh, pp->>'hall');
      pp := wq_hall_slots(q.body, q.doc_date);
      sl := coalesce((select jsonb_agg(x) from jsonb_array_elements(pp->'slots') x
                       where p->'days' is null or (p->'days') @> jsonb_build_array(x->>'day')), '[]');
      if jsonb_array_length(sl) = 0 and p->'days' is not null and jsonb_array_length(wq_hall_times(q.body)) = 1 then
        sl := (select jsonb_agg(jsonb_build_object('day', x, 'from', wq_hall_times(q.body)->0->>'from', 'to', wq_hall_times(q.body)->0->>'to')) from jsonb_array_elements_text(p->'days') x);
      end if;
    end if;
  end if;
  sl := coalesce(sl, '[]');
  dys := coalesce(p->'days', (select jsonb_agg(distinct x->>'day') from jsonb_array_elements(sl) x), case when q.id is not null then wq_hall_parse(q.subj, q.body, q.doc_date)->'days' end);

  -- موعد مضى: لا حجز ولا سؤال
  if coalesce((select max(x::date) from jsonb_array_elements_text(dys) x), to_date(d.doc_date, 'DD/MM/YYYY') + 90) < t0 then
    delete from watheqa_hall_review where doc_id = d.id;
    if q.id is not null then update watheqa_hall_review set dismissed = true, reason = 'موعد مضى', updated_at = now() where doc_id = q.id and not dismissed; end if;
    return 'past';
  end if;
  sl := coalesce((select jsonb_agg(x) from jsonb_array_elements(sl) x where (x->>'day')::date >= t0), '[]');
  dys := (select jsonb_agg(x) from jsonb_array_elements_text(dys) x where x::date >= t0);

  if vh is null or jsonb_array_length(sl) = 0 or (dys is not null and jsonb_array_length(sl) < jsonb_array_length(dys)) then
    miss := concat_ws('، ', case when vh is null then 'القاعة' end, case when dys is null then 'التاريخ' end,
      case when jsonb_array_length(sl) = 0 or (dys is not null and jsonb_array_length(sl) < jsonb_array_length(dys)) then 'الوقت' end);
    cand := case when q.id is null then wq_hall_candidates(d.id) else '{}' end;
    perform wq_hall_review_set(d.id, 'موافقة' || coalesce(' على الطلب ' || q.no, '') || ' وينقصها ' || miss
      || case when cardinality(cand) > 0 then '؛ طلبها المحتمل ' || array_to_string(cand, ' أو ') || ' (لم يُربط)' else '' end,
      jsonb_build_object('hall', vh, 'days', dys, 'request', q.no, 'candidates', to_jsonb(cand)));
    if q.id is not null then update watheqa_hall_review set dismissed = true, reason = 'السؤال على الموافقة ' || d.no, updated_at = now() where doc_id = q.id; end if;
    return 'review';
  end if;

  title := left(btrim(regexp_replace(coalesce(q.subj, d.subj), '^\s*(الرد على\s+)?(طلب\s+)?(الموافق[ةه] على\s+)?(تصريح\s+)?', '')), 120);
  for s in select x from jsonb_array_elements(sl) x loop
    begin
      select * into ex from bookings where data->>'src' = 'watheqa' and data->>'watheqa_no' = root and bookings.hall = vh and day = (s->>'day')::date order by created_at limit 1;
      if found then
        if ex.status <> 'ملغى' then
          update bookings set status = 'مؤكد', t_from = (s->>'from')::time, t_to = (s->>'to')::time, updated_at = now(),
            data = data || jsonb_build_object('watheqa_docs', (select to_jsonb(array(select distinct x from jsonb_array_elements_text(coalesce(data->'watheqa_docs', '[]') || to_jsonb(d.no)) x))), 'reply', d.no, 'reply_state', 'موافقة')
           where id = ex.id;
        end if;
      else
        insert into bookings(hall, day, t_from, t_to, status, data, created_by)
        values (vh, (s->>'day')::date, (s->>'from')::time, (s->>'to')::time, 'مؤكد',
          jsonb_build_object('title', title, 'type', 'أخرى', 'src', 'watheqa', 'watheqa_no', root, 'watheqa_id', coalesce(q.id, d.id),
            'watheqa_docs', to_jsonb(array_remove(array[q.no, d.no], null)), 'reply', d.no, 'reply_state', 'موافقة',
            'notes', 'سُجّل تلقائيًا من موافقة وثيقة ' || d.no), null);
        made := made + 1;
      end if;
    exception when exclusion_violation then
      conf := conf || array(select b.id from bookings b where b.hall = vh and b.day = (s->>'day')::date and b.status = 'مؤكد'
        and tsrange('2000-01-01'::date + b.t_from, '2000-01-01'::date + b.t_to) && tsrange('2000-01-01'::date + (s->>'from')::time, '2000-01-01'::date + (s->>'to')::time));
      if cardinality(conf) = 0 then
        perform wq_hall_review_set(d.id, 'موافقة لم تُسجَّل: القاعة عليها حجز يدوي مبدئي في الوقت نفسه', jsonb_build_object('hall', vh, 'slots', sl));
        return 'review';
      end if;
    end;
  end loop;
  if cardinality(conf) > 0 then perform wq_hall_review_set(d.id, 'تعارض مع حجز مؤكد قائم (لم يُكتب فوقه)', jsonb_build_object('hall', vh, 'slots', sl), conf); return 'conflict'; end if;
  delete from watheqa_hall_review where doc_id = d.id;
  if q.id is not null then update watheqa_hall_review set dismissed = true, reason = 'حُسم بالموافقة ' || d.no, updated_at = now() where doc_id = q.id; end if;
  return case when made > 0 then 'booked' else 'confirmed' end;
end $function$;

-- إعادة التعبئة بلا إشعارات
select set_config('jl.halls_backfill', '1', true);
update public.bookings set status = 'منتهٍ', updated_at = now(), data = data || jsonb_build_object('prev_status', status)
 where data->>'src' = 'watheqa' and status in ('مبدئي', 'مؤكد') and day < public.wq_hall_today() and coalesce(data->>'reply_state', '') = 'موافقة';
update public.bookings set status = 'طلب بلا موافقة', updated_at = now(), data = data || jsonb_build_object('prev_status', status)
 where data->>'src' = 'watheqa' and status in ('مبدئي', 'مؤكد') and coalesce(data->>'reply_state', '') <> 'موافقة';
update public.bookings set status = 'منتهٍ', updated_at = now(), data = data || jsonb_build_object('prev_status', status)
 where data->>'src' = 'watheqa' and status = 'مؤكد' and day < public.wq_hall_today();
select public.wq_hall_sync(w.id) from public.watheqa_docs w where w.dir = 'out' and coalesce(w.subj, '') ~ '(حجز|جدز)' order by w.no;
select public.wq_hall_sync(w.id) from public.watheqa_docs w where w.dir is distinct from 'out' order by w.no;
