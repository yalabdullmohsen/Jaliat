-- v820a (أمر يوسف 29/12/2026: ما وافقت عليه الجهة يصدر وحده بلا تدخل): موافقة الجهة المكتوبة في تأشيرة على كتابنا تصدر كما يصدر الرد، ولا تنتظر رجوع الكتاب (2612-2281).
-- يصدر وحده ما كان كل ما كتبته الجهة فيه عبارات موافقة كاملة معروفة (قائمة سماح)، وكتبه غير موظفي القسم قبل رجوع الكتاب إلينا. وأي كلمة أخرى (مسجد بعينه، «لديه»، تعديل، رفض) تبقيه للموظف كما كان.
-- ومعه في كتب الرد: «نفيدكم علمًا بموافقة الإدارة على تجديد» و«ونعتذر عن عدم الموافقة على مسجد كذا» (2611-1957)، والمسجد بعد «اللغة العربية» في الجدول
create or replace function private.wq_note_clear(p_actions text) returns boolean language sql stable security definer set search_path to 'pg_catalog', 'public' as $function$
  with n as (select z.i, min(z.i) filter (where z.back) over () fb, z.own, z.note, btrim(regexp_replace(public.wqx_norm(z.note), '[^ء-ي0-9]+', ' ', 'g')) t from private.wq_notes(p_actions) z),
  c as (select n.i, n.fb, n.t ~ '(^| )(و?لا ?مانع|تمت? الموافقه|(نفيدكم|نحيطكم|بفيدكم)( علما)? بالموافقه)' ok,
      n.t ~ ('^((' || 'و?(نفيدكم |نحيطكم |بفيدكم )?(علما )?(بانه )?لا ?مانع( لدينا)?( من)?( اقامه| تجديد| التجديد)?( (الدرس|الدروس|النشاط|الطلب)( الدينيه| الديني)?)?( المذكوره?)?( لمده (6|سته) اشهر)?'
        || '|(تمت? الموافقه|(نفيدكم|نحيطكم|بفيدكم)( علما)? بالموافقه)( علي( اقامه| تجديد)? (الدرس|الدروس|النشاط|الطلب)( المذكوره?)?)?( لمده (6|سته) اشهر)?'
        || '|(و|اذ |حيث )?(لا ?يوجد|لعدم وجود|عدم وجود) (اي )?تعارض( مع (اي )?(نشاط|جهه) اخري?)?'
        || '|و?تم (ال)?(تسجيل|ادخال|حفظ|ابلاغ|تبليغ)( (الدروس|الدرس|النشاط|الامام|الاامام|الطلب))?|للاطلاع|للحفظ|لعمل اللازم)( |$))+$') known
    from n where not n.own and n.note <> '')
  -- موظفو القسم في مسار الكتاب قبل خروجه أو بعد رجوعه ليسوا الجهة
  select coalesce(bool_or(c.ok and (c.fb is null or c.i <= c.fb)) and bool_and(c.known), false)
    -- مسار بلا فواصل لا يُعرف كاتب كل تأشيرة فيه: للموظف
    and (select count(*) from private.wq_notes(p_actions)) = (select count(*) from regexp_split_to_table(p_actions, '\|') h where h ~ '20[0-9]{2}/[0-9]{2}/[0-9]{2} [0-9]{2}:')
    and not exists (select 1 from public.profiles u, private.wq_notes(p_actions) z, regexp_split_to_table(regexp_replace(regexp_replace(public.wqx_norm(p_actions), '\s+', ' ', 'g'), '(^| )عبد (?=[ء-ي])', '\1عبد', 'g'), ' ?\| ?') h,
        lateral (select regexp_split_to_array(regexp_replace(public.wqx_norm(btrim(coalesce(to_jsonb(u)->>'name', ''))), '(^| )عبد (?=[ء-ي])', '\1عبد', 'g'), '\s+') a) q
      where not z.own and z.note <> '' and cardinality(q.a) >= 2 and strpos(h, regexp_replace(regexp_replace(public.wqx_norm(z.note), '\s+', ' ', 'g'), '(^| )عبد (?=[ء-ي])', '\1عبد', 'g')) > 0
        and h ~ ('^(قيد المعالجه|جديد|مكتمل) ' || q.a[1] || ' ') and strpos(split_part(h, ' 20', 1) || ' ', ' ' || q.a[cardinality(q.a)] || ' ') > 0) from c $function$;
revoke all on function private.wq_note_clear(text) from public, anon, authenticated;

do $do$ declare d text; f regprocedure; r record; begin
  for r in select * from (values
    ('wq_note_reply', $x$ from private.wq_notes(p.actions) n having bool_or(n.back);$x$, $x$ from private.wq_notes(p.actions) n;$x$),
    ('wq_clauses', $x$|(?<!لم )(?<!لم ت)(?<!لم ي)(?<!ا)(?:و)?تمت? الموافق$x$, $x$|(?:نفيدكم|نحيطكم)(?: علما)? (?:بموافقه الاداره|بالموافقه) علي (?:اقامه|تجديد|الطلب)|(?<!لم )(?<!لم ت)(?<!لم ي)(?<!ا)(?:و)?تمت? الموافق$x$),
    ('wq_clauses', $x$ and prev = 'x') then k := 'text'; end if;$x$, $x$ and prev = 'x') then k := 'text'; end if;
    if k = 'no' and c ~ '^(?:و|ف)?نعتذر عن$' and substr(n, b[j + 1], 12) ~ '^عدم الموافق' then k := 'text'; end if;$x$),
    ('pa_row_read', $x$|الكريم|الشريف|علميه)'$x$, $x$|الكريم|الشريف|علميه|العربيه)'$x$),
    ('permit_auto_reply', $x$». اقرأها ثم أصدر'; end if;$x$, $x$». اقرأها ثم أصدر'; if private.wq_note_clear(l.actions) then ov0 := null; end if; end if;$x$),
    ('permit_auto_reply', $x$case when w.id = l.id then ov0 else q->>'why' end$x$, $x$case when w.id = l.id then coalesce(ov0, q->>'why') else q->>'why' end$x$)) v(fn, a, b) loop
    select p.oid::regprocedure into strict f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = r.fn;
    d := pg_get_functiondef(f); if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'v820a: % ليست كما هو متوقع', r.fn; end if;
    execute replace(d, r.a, r.b); end loop; end $do$;
