-- JL-HALLS (جواب يوسف 2026-11-29 على السؤال 9): «إذا إفطار صائم قديم خلاص تجاهله، هذا مكتوب مسجد وليس قاعة».
-- قاعدة عامة: كتاب حجز مُرسل لمسجد لا لقاعة («حجز مسجد…/جامع…» في الموضوع، ولم تُذكر قاعة معروفة)، وتاريخه قد مضى،
-- يُسجَّل في المراجعة «متجاهَل» بسببه، بلا حجز وبلا حذف. «حجز مسرح/صالة المسجد الكبير» لا يدخل (القاعة هي المحجوزة).
-- «مضى»: آخر تاريخ مذكور في الكتاب قبل اليوم، وإن لم يُذكر تاريخ فتاريخ الكتاب + 90 يومًا قبل اليوم.
-- إضافي: دالة جديدة، وفرع جديد في wq_hall_sync بالاستبدال النصي (يفشل إن لم يجد الموضع). التراجع: 2026-11-29_wq_halls_mosque.rollback.sql

create or replace function public.wq_hall_mosque_past(p_subj text, p_body text, p_doc_date text, p jsonb)
returns boolean language sql stable set search_path to 'public' as $$
  select coalesce(p_subj, '') ~ 'حجز\s+(ال)?(مسجد|جامع)'
     and p->>'hall' is null
     and coalesce((select max(x) from unnest(wq_hall_days(coalesce(p_body, ''), p_doc_date)) x),
                  to_date(p_doc_date, 'DD/MM/YYYY') + 90) < current_date
$$;

do $m$
declare f text := pg_get_functiondef('public.wq_hall_sync'::regproc);
  o text := E'    else perform wq_hall_review_set(d.id, p->>''reason'', p); res := ''review''; end if;\n    st := ''مبدئي'';';
  n text := E'    elsif wq_hall_mosque_past(d.subj, d.body, d.doc_date, p) then\n'
         || E'      insert into watheqa_hall_review(doc_id, no, subj, reason, parsed, conflict_ids, dismissed)\n'
         || E'      values (d.id, d.no, d.subj, ''متجاهَل: حجز مسجد لا قاعة، وتاريخه مضى'', p, ''{}'', true)\n'
         || E'      on conflict (doc_id) do update set reason = excluded.reason, parsed = excluded.parsed, dismissed = true, updated_at = now();\n'
         || E'      return ''ignored'';\n'
         || o;
begin
  if position('wq_hall_mosque_past' in f) > 0 then return; end if;
  if position(o in f) = 0 then raise exception 'wq_hall_sync: موضع الفرع غير موجود'; end if;
  execute replace(f, o, n);
end $m$;

-- selftest الحالات: مسجد قديم يُتجاهل، ومسرح المسجد الكبير لا، ومسجد بتاريخ قادم لا
create or replace function public.wq_hall_mosque_selftest() returns text language plpgsql set search_path to 'public' as $$
begin
  if not wq_hall_mosque_past('طلب حجز مسجد (سيد يوسف الرفاعي) لإقامة نشاط افطار الصائم للجاليات', 'خلال شهر رمضان', '19/01/2026', '{"ok":false}') then return 'fail 1 (مسجد قديم)'; end if;
  if wq_hall_mosque_past('طلب الموافقة على تصريح حجز مسرح المسجد الكبير', '', '19/01/2026', '{"ok":false}') then return 'fail 2 (مسرح المسجد الكبير)'; end if;
  if wq_hall_mosque_past('طلب حجز مسجد الفاروق', '', to_char(current_date, 'DD/MM/YYYY'), '{"ok":false}') then return 'fail 3 (مسجد بتاريخ لم يمض)'; end if;
  return 'ok';
end $$;

-- تطبيق القاعدة على الموجود (2601-4883 وأي مثله)
select wq_hall_sync(w.id) from watheqa_docs w where w.dir = 'out' and coalesce(w.subj, '') ~ 'حجز\s+(ال)?(مسجد|جامع)';
