-- v790a: لا يصدر تصريح تلقائي من رد لم يرجع كتابه رسميًا إلى مرسله. الجسر 3.2.1 يقرأ كل الردود الفرعية، ومنها ما يُكتب ولا يزال يدور داخل الجهة.
-- يظهر «للمراجعة» بسببه، ويُعاد فحصه وحده كل 10 دقائق فيصدر متى رجع، وللموظف المخوّل إصداره بقراره. ما لا مسار له أو لا مرسل يبقى كما كان. التراجع: 2026-12-28_v790a_down.sql
create or replace function private.wq_letter_back(p_actions text) returns boolean language sql immutable set search_path to 'pg_catalog' as $$
  -- الحركات من private.wq_notes نفسها (back = عاد إلى من أرسله). بلا حركات مقروءة: كما كان
  select coalesce(bool_or(back), true) from private.wq_notes(p_actions) $$;
revoke all on function private.wq_letter_back(text) from public, anon, authenticated;
create or replace function private.wq_pending_ok(p_body text) returns boolean language sql stable set search_path to 'pg_catalog', 'public' as $$
  -- «لا مانع بعد الحصول على موافقة الوكيل»، «الموافقة تتطلب موافقة…»: ليست موافقة نهائية
  select public.wqx_norm(coalesce(p_body, '')) ~ '((تتطلب|يتطلب|تستلزم|يستلزم|يلزم|تلزم|تحتاج|يحتاج|بانتظار|لحين)( [^ ]+){0,2} (ال)?(موافق(ه|ت)|اعتماد)|(شريطه|بشرط) (ال)?موافق(ه|ت)|(شريطه|بشرط|علي ان) (يتم )?(اخذ|الحصول علي|استيفاء|صدور|ورود|ارفاق) (ال)?موافق(ه|ت)|مانع((?!الا بعد)[^.]){0,70} بعد( [^ ]+){0,2} (ال)?موافق(ه|ت)|(مرهون|معلق)[^ ]* (علي |ب)(ال)?موافق(ه|ت))' $$;
revoke all on function private.wq_pending_ok(text) from public, anon, authenticated;
do $do$ declare f regprocedure := (select oid::regprocedure from pg_proc where proname = 'permit_auto_reply' and pronamespace = 'private'::regnamespace); d text := pg_get_functiondef(f);
  a text := $a$why := coalesce(why, 'تأشيرة الجهة على كتابنا استثنت هذا الدرس، اقرأها مع الرد ثم قرر'); can := true; end if;$a$;
  b text := $b$
    if why is null and p_by is null and w.id <> l.id and not private.wq_letter_back(l.actions) then why := 'الرد مكتوب ولم يرجع كتابه رسميًا بعد، يصدر وحده متى رجع'; can := true; end if;
    if why is null and p_by is null and private.wq_pending_ok(concat_ws(E'\n', w.body, w.att_text)) then why := 'الموافقة معلّقة على موافقة جهة أخرى، لا يصدر قبل وصولها'; can := true; end if;$b$;
begin
  if position('wq_letter_back' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'v790a: النص المتوقع غير موجود مرة واحدة'; end if;
  execute replace(d, a, a || b); end $do$;
