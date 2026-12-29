-- v831a: المحفوظ يطابق المحسوب دائمًا، ولا يُعاد الحساب بلا تغيير، وكل مصدر يتغير يُبطل المحفوظ
create or replace function same() returns boolean language sql as $f$ select not exists ((select * from private.permit_late_replies(array['com_m']) except all select * from private.permit_late_replies_now(array['com_m'])) union all (select * from private.permit_late_replies_now(array['com_m']) except all select * from private.permit_late_replies(array['com_m']))) $f$;
create or replace function fresh() returns boolean language sql as $f$ select exists (select 1 from private.late_replies_memo m where m.dept = 'com_m' and m.fp = private.late_replies_fp('com_m')) $f$;
do $$
declare s text; pid uuid; n int;
begin
  if private.late_replies_keep() < 1 then raise exception 'لم تُحفظ النتيجة أول مرة'; end if;
  if private.late_replies_keep() <> 0 then raise exception 'أُعيد الحساب بلا تغيير'; end if;
  if not fresh() or not same() then raise exception 'المحفوظ لا يطابق المحسوب'; end if;
  -- يُقرأ المحفوظ فعلًا لا المحسوب
  update private.late_replies_memo set rows = jsonb_build_array(jsonb_build_object('dept', 'com_m', 'permit_id', gen_random_uuid(), 'permit_no', 'X', 'reply_no', 'X', 'why', 'اختبار')) where dept = 'com_m';
  select count(*) into n from private.permit_late_replies(array['com_m']) where permit_no = 'X'; if n <> 1 then raise exception 'لم يُقرأ المحفوظ'; end if;
  delete from private.late_replies_memo; if not same() then raise exception 'بلا محفوظ يُحسب مباشرة'; end if;
  foreach s in array array['update permits set data = data || ''{"seen_replies":["Z"]}'' where id = (select id from permits where dept = ''com_m'' limit 1)', 'update permits set revoked = not coalesce(revoked, false) where id = (select id from permits where dept = ''com_m'' order by id desc limit 1)',
      'update watheqa_docs set body = body || '' .'' where id = (select id from watheqa_docs where dept = ''com_m'' and dir = ''out'' limit 1)', 'update watheqa_docs set actions = coalesce(actions, '''') || '' .'' where id = (select id from watheqa_docs where dept = ''com_m'' and dir = ''out'' limit 1)',
      'insert into watheqa_docs(id, no, subj, body, parent, parent_by, dept, dir, kind, doc_date) select ''M'' || gen_random_uuid(), w.no || ''-88'', ''رد'', ''يعتذر عن الموافقة'', w.id, ''thread'', ''com_m'', ''in'', ''موافقة'', to_char(current_date, ''DD/MM/YYYY'') from watheqa_docs w where w.dept = ''com_m'' and w.dir = ''out'' limit 1',
      'update watheqa_docs set att_text = coalesce(att_text, '''') || ''.'' where id = (select id from watheqa_docs where dept = ''com_m'' and dir = ''out'' limit 1)', 'update watheqa_docs set kind = coalesce(kind, '''') || ''.'' where id = (select id from watheqa_docs where dept = ''com_m'' and parent is not null limit 1)',
      'update permits set until = until - 1 where id = (select id from permits where dept = ''com_m'' order by id desc limit 1)', 'insert into requests(id, dept, data) values (gen_random_uuid(), ''com_m'', ''{"kind":"جديد","acts":[]}'')',
      'update refs set data = data || jsonb_build_object(''zz'', gen_random_uuid()) where id ~ ''(^|:)mosques$''',
      'update acts set data = data || ''{"lect":"اسم آخر"}'' where id = (select id from acts where dept = ''com_m'' limit 1)', 'create or replace function private.zz_probe() returns int language sql as ''select 1'''] loop
    perform private.late_replies_keep(); if not fresh() then raise exception 'لم يتجدد قبل: %', s; end if;
    execute s; if fresh() then raise exception 'بقي المحفوظ قديمًا بعد: %', s; end if; if not same() then raise exception 'نتيجة قديمة بعد: %', s; end if;
  end loop;
  if has_table_privilege('authenticated', 'private.late_replies_memo', 'select') or has_function_privilege('authenticated', 'private.permit_late_replies_now(text[])', 'execute') then raise exception 'صلاحية زائدة'; end if;
end $$;
