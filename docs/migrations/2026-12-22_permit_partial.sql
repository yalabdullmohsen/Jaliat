-- قرار كل درس من نص رد وثيقة (أمر يوسف 22/12/2026، بعد 2612-5368-02): الاستثناء أو رفض التوقيت يخص صفه وحده ولا يوقف بقية التصاريح.
-- القراءة قواعد صريحة لا تخمين: ما لا يُربط بصفه بالمسجد والشيخ واليوم والوقت يعود للمراجعة مع المحتمل تأثره فقط، ولكل قرار نصه الدليل.
set local lock_timeout = '4s';
alter table public.permit_auto drop constraint if exists permit_auto_state_check;
alter table public.permit_auto add constraint permit_auto_state_check check (state in ('issued', 'review', 'waiting', 'skipped', 'dismissed', 'excluded'));
alter table public.watheqa_docs add column if not exists appr_scope text;
comment on column public.watheqa_docs.appr_scope is 'نطاق الموافقة من wq_scope: جزئية (فيها استثناء أو رفض توقيت) أو فارغ. يكتبه wq_classify وحده';

-- نص للمطابقة بالكلمات: موحّد، بلا رموز، و«عبد الله» = «عبدالله»
create or replace function private.wq_sp(p text) returns text language sql immutable set search_path to 'pg_catalog', 'public' as
$$ select ' ' || btrim(regexp_replace(regexp_replace(regexp_replace(public.wqx_norm(p), '[^ء-ي0-9|]+', ' ', 'g'), '(^| )(و?عبد|ابو|ابي) (?=[ء-ي])', '\1\2', 'g'), ' +', ' ', 'g')) || ' ' $$;
create or replace function private.wq_prayers(p text) returns text[] language sql immutable set search_path to 'pg_catalog' as
$$ select coalesce(array_agg(distinct case z.w when 'صبح' then 'فجر' else z.w end), '{}') from regexp_matches(p, '(?:بعد|قبل|عقب|صلاه|صلاتي|صلاتا|وقت|توقيت|بين|القائم) (?:صلاه |صلاتي )?ال(فجر|صبح|ظهر|عصر|مغرب|عشاء|جمعه)(?: وال(فجر|صبح|ظهر|عصر|مغرب|عشاء|جمعه)(?= ))?', 'g') m, lateral unnest(m) z(w) where z.w is not null $$;

-- مقاطع الرد: كل مقطع يبدأ بعبارته الدالة. النص الأصلي وصورته الموحّدة متساويا الطول فيُنقل الدليل بإملائه
create or replace function private.wq_clauses(p_body text) returns table(i int, k text, o text, t text) language plpgsql immutable set search_path to 'pg_catalog', 'public' as $$
declare s text; n text; cut text; p int; m text[]; b int[] := '{1}'; pos int; c text; prev text := ''; prevo text; j int; listc boolean := false; seen boolean := false;
  re_neg constant text := '(?:مع العلم )?(?:و|ب|وب|لل?)?عدم (?:ال)?موافق|(?:كما |مع )?(?:و|ف)?(?:نعتذر|تعتذر)|(?:مع |و)?الاعتذار عن|(?:و|ف)?(?:ي|ب)?تعذر|(?:و)?لا نوافق|(?:و)?غير موافق|(?:و)?لم (?:يتم|تتم) الموافق|(?:و)?لا يمكن|(?:و)?عدم امكان|(?:و)?(?:تم |تقرر )?رفض |(?<!لا )(?<!لا)(?:و)?يوجد تعارض|(?:و)?ناسف|(?:و)?(?:ي|ت)منع';
  re_ex constant text := '(?:و|مع )?(?:با)?ستثناء |(?:مع )?(?:و)?استثناء |(?:و)?(?:ي|ت)ستثني|(?:و)?(?:فيما ?|في ما |ما ?)عدا|(?<![ء-ي])عدا |(?<![ء-ي])الا (?=(?:مسجد|درس|الدرس|الدروس|يوم|الشيخ|في مسجد|ان درس|ان الدرس) )|(?<![ء-ي])سوي ';
  re_ok constant text := '(?:و|ف)?(?:لا|فلا) ?(?:يوجد )?(?:لدي\S* )?(?:اي )?مانع|(?:و)?ليس (?:لدي\S* )?(?:اي )?مانع|(?<!لا )(?<![ء-ي])(?:و)?نوافق|(?:نفيدكم|نحيطكم علما|نفيدكم علما|افادتكم|تقرر|نود افادتكم|مع) (?:و)?(?:ب)?الموافقه|(?<!لم )(?<!لم ت)(?<!لم ي)(?<!ا)(?:و)?تمت? الموافق|(?<!غير )(?<![ء-ي])(?:و)?موافق(?:ون|ين)? علي|تم التجديد|تم تجديد|(?<=[،,] ?)(?:و)?الموافقه علي|(?<= )والموافقه علي';
  re_cond constant text := '(?:و)?بشرط|(?:و)?شريطه|(?:و)?علي ان |(?:و)?علي الا |(?:و)?مع (?:ال)?(?:التزام|ضروره|مراعاه|تنسيق|اخذ|محافظه|وجوب|اشتراط|تقيد)|(?:و)?بعد التنسيق|(?:وذلك )?بالتنسيق مع|(?:و)?وفق (?:ال)?(?:لوائح|ضوابط|شروط|تعليمات)|(?:و)?وفقا (?:لل|ل)(?:لوائح|ضوابط|شروط|تعليمات)|(?:و)?(?:يرجي|نرجو|نامل) (?:مراعاه|الالتزام|التنسيق)';
  re_block constant text := '(?:و)?لكن |(?:و)?غير ان |(?<![ء-ي])(?:و)?الا ان(?:ه)? |(?:و)?(?:يرجي|نرجو|نامل|بعد|لحين|حتي) (?:التكرم )?(?:ب)?(?:تزويد|موافات|استكمال|ارفاق|احضار|ارسال|تقديم|استيفاء)|موافقه مبدئيه|الموافقه المبدئيه|مبدئيا|قيد الدراس|للدراسه|(?:و)?سيتم ';
begin
  s := regexp_replace(translate(coalesce(p_body, ''), E'\u200e\u200f\u202a\u202b\u202c\u00a0\r', '      '), '[ًٌٍَُِّْٰـ]', '', 'g');
  s := regexp_replace(s, '[ \t]+', ' ', 'g');
  -- الجدول خارج النص: ملتصق الخلايا، أو سطور بفواصل
  s := regexp_replace(s, '(?:م ?){0,1}?(?:اسم )?(?:الشيخ|المحاضر)(?:البرنامج)?المسجد(?:.*?)(?:الوقت|التوقيت)(?=[^\n]{0,3}[0-9])(.*?)(?=وتفضلوا|شاكرين|نحيط|نفيد|[ .]مع العلم|علما ب|المرفقات|$)', E'\n', 'g');
  s := regexp_replace(s, '(?:م ?){0,1}?اسم الشيخ(?:.{0,60}?)(?:الوقت|التوقيت)(?=[^\n]{0,3}[0-9]).*?(?=وتفضلوا|شاكرين|نحيط|نفيد|[ .]مع العلم|علما ب|المرفقات|$)', E'\n', 'g');
  s := regexp_replace(s, '(?:^|(?<=[\s:.]))[0-9]{1,2} [^|\n]{2,90}\|[^\n]*', E'\n', 'g');
  s := regexp_replace(s, '(وتفضلو|شاكرين لكم|وتقبلوا فائق|المرفقات ?:).*$', '');
  -- سطر وثيقة ينكسر وسط الجملة: لا يفصل إلا قبل بند مرقم أو سطر فارغ
  s := regexp_replace(regexp_replace(s, E'\n\\s*\n', E'\r', 'g'), E'\n(?!\\s*[0-9]{1,2} ?[-–.)])', ' ', 'g'); s := regexp_replace(translate(s, E'\r', E'\n'), ' {2,}', ' ', 'g');
  n := translate(s, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹أإآٱىة', '01234567890123456789اااايه');
  for cut in select unnest(array['(?<=[.؛\n])\s*(?=\S)', '(?:و|ف)?(?:نحيطكم|نفيدكم|نود افادتكم|نخطركم|نفيد سيادتكم)', re_neg, re_ex, re_ok, re_cond, re_block, '(?<![ء-ي])(?:و)?اما (?=[ء-ي])']) loop
    pos := 1;
    loop p := regexp_instr(n, cut, pos, 1, 0); exit when p = 0; b := b || p; pos := greatest(regexp_instr(n, cut, pos, 1, 1), p + 1); exit when pos > length(n); end loop;
  end loop;
  b := array(select distinct x from unnest(b) x order by x) || (length(n) + 1);
  for j in 1 .. cardinality(b) - 1 loop
    c := regexp_replace(btrim(substr(n, b[j], b[j + 1] - b[j]), E' \n،,'), '\s+', ' ', 'g'); continue when c !~ '[ء-ي]';
    i := j; t := c; o := regexp_replace(btrim(substr(s, b[j], b[j + 1] - b[j]), E' \n،,'), '\s+', ' ', 'g');
    k := case when c ~ ('^(?:' || re_neg || ')') then 'no' when c ~ ('^(?:' || re_ex || ')') then 'ex'
      when c ~ ('^(?:' || re_ok || ')') then 'ok' when c ~ ('^(?:' || re_cond || ')') then 'cond' when c ~ ('^(?:' || re_block || ')') then 'block'
      when c ~ '^(?:و)?الموافقه (?:علي|شريطه|بشرط|وفق|بعد|مع|دون)' or c ~ '^(?:و)?الموافقه$' then 'ok' else 'text' end;
    -- عبارات تشبه الرفض وليست رفضًا للنشاط
    if k = 'no' and (c ~ '^(?:كما |مع )?(?:و|ف)?نعتذر عن (?:ال)?تاخ' or c ~ '^(?:و|ب)?عدم موافقه' and prev = 'x') then k := 'text'; end if;
    if k = 'no' and c ~ '^(?:و)?(?:ي|ت)منع' then k := 'cond'; end if;
    -- «يرجى التكرم بالموافقة» و«بخصوص طلبكم الموافقة على» إحالة إلى طلبنا لا قرار
    if k in ('ok', 'no') and prev ~ '(يرجي التكرم|نرجو التكرم|نامل التكرم|طلبكم|طلب|بخصوص|بشان|المتضمن)$' and c !~ '^(?:و|ف)?(?:لا|ليس)' then k := 'text'; end if;
    -- «نعتذر عن» ثم «الموافقة على…» مقطع واحد
    if k = 'ok' and prev ~ '(نعتذر عن|الاعتذار عن|لا يمكن|يتعذر|عدم)$' then k := 'no'; end if;
    -- بنود الشرط المرقمة بعد «مراعاة الآتي»
    if k = 'cond' and c ~ '(?:الاتي|التالي|مايلي|ما يلي) ?(?:[:0-9]|$)' then listc := true; elsif k in ('ok', 'no', 'ex', 'block') and c !~ '^[0-9]' then listc := false; end if;
    if k = 'text' and (listc and c ~ '^[0-9]{1,2} ?[-–.)]?' or c ~ '^(?:و)?(?:عدم|المحافظه|الالتزام|تقام|يلتزم|مراعاه|التنسيق) ') then k := 'cond'; end if;
    -- «أما درس كذا فنعتذر عنه»: الموصوف في المقطع السابق
    if k in ('no', 'ok') and prev ~ '^(?:و)?اما ' then t := prev || ' ' || t; o := prevo || ' ' || o; end if;
    -- بقية النص بعد القرار: ما فيه قيد أو منع أو طلب لا يُهمل
    if k = 'ok' then seen := true; end if;
    if k = 'text' and seen and regexp_replace(c, '(لا|ولا|عدم) ?(يوجد|وجود) (اي )?تعارض', '', 'g') ~ '(?<![ء-ي])[وفبل]?(عدم|الغاء|ايقاف|تاجيل|تعارض|بدلا|استبدال|استكمال|تزويد|تزويدنا|موافاتنا|يمنع|لا يسمح|لا يجوز|ينقص|بعد احضار)(?![ء-ي])' then k := 'block'; end if;
    prev := c; prevo := o; return next;
  end loop;
end $$;

-- أي صفوف كتابنا يقصدها المقطع: 2 مؤكد، 1 محتمل. الأسماء مطابقة تامة لا تشابه، والأطول أولًا («فهد ولؤلؤة العثمان» غير «العثمان»)
create or replace function private.wq_target(p_t text, p_rows jsonb) returns jsonb language plpgsql immutable set search_path to 'pg_catalog', 'public' as $$
declare pc text; x text; nm text; w text; r jsonb; ms text[]; ss text[]; ds int[]; ts text[]; ns int[]; um text; us text; ua text; h jsonb := '{}'; hv int; v int; any_ boolean := false; vague boolean := false; res jsonb; q text; full_ boolean; nkind int; sig text; sigs text[] := '{}'; rowsn int := jsonb_array_length(coalesce(p_rows, '[]')); whole jsonb; pcs text[]; it int;
begin
  -- سبب الاستثناء ليس وصفًا له
  q := regexp_replace(p_t, '[،, ]*(?:وذلك )?(?:نظرا|بسبب|لوجود|لمخالف|لتعارض|للتعارض|لعدم|لكون|حيث|لان|لانه|لما |وذلك ل|تجنبا|حرصا).*$', '');
  q := regexp_replace(q, '^(?:مع العلم )?(?:ب|و|وب)?عدم (?:ال)?موافق\S*', '');
  pcs := regexp_split_to_array(q, '[،,] ?(?:و|وكذلك |وايضا )?(?=(?:عن |علي |في |ب)?(?:مسجد|درس|الدرس|الشيخ|يوم|محاضره|البند|الصف))|(?: وكذلك | وايضا | و)(?=(?:عن |علي |في |ب)?(?:مسجد|درس|الدرس|الشيخ|يوم|محاضره|البند|الصف) )');
  for it in 0 .. cardinality(pcs) loop
    if it = 0 then pc := q; if cardinality(pcs) < 2 then continue; end if; else pc := pcs[it]; end if;
    x := private.wq_sp(pc); ms := '{}'; ss := '{}'; ns := '{}'; um := null; us := null; ua := null;
    -- الأطول أولًا، مع أسماء المشايخ في القائمة نفسها حتى لا يُقرأ اسم داخل اسم
    for nm, w in select nn, kk from (select distinct btrim(private.wq_sp(e->>'mosque')) nn, 'm' kk from jsonb_array_elements(p_rows) e union select distinct btrim(private.wq_sp(l)), 's' from jsonb_array_elements(p_rows) e, regexp_split_to_table(coalesce(e->>'lect', ''), '\s*[/،]\s*|\s+و\s+') l) z where length(nn) > 2 order by length(nn) desc, kk loop
      if w = 'm' and nm !~ ' ' and x !~ ('(?:مسجد|جامع|مساجد|\|) (?:[ء-ي]+ )?و?' || nm || ' ') and x !~ (' مسجد ' || nm || ' ') then continue; end if;
      if x ~ (' (?:و|ل|ب)?' || nm || ' ') then x := regexp_replace(x, ' (?:و|ل|ب)?' || nm || ' ', ' | ', 'g'); if w = 'm' then ms := ms || nm; else ss := ss || nm; end if; end if;
    end loop;
    um := (regexp_match(x, ' (?:و|ب|ل|ف)?(?:مسجد|جامع) ([ء-ي]{2,})'))[1];
    if um is null then um := (regexp_match(x, ' (?:و|ب|ل)?(?:ال|لل)مسجد (?!(?:المذكور|المشار|المحدد|اعلاه|ادناه|يوم|في|بعد|قبل|القائم|الواقع|الكائن|بمنطقه|للشيخ|الشيخ|من|عن|علي|و))([ء-ي]{3,})'))[1]; end if;
    us := (regexp_match(x, ' (?:و|ب)?(?:لل|ال)(?:شيخ|محاضر|داعيه|شيخين) (?:الفاضل )?(?!(?:المذكور|المشار|المحدد|يوم|في|بعد|علي ان)[ ء-ي])([ء-ي]{3,})'))[1];
    ds := private.pa_days(replace(regexp_replace(x, '(?:صلاه|بعد|قبل|خطبه|خطب) الجمعه', '', 'g'), ' ', '')); ts := private.wq_prayers(x);
    ns := array(select z[1]::int from regexp_matches(x, ' (?:رقم|البند|الصف|التسلسل|الدرس|درس|م) (?:رقم )?([0-9]{1,2})(?= )(?! [0-9])', 'g') z union select array_position(array['الاول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'], z[1]) from regexp_matches(x, ' (?:الدرس|البند|الصف) (الاول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر)(?= )', 'g') z);
    ua := (regexp_match(x, ' (?:ب|ل)?(?:منطقه|ضاحيه) ([ء-ي]{3,}(?: [ء-ي]{3,})?)'))[1];
    nkind := (case when cardinality(ms) > 0 or um is not null then 1 else 0 end) + (case when cardinality(ss) > 0 or us is not null then 1 else 0 end) + (case when cardinality(ds) > 0 then 1 else 0 end) + (case when cardinality(ts) > 0 then 1 else 0 end) + (case when cardinality(ns) > 0 or ua is not null then 1 else 0 end);
    sig := concat(cardinality(ms) > 0 or um is not null, cardinality(ss) > 0 or us is not null, cardinality(ds) > 0, cardinality(ts) > 0, cardinality(ns) > 0);
    if it > 0 then if nkind = 0 then continue; end if; sigs := sigs || sig; any_ := true; elsif nkind = 0 then continue; end if;
    res := '{}';
    for r in select e from jsonb_array_elements(p_rows) e loop
      hv := 2;
      if cardinality(ms) > 0 then hv := least(hv, case when r->>'mosque' is null then case when exists (select 1 from unnest(ms) z where strpos(r->>'seg', replace(z, ' ', '')) > 0) then 1 else 0 end when btrim(private.wq_sp(r->>'mosque')) = any (ms) then 2 else 0 end); end if;
      if cardinality(ss) > 0 then hv := least(hv, case when r->>'lect' is null then case when exists (select 1 from unnest(ss) z where strpos(r->>'seg', replace(z, ' ', '')) > 0) then 1 else 0 end
        when exists (select 1 from regexp_split_to_table(r->>'lect', '\s*[/،]\s*|\s+و\s+') l where btrim(private.wq_sp(l)) = any (ss)) then 2 else 0 end); end if;
      -- اسم لا يطابق صفًا مطابقة تامة: المحتمل من يحمل كلمته الأولى، وإلا فالكل محتمل
      if um is not null then hv := least(hv, case when not exists (select 1 from jsonb_array_elements(p_rows) e where private.wq_sp(coalesce(e->>'mosque', '')) ~ (' و?' || um || ' ') or e->>'mosque' is null and strpos(e->>'seg', um) > 0) then 1 when private.wq_sp(coalesce(r->>'mosque', '')) ~ (' و?' || um || ' ') or r->>'mosque' is null and strpos(r->>'seg', um) > 0 then 1 else 0 end); end if;
      if us is not null then hv := least(hv, case when not exists (select 1 from jsonb_array_elements(p_rows) e where private.wq_sp(coalesce(e->>'lect', '')) ~ (' ' || us || ' ') or e->>'lect' is null and strpos(e->>'seg', us) > 0) then 1 when private.wq_sp(coalesce(r->>'lect', '')) ~ (' ' || us || ' ') or r->>'lect' is null and strpos(r->>'seg', us) > 0 then 1 else 0 end); end if;
      if cardinality(ds) > 0 then hv := least(hv, (select case when not z.d && ds then 0 when z.d <@ ds then 2 else 1 end from (select array(select jsonb_array_elements_text(coalesce(r->'days', '[]'))::int) d) z)); end if;
      if cardinality(ts) > 0 then hv := least(hv, case when r->>'pr' is null then 1 when r->>'pr' = any (ts) then 2 else 0 end); end if;
      if cardinality(ns) > 0 then hv := least(hv, case when (r->>'n')::int = any (ns) then 2 else 0 end); end if;
      if ua is not null then hv := least(hv, case when strpos(r->>'seg', replace(ua, ' ', '')) > 0 then 2 when strpos(r->>'seg', split_part(ua, ' ', 1)) > 0 then 1 else 0 end); end if;
      if hv > 0 then res := res || jsonb_build_object(r->>'n', hv); end if;
    end loop;
    if it = 0 then whole := res;
    else
      if res = '{}' then vague := true; end if;   -- وصف لا صف له
      select h || coalesce(jsonb_object_agg(key, greatest(value::int, coalesce((h->>key)::int, 0))), '{}') into h from jsonb_each_text(res);
    end if;
  end loop;
  if not any_ then return '{"empty":true,"hits":{}}'; end if;
  -- «مسجد أ ومسجد ب يوم السبت»: اليوم قد يعود على الاثنين، فما لا تتفق عليه القراءتان محتمل
  if cardinality(sigs) > 1 and (select count(distinct z) from unnest(sigs) z) > 1 then
    select coalesce(jsonb_object_agg(key, case when h->>key = '2' and whole->>key = '2' then 2 else 1 end), '{}') into h from (select jsonb_object_keys(h) key union select jsonb_object_keys(coalesce(whole, '{}'))) z; end if;
  if h = '{}' then vague := true; end if;
  return jsonb_build_object('hits', h, 'vague', vague);
end $$;

-- شرط معتاد يُنقل على التصريح كما ورد. ما عداه يعود للقراءة
create or replace function private.wq_cond_odd(p_t text) returns text language sql immutable set search_path to 'pg_catalog', 'public' as $$
  select nullif(btrim(regexp_replace(regexp_replace(' ' || regexp_replace(regexp_replace(x, '(^| )[0-9]{1,2} ?[-–.)]', ' ', 'g'), '[^ء-ي0-9]+', ' ', 'g') || ' ',
    '(عدم توزيع بوسترات او اعلانات الا بعد موافقه الاداره|عدم جمع (اي )?(مبالغ ماليه|تبرعات)( علي هيئه اشتراك او غيره)?|ا?لا يتخلل النشاط (المشار اليه )?دعوه لجمع التبرعات او استقبال التبرعات النقديه|(و)?عدم ازعاج المصلين|(و)?(المحافظه علي|مراعاه|مع مراعاه) نظافه المسجد|تقام الحلقات تحت اشراف امام المسجد|(و)?تحت اشراف (ال)?امام( المسجد)?|(و)?(العمل ب|ب)?التعميم الخاص بفتح وغلق المسجد|(و)?(العمل )?وفق الانظمه المقرره في المساجد|(و)?(عدم مخالفه )?ميثاق (واداب )?المسجد|(و)?(الاخذ )?بميثاق (واداب )?المسجد|(وذلك |و)?لمده (سته|6|سته 6) (اشهر|شهور)( فقط)?( من تاريخ [0-9]{1,2} [0-9]{1,2} 20[0-9]{2}( ?م)?)?|اعتبارا من التاريخ المذكور( اعلاه)?|بما يكفل حسن سير العمل|ويعتبر ملغيا اذا لم يبدا العمل به خلال شهرين)', ' ', 'g'),
    '\s(بشرط|شريطه|علي|ان|مع|بعد|و|وذلك|بالتنسيق|ضروره|مراعاه|التنسيق|والتنسيق|بتعليمات|وتعليمات|المسبق|يتم|ائمه|امام|المساجد|المسجد|والالتزام|الالتزام|التزام|والتقيد|بتعاميم|بشروط|بقرارات|بلوائح|بنظم|باداب|واداب|وتعاميم|وقرارات|ولوائح|ونظم|وقوانين|وفق|وفقا|للوائح|للضوابط|اللوائح|الضوابط|والضوابط|والتعليمات|والقوانين|والنظم|العمل|في|المعمول|بها|لدي|الوزاره|الصادره|الاتي|التالي|هذا|الشان|وخطيب|عن|من)(?=\s)', '', 'g')), '')
  from (select btrim(p_t) x) z $$;

-- قراءة الرد: قرار كل صف مع نصه الدليل والمطلوب. d: ok موافق، no مستثنى، time توقيته مرفوض، retime مشروط بتعديل موعده، unlisted لم يذكره الرد، unclear يحتاج قراءة
create or replace function public.permit_read(p_body text, p_rows jsonb default '[]', p_extra text default null) returns jsonb language plpgsql immutable set search_path to 'pg_catalog', 'public' as $$
declare c record; tg jsonb; d jsonb := '{}'; r jsonb; n text; hv int; has_ok boolean := false; gen_ok boolean := false; lst boolean := false; sc jsonb := '{}'; cond text := ''; whyall text; evall text; odd text; dk text; one boolean := jsonb_array_length(coalesce(p_rows, '[]')) = 1; ex boolean := false; pin boolean := false; tm boolean; rs text; okev text; nmw text[]; cur jsonb; dur text; rank_ constant jsonb := '{"ok":0,"unlisted":1,"unclear":2,"retime":3,"time":4,"no":5}'; todo constant jsonb := '{"no":"أبلغ المنسق بالاعتذار وسببه. إن رُتّب بديل فبكتاب جديد","time":"اتفق مع المنسق على موعد آخر يوافق التعميم، ثم أرسل كتابًا جديدًا بالموعد","retime":"عدّل الموعد كما طلبت الجهة، ثم أصدر التصريح بالموعد المعدّل","unlisted":"اطلب من الجهة ردًا يخص هذا الدرس","unclear":"اقرأ النص المقتبس وقرر"}';
  lb constant jsonb := '{"no":"الجهة لم توافق على هذا الدرس","time":"الجهة لم توافق على توقيت هذا الدرس (النشاط نفسه غير مرفوض)","retime":"الموافقة مشروطة بتعديل الموعد","unlisted":"الموافقة خصّت دروسًا بعينها ولم تذكر هذا الدرس","unclear":"في الرد عبارة قد تخص هذا الدرس"}';
begin
  if btrim(coalesce(p_body, '')) = '' then return jsonb_build_object('ok', false, 'why', 'نص الرد فارغ', 'rows', '{}'::jsonb); end if;
  for c in select * from private.wq_clauses(p_body) loop
    if c.k = 'text' then continue; end if;
    if c.k = 'cond' then
      if c.t ~ '(تعديل|تغيير|نقل|تبديل) (ال)?(موعد|توقيت|وقت|يوم|مواعيد)' then dk := 'retime';
      else odd := private.wq_cond_odd(c.t); cond := cond || case when cond = '' then '' else ' ' end || c.o; if odd is null then continue; end if; dk := 'unclear'; end if;
    elsif c.k = 'ok' then
      has_ok := true; okev := coalesce(okev, c.o); tg := private.wq_target(c.t, p_rows);
      -- كتاب بدرس واحد ورده يذكر مسجده بترتيب آخر لكلماته («نوير وهيا المسيكان»): كل كلمة ذكرها من اسم مسجدنا نفسه
      if one and tg->'hits' = jsonb_build_object(p_rows->0->>'n', 1) then
        select array_agg(z) into nmw from regexp_split_to_table(btrim(coalesce((regexp_match(private.wq_sp(c.t), ' مسجد ((?:(?!بمنطقه|في |مع |يوم|بعد|وفق|شريطه|بشرط|خلال|المذكور)[ء-ي]+ ){2,6})'))[1], '')), ' ') z;
        if cardinality(nmw) >= 2 and not exists (select 1 from unnest(nmw) z where private.wq_sp(coalesce(p_rows->0->>'mosque', '')) !~ (' و?' || regexp_replace(z, '^و(?=[ء-ي]{3})', '') || ' ')) and c.t !~ '(الشيخ|للشيخ|يوم )' then tg := jsonb_build_object('hits', jsonb_build_object(p_rows->0->>'n', 2)); end if; end if;
      if c.t ~ '(الغاء|ملغي|ايقاف|تاجيل|بدلا|استبدال|تبديل|تعديل|تغيير|مبدئي)' then dk := case when c.t ~ '(تعديل|تغيير) (ال)?(موعد|توقيت|وقت|يوم)' then 'retime' else 'unclear' end;
      else
        if regexp_replace(c.t, '(اشهر|شهور)[ ،,]*فقط', '', 'g') ~ '(بعض|فقط|دون غير|دون سوا)' then lst := true; end if;
        if coalesce((tg->>'empty')::boolean, false) then gen_ok := true; else pin := true; select sc || coalesce(jsonb_object_agg(key, jsonb_build_object('h', value, 'ev', c.o)), '{}') into sc from jsonb_each_text(tg->'hits'); end if;
        continue; end if;
    elsif c.k in ('no', 'ex') then ex := true; dk := case when c.t ~ '(توقيت|وقت|موعد|مواعيد)' and c.k = 'no' or c.t ~ '(توقيت|مواعيد|في وقت)' then 'time' else 'no' end;
    else dk := 'unclear'; end if;
    -- نزّل القرار على صفوفه
    if dk <> 'retime' or c.k <> 'ok' then tg := private.wq_target(c.t, p_rows); end if;
    if coalesce((tg->>'empty')::boolean, false) or coalesce((tg->>'vague')::boolean, false) and tg->'hits' = '{}' then
      if (one and dk <> 'unclear' or dk = 'retime') and coalesce((tg->>'empty')::boolean, false) then select jsonb_build_object('hits', coalesce(jsonb_object_agg(e->>'n', 2), '{}')) into tg from jsonb_array_elements(p_rows) e; if dk = 'retime' then whyall := coalesce(whyall, lb->>'retime'); end if;
      else
        select coalesce(jsonb_object_agg(e->>'n', 1), '{}') into cur from jsonb_array_elements(p_rows) e; tg := jsonb_build_object('hits', cur);
        whyall := coalesce(whyall, case when c.k = 'cond' and dk = 'unclear' then 'في الرد شرط غير معتاد: «' || left(odd, 80) || '»' when dk = 'retime' then lb->>'retime' when c.k = 'block' or c.k = 'ok' then 'في الرد عبارة تحتاج قراءة: «' || left(c.o, 80) || '»' else 'في الرد استثناء لم يُحدد درسه بدقة' end);
        evall := coalesce(evall, c.o);
      end if;
    end if;
    for n, hv in select key, value::int from jsonb_each_text(tg->'hits') loop
      -- المحتمل لا يُحسم: يعود للقراءة وحده
      r := jsonb_build_object('d', case when hv = 2 then dk when dk = 'retime' and one then dk else 'unclear' end, 'ev', left(c.o, 400)); rs := null;
      if hv = 2 and dk in ('no', 'time') then rs := btrim((regexp_match(c.o, '(?:نظر\S*|بسبب|لوجود|لمخالف\S*|لتعارض\S*|للتعارض|لعدم|لكون|حيث)\s.*$'))[1], ' .،'); end if;
      r := r || jsonb_strip_nulls(jsonb_build_object('why', case when r->>'d' = 'unclear' and whyall is not null and evall = c.o then whyall else lb->>(r->>'d') || coalesce(case when rs ~ '^(نظر|بسبب|حيث)' then '، ' else '، ' end || rs, '') end, 'todo', todo->>(r->>'d')));
      cur := d->n;
      if cur is null or (rank_->>(r->>'d'))::int > (rank_->>(cur->>'d'))::int then d := jsonb_set(d, array[n], r, true); end if;
    end loop;
  end loop;
  -- مدة أخرى في الرد
  dur := (regexp_match(public.wqx_norm(p_body), '(لمده \(?(?:ثلاثه|شهر|شهرين|اربعه|خمسه|سنه|عام|[1-57-9]|1[0-9])\)?(?: اشهر| شهور| سنوات)?)'))[1];
  -- نص مضاف (مرفق أو تأشيرة): قد يكون مقروءًا آليًا، فلا يُستثنى به صف ولا يُوافَق عليه، بل يعود المحتمل للقراءة
  if btrim(coalesce(p_extra, '')) <> '' then
    for c in select * from private.wq_clauses(p_extra) z where z.k in ('no', 'ex') loop
      tg := private.wq_target(c.t, p_rows);
      if tg->'hits' = '{}' or tg->'hits' is null then select jsonb_build_object('hits', coalesce(jsonb_object_agg(e->>'n', 1), '{}')) into tg from jsonb_array_elements(p_rows) e; whyall := coalesce(whyall, 'في مرفق الرد أو تأشيرته عبارة تحتاج قراءة'); end if;
      for n in select jsonb_object_keys(tg->'hits') loop
        if d->n is null then d := jsonb_set(d, array[n], jsonb_build_object('d', 'unclear', 'ev', left(c.o, 400), 'why', 'في مرفق الرد أو تأشيرته عبارة قد تخص هذا الدرس', 'todo', todo->>'unclear'), true); end if; end loop;
    end loop; end if;
  if not has_ok then
    whyall := 'لا توجد موافقة صريحة في النص';
    for r in select e from jsonb_array_elements(p_rows) e loop n := r->>'n'; if d->n is null or d->n->>'d' not in ('no', 'time') then d := jsonb_set(d, array[n], jsonb_build_object('d', 'unclear', 'why', whyall, 'todo', todo->>'unclear'), true); end if; end loop;
  else
    if lst and not pin and not exists (select 1 from private.pa_rows(p_body)) and p_body !~ '\|' then whyall := coalesce(whyall, 'الموافقة على بعض الدروس دون تحديدها'); end if;
    for r in select e from jsonb_array_elements(p_rows) e loop n := r->>'n';
      if d->n is null then
        if lst and not pin and whyall is not null then dk := 'unclear';
        elsif dur is not null then dk := 'unclear';
        elsif pin and not gen_ok or pin and lst then dk := case coalesce(sc->n->>'h', '0') when '2' then 'ok' when '1' then 'unclear' else 'unlisted' end;
        else dk := 'ok'; end if;
        d := jsonb_set(d, array[n], jsonb_strip_nulls(jsonb_build_object('d', dk, 'ev', left(coalesce(sc->n->>'ev', okev), 400), 'why', case when dk = 'ok' then null when dk = 'unclear' and dur is not null then 'المدة في الرد مختلفة: ' || dur when dk = 'unclear' then coalesce(whyall, 'الموافقة تذكر اسمًا لا يطابق هذا الدرس تمامًا') else lb->>dk end, 'todo', todo->>dk)), true);
      elsif d->n->>'d' in ('no', 'time') and sc->n->>'h' = '2' and d->n->>'d' = 'no' then d := jsonb_set(d, array[n], (d->n) || jsonb_build_object('d', 'unclear', 'why', 'في الرد موافقة واستثناء للدرس نفسه', 'todo', todo->>'unclear'), true);
      end if; end loop;
    if dur is not null then whyall := coalesce(whyall, 'المدة في الرد مختلفة: ' || dur); end if;
  end if;
  return jsonb_strip_nulls(jsonb_build_object('ok', has_ok and not ex and whyall is null, 'approved', has_ok, 'partial', has_ok and ex, 'why', coalesce(whyall, case when ex then 'في الرد استثناء' end), 'cond', nullif(btrim(regexp_replace(cond, '\s+', ' ', 'g')), ''), 'rows', d));
end $$;

-- حكم الكتاب كله (لمن يحتاج نتيجة واحدة): المصدر permit_read نفسه
create or replace function public.permit_verdict(p_body text) returns jsonb language sql immutable set search_path to 'pg_catalog', 'public' as
$$ select jsonb_strip_nulls(jsonb_build_object('ok', (r->>'ok')::boolean, 'why', r->>'why', 'cond', r->>'cond')) from (select public.permit_read(p_body) r) z $$;

-- نطاق الموافقة للتصنيف: موافقة صريحة معها استثناء موصوف (مسجد، شيخ، يوم، وقت، رقم) = جزئية. رفض بلا وصف مع موافقة = غير محسوم فلا يغيّر التصنيف
create or replace function public.wq_scope(p_body text) returns text language sql immutable set search_path to 'pg_catalog', 'public' as $$
  select case when bool_or(k = 'ok') and bool_or(k in ('no', 'ex') and (t ~ '(مسجد|جامع|شيخ|يوم|يومي|توقيت|موعد|(بعد|صلاه) ال|درس رقم|البند|الصف [0-9]|منطقه|الدرس ال)')) then 'جزئية' end from private.wq_clauses(p_body) $$;

-- صف كتابنا مقروءًا للموظف حين لا نشاط يطابقه: خلايا وثيقة الملتصقة تُفصل عند البرنامج والمنطقة والمحافظة
create or replace function private.pa_row_label(p_dept text, p_body text, p_n int) returns text language plpgsql stable security definer set search_path to 'pg_catalog', 'public' as $$
declare t text := regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'); r text; a text;
begin
  t := regexp_replace(t, '^.*?اليوم(?:والتاريخ)?(?:الوقت|التوقيت)', ''); t := regexp_replace(t, '(وتفضلوا|علم[اً]+ ب|المرفقات).*$', '');
  r := (regexp_match(t, '(?:^|[^0-9/:])' || p_n || '(?=[ء-ي])(.*?)(?:' || (p_n + 1) || '(?=[ء-ي])|$)'))[1];
  if r is null then return null; end if;
  if p_n > 0 and strpos(r, (p_n + 1)::text) > 0 then r := regexp_replace(r, (p_n + 1)::text || '[ء-ي].*$', ''); end if;
  r := regexp_replace(r, '(درس ديني|دروس دينية|حلقة|محاضرة عن الإسراء والمعراج|محاضرة|دورة علمية)', ' · \1 · ');
  r := regexp_replace(r, '(العاصمة|حولي|الفروانية|الأحمدي|الجهراء|مبارك الكبير)(?=الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت)', '، \1 · ');
  select q.area into a from public.mosques_n q where q.dept = p_dept and length(q.area) > 2 and strpos(r, q.area || '،') > 0 order by length(q.area) desc limit 1;
  if a is not null then r := replace(r, a || '،', '، ' || a || '،'); end if;
  r := regexp_replace(r, '(الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت)(?=بعد|من|قبل|[0-9])', '\1 ', 'g');
  return left(btrim(regexp_replace(regexp_replace(r, ' +', ' ', 'g'), ' ،', '،', 'g'), ' ·،'), 200);
end $$;

-- بيانات صف كتابنا من نشاطه المسجل (مطابقة تامة)، وإلا فنص الصف وحده
create or replace function private.pa_row_info(p_dept text, p_docs text[], p_n int, p_seg text) returns jsonb language sql stable security definer set search_path to 'pg_catalog', 'public' as $$
  select jsonb_build_object('n', p_n, 'seg', p_seg, 'days', to_jsonb(private.pa_days(p_seg)), 'pr', (select case when cardinality(z) = 1 then z[1] end from (select array(select distinct case q[1] when 'صبح' then 'فجر' else q[1] end from regexp_matches(p_seg, '(?:بعد|قبل)(?:صلاه)?ال(فجر|صبح|ظهر|عصر|مغرب|عشاء|جمعه)', 'g') q) z) y))
    || coalesce((select jsonb_build_object('mosque', min(b.mosque), 'lect', min(b.lect), 'days', (array_agg(b.days))[1]) from (
        select q.name mosque, x.data->>'lect' lect, to_jsonb(private.pa_int_days(x.data)) days from public.acts x join public.mosques_n q on q.dept = x.dept and q.id = x.data->>'mosque'
          where x.dept = p_dept and x.data->>'doc' = any (p_docs) and private.pa_match(p_seg, x.data->>'lect', q.name, private.pa_int_days(x.data), x.data->>'time')
        union select u->>'mosRaw', u->>'lect', to_jsonb(private.pa_int_days(u)) from public.requests z, jsonb_array_elements(case when jsonb_typeof(z.data->'acts') = 'array' then z.data->'acts' else '[]' end) u
          where z.dept = p_dept and z.data->>'kind' in ('جديد', 'نشاط غير مسجل') and private.pa_match(p_seg, u->>'lect', u->>'mosRaw', private.pa_int_days(u), u->>'time')) b having count(distinct (b.mosque, b.lect)) = 1), '{}') $$;

create or replace function private.permit_auto_reply(p_reply_id text, p_key text default null, p_by uuid default null) returns jsonb
language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare w public.watheqa_docs; l public.watheqa_docs; cfg jsonb := private.permit_auto_cfg(); v jsonb; dp text; t date := (now() at time zone 'Asia/Kuwait')::date; rd date; ren text; s date; e date; m text[]; doc jsonb;
  att text; why0 text; ov0 text; wait0 text; can boolean; nrows int; r record; a public.acts; rq public.requests; ra jsonb; k text; why text; st text; det jsonb; p public.permits; tab boolean; rb text; rrows text[]; cnt int; mid text; hit int; other text; prevst text; u uuid; n_iss int := 0; n_rev int := 0; i int; gv text; newact boolean; miss text[]; rj jsonb := '[]'; rd_ jsonb; q jsonb; m3 text[]; s0 date; e0 date; m2 text[]; re_ date; msg text; n_cut int := 0;
begin
  select * into w from public.watheqa_docs where id = p_reply_id; if not found or w.dir is distinct from 'in' or w.parent is null then return '{"skip":"no_parent"}'; end if;
  select * into l from public.watheqa_docs where id = w.parent; if not found or l.dir is distinct from 'out' or l.dept is distinct from w.dept then return '{"skip":"not_ours"}'; end if;
  dp := l.dept; perform pg_advisory_xact_lock(hashtext('permit_auto:' || l.id)); perform set_config('app.dept', dp, true);
  rd := public.permit_wq_date(w.doc_date);

  -- أ) ما يخص الكتاب كله
  if w.parent_by not in ('ref', 'thread', 'wqx_thread', 'wqx_ref', 'human') then why0 := coalesce(why0, 'ربط الرد بكتابنا تقديري، أكّده من مركز وثيقة'); end if;
  if rd is null then why0 := coalesce(why0, 'تاريخ الرد غير معروف'); end if;
  select w2.no into other from public.watheqa_docs w2 where w2.parent = l.id and w2.id <> w.id and w2.dir = 'in' and coalesce(w2.kind, '') <> 'موافقة' and coalesce(w2.body, '') <> '' limit 1;
  if other is not null then why0 := coalesce(why0, 'على كتابنا رد آخر غير موافقة: ' || other); end if;
  select state into att from public.wq_att_queue where doc_id = w.id;
  if att = 'complete' and w.att_text is null and coalesce(jsonb_array_length(w.att_meta), 0) > 0 or att in ('unchecked', 'in_progress', 'temp_failed') or att is null then wait0 := 'بانتظار قراءة مرفقات الرد'; end if;
  if att = 'needs_review' then ov0 := coalesce(ov0, 'تعذّر فتح مرفقات الرد في وثيقة، تأكد منها ثم أصدر'); end if;
  if wait0 is not null and (w.synced_at < now() - interval '24 hours' or p_by is not null) then ov0 := coalesce(ov0, 'لم تكتمل قراءة مرفقات الرد خلال يوم'); wait0 := null; end if;
  if p_by is not null then ov0 := null; end if;   -- قرأها المخوّل وقرر

  -- ب) المدة: موافقة مسجلة، ثم تاريخان صريحان في كتابنا، ثم اليوم التالي لنهاية الموافقة المجدَّدة، ثم تاريخ الرد. ستة أشهر حدًّا أقصى
  ren := (regexp_match(coalesce(l.subj, '') || ' ' || coalesce(l.body, ''), 'تجديد[^0-9]{0,60}(\d{4}-\d{4})'))[1];
  select x into doc from public.refs f, jsonb_array_elements(f.data->'list') x where f.id = private.ref_id(dp, 'docs') and x->>'no' = l.no limit 1;
  if doc is not null then s := private.iso_date(doc->>'start'); e := private.iso_date(doc->>'end'); end if;
  if e is null then
    m := regexp_match(l.body, 'من\s+(\d{1,2}/\d{1,2}/20\d\d)\s*م?\s*(?:إلى|الى)\s+(\d{1,2}/\d{1,2}/20\d\d)');
    if m is not null then s := to_date(m[1], 'DD/MM/YYYY'); e := to_date(m[2], 'DD/MM/YYYY');
    else
      if ren is not null then select private.iso_date(x->>'end') + 1 into s from public.refs f, jsonb_array_elements(f.data->'list') x where f.id = private.ref_id(dp, 'docs') and x->>'no' = ren order by x->>'end' desc limit 1; end if;
      s := coalesce(s, rd); e := (s + interval '6 months')::date - 1;
    end if; end if;
  -- مدة صريحة في الرد تخالف كتابنا: لا يصدر التصريح بأطول مما وافقت عليه الجهة
  m2 := regexp_match(public.wqx_norm(w.body), 'من\s+(?:تاريخ\s*:?\s*)?(\d{1,2}/\d{1,2}/20\d\d)\s*م?\s*الي\s+(\d{1,2}/\d{1,2}/20\d\d)');
  if m2 is not null then re_ := to_date(m2[2], 'DD/MM/YYYY');
  else m2 := regexp_match(public.wqx_norm(w.body), 'لمده[^.\n]{0,40}من\s+(?:تاريخ\s*:?\s*)?(\d{1,2}/\d{1,2}/20\d\d)'); if m2 is not null then re_ := (to_date(m2[1], 'DD/MM/YYYY') + interval '6 months')::date - 1; end if; end if;
  -- مدة الجهة أقصر من طلبنا: يصدر التصريح إلى نهاية موافقتها هي (قرار يوسف 22/12/2026 في 2612-5374). والقريبة جدًا من البداية تُراجع
  if re_ < e then if re_ < s + 28 then why0 := coalesce(why0, 'مدة الموافقة في الرد تنتهي ' || to_char(re_, 'DD/MM/YYYY') || ' وطلبنا يبدأ ' || to_char(s, 'DD/MM/YYYY')); else e := re_; end if; end if;
  if s is null or e is null or e < s then why0 := coalesce(why0, 'مدة الموافقة غير واضحة'); elsif e < t then why0 := coalesce(why0, 'مدة الموافقة انتهت'); elsif e > (s + interval '6 months')::date and doc is null then why0 := coalesce(why0, 'مدة الموافقة أطول من ستة أشهر'); end if;

  -- ج) الرد الذي يذكر جدولًا أو يومًا: كل صف يجب أن يَرِد فيه بمسجده ويومه ووقته (الموافقة الجزئية)
  rb := private.pa_cmp(w.body); tab := cardinality(private.pa_days(rb)) > 0 or strpos(w.body, '|') > 0;
  gv := (regexp_match(public.wqx_norm(concat_ws(' ', w.signer, w.body)), 'مساجد (?:محافظه )?(العاصمه|حولي|الفروانيه|الاحمدي|الجهراء|مبارك الكبير)'))[1];

  -- د) قرار كل صف من نص الرد كاملًا (نصه وتأشيراته ومرفقاته): الاستثناء يُربط بصفه بالمسجد والشيخ واليوم والوقت، ولا يوقف غيره
  select count(*), coalesce(jsonb_agg(private.pa_row_info(dp, array[l.no, ren], z.n, z.seg) order by z.n), '[]') into nrows, rj from private.pa_rows(l.body) z;
  rd_ := public.permit_read(w.body, rj, concat_ws(E'\n', w.actions, w.att_text)); v := jsonb_strip_nulls(jsonb_build_object('cond', rd_->>'cond'));
  s0 := s; e0 := e;
  for r in select * from private.pa_rows(l.body) union all select 0, null where not exists (select 1 from private.pa_rows(l.body)) order by 1 loop
    a := null; rq := null; ra := null; why := why0; can := false; st := null; q := coalesce(rd_->'rows'->(r.n::text), jsonb_build_object('d', 'unclear', 'why', coalesce(rd_->>'why', 'القرار غير محدد لهذا الصف'))); det := jsonb_strip_nulls(jsonb_build_object('row', r.n, 'dec', q->>'d', 'ev', q->>'ev', 'todo', q->>'todo')); newact := false; k := 'row:' || r.n; s := s0; e := e0;
    -- محاضرة ليوم واحد: تاريخها في الصف نفسه، فمدتها ذلك اليوم وحده
    m3 := regexp_match((regexp_match(regexp_replace(translate(l.body, '٠١٢٣٤٥٦٧٨٩', '0123456789'), '\s+', ' ', 'g'), '(?:الأحد|الاحد|الاثنين|الإثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت) ?(?:فقط|الموافق)? ?(\d{1,2}/\d{1,2}/20\d\d)'))[1], '(\d{1,2})/(\d{1,2})/(\d{4})');
    if m3 is not null and nrows = 1 and l.subj ~ 'محاضر' then s := make_date(m3[3]::int, m3[2]::int, m3[1]::int); e := s; if s < t then why := coalesce(why, 'موعد المحاضرة مضى'); end if; else m3 := null; end if;
    if r.seg is null then why := coalesce(why, 'جدول كتابنا غير مقروء آليًا');
    else
      -- النشاط القائم: من الموافقة المجدَّدة أو المسجَّل برقم كتابنا
      select count(*), min(x.id) into cnt, k from public.acts x left join public.mosques_n q on q.dept = x.dept and q.id = x.data->>'mosque'
        where x.dept = dp and x.data->>'doc' in (l.no, ren) and coalesce(x.data->>'status', '') not in ('ملغى', 'مكتمل') and private.pa_match(r.seg, x.data->>'lect', q.name, private.pa_int_days(x.data), x.data->>'time');
      if cnt = 1 then select * into a from public.acts where id = k; k := 'act:' || a.id;
      elsif cnt > 1 then k := 'row:' || r.n; why := coalesce(why, 'الصف يطابق أكثر من نشاط');
      else
        k := 'row:' || r.n;
        -- طلب بوابة مفتوح يطابق الصف
        select count(*) into cnt from public.requests z, jsonb_array_elements(case when jsonb_typeof(z.data->'acts') = 'array' then z.data->'acts' else '[]' end) q(x) where z.dept = dp and z.status in ('بانتظار الموافقة', 'قيد المراجعة', 'معتمد', 'جديد') and z.data->>'kind' in ('جديد', 'نشاط غير مسجل') and z.created_at::date <= coalesce(public.permit_wq_date(l.doc_date), t)
          and private.pa_match(r.seg, q.x->>'lect', q.x->>'mosRaw', private.pa_int_days(q.x), q.x->>'time');
        if cnt = 1 then
          select z.* into rq from public.requests z, jsonb_array_elements(z.data->'acts') q(x) where jsonb_typeof(z.data->'acts') = 'array' and z.dept = dp and z.status in ('بانتظار الموافقة', 'قيد المراجعة', 'معتمد', 'جديد') and z.data->>'kind' in ('جديد', 'نشاط غير مسجل') and z.created_at::date <= coalesce(public.permit_wq_date(l.doc_date), t) and private.pa_match(r.seg, q.x->>'lect', q.x->>'mosRaw', private.pa_int_days(q.x), q.x->>'time') limit 1;
          select q.x, q.o into ra, i from jsonb_array_elements(rq.data->'acts') with ordinality q(x, o) where private.pa_match(r.seg, q.x->>'lect', q.x->>'mosRaw', private.pa_int_days(q.x), q.x->>'time') limit 1; k := 'req:' || rq.id || ':' || i;
        elsif cnt > 1 then why := coalesce(why, 'أكثر من طلب بوابة يطابق الصف');
        else why := coalesce(why, 'لا نشاط ولا طلب بوابة يطابق الصف ' || r.n || ' في كتابنا'); end if;
      end if;
    end if;
    continue when p_key is not null and p_key <> k and p_key <> 'row:' || r.n;
    select state into prevst from public.permit_auto where letter_id = l.id and act_key = k; continue when prevst in ('issued', 'skipped', 'dismissed') and p_by is null or prevst = 'issued';
    -- رد آخر على الكتاب نفسه استثنى هذا الصف: لا يُلغى الاستثناء آليًا بموافقة عامة
    if q->>'d' = 'ok' and r.n > 0 then
      select w2.no into other from public.watheqa_docs w2 where w2.parent = l.id and w2.id <> w.id and w2.dir = 'in' and w2.kind = 'موافقة' and public.permit_read(w2.body, rj, null)->'rows'->(r.n::text)->>'d' in ('no', 'time', 'retime') limit 1;
      if found then why := coalesce(why, 'رد آخر على الكتاب (' || other || ') استثنى هذا الموعد، احسمه بعد قراءة الردين'); end if; end if;

    if a.id is null and ra is not null and coalesce(why, '') = '' then
      mid := private.mosque_find(dp, ra->>'mosRaw', coalesce(ra->>'area', (select min(q.area) from public.mosques_n q where q.dept = dp and private.mosque_key(q.name) = private.mosque_key(ra->>'mosRaw') and strpos(r.seg, private.pa_cmp(q.area)) > 0)));
      if mid is null then why := 'المسجد «' || coalesce(ra->>'mosRaw', '') || '» غير محدد في سجل المساجد'; end if;
      a.id := 'ap' || left(md5(l.id || k), 12); a.dept := dp; newact := true;
      a.data := jsonb_build_object('n', coalesce((select max((x.data->>'n')::int) from public.acts x where x.data->>'n' ~ '^\d{1,9}$'), 0) + 1, 'type', coalesce(nullif(ra->>'type', ''), 'درس ديني'), 'comm', coalesce(rq.data->>'comm', ''), 'mosque', coalesce(mid, ''),
        'gov', coalesce((select q.gov from public.mosques_n q where q.dept = dp and q.id = mid), ra->>'gov', ''), 'days', private.days_of(ra), 'daily', false, 'time', btrim(ra->>'time'), 'lect', regexp_replace(btrim(ra->>'lect'), '\s+', ' ', 'g'), 'title', coalesce(ra->>'title', ''),
        'start', greatest(s, t)::text, 'end', e::text, 'status', 'مجدول', 'doc', l.no, 'notes', 'أُضيف تلقائيًا من موافقة ' || w.no || ' على الطلب ط-' || rq.no);
    end if;

    -- المستثنى بنص الرد لا يصدر له تصريح ولو قرر المخوّل: له كتاب جديد. والملتبس وحده يعود للقراءة
    if q->>'d' in ('no', 'time') then why := q->>'why'; st := 'excluded'; can := false;
    elsif q->>'d' in ('retime', 'unlisted') then why := q->>'why'; can := false;
    elsif q->>'d' = 'unclear' and why is null and p_by is null then why := q->>'why'; can := true; end if;
    if why is null and ov0 is not null then why := ov0; can := true; end if;
    -- د) ما يخص النشاط
    if a.id is not null and why is null then
      if cfg->'hold' ? a.id then why := 'النشاط له حكم خاص ولا يصدر له تصريح تلقائي';
      elsif coalesce(a.data->>'status', '') <> 'مجدول' then why := 'حالة النشاط: ' || coalesce(a.data->>'status', 'غير محددة');
      elsif coalesce(a.data->>'notes', '') ~ '⚠' and p_by is null and not coalesce(cfg->'cleared' ? a.id, false) then why := 'على النشاط ملاحظة تحذير تحتاج قرارًا: ' || left(btrim(regexp_replace(substring(a.data->>'notes' from '⚠[^·]*'), '⚠', '', 'g')), 160); can := true;
      elsif coalesce(a.data->>'type', '') !~ 'درس' and m is null and m3 is null then why := 'محاضرة أو دورة: مواعيدها غير صريحة في الكتاب';
      elsif coalesce(a.data->>'rep', 'weekly') not in ('', 'weekly') and not exists (select 1 from public.permits q where q.act_id = a.id) then why := 'تكرار النشاط شهري: حدّد موعده';
      end if;
      if why is null then
        miss := array_remove(public.permit_missing(a.data || jsonb_build_object('start', s::text)), 'التاريخ');
        if cardinality(miss) > 0 then why := 'بيانات ناقصة: ' || array_to_string(miss, '، '); end if; end if;
      if why is null and gv is not null and public.wqx_norm(a.data->>'gov') <> gv then why := 'الرد من إدارة مساجد ' || gv || ' والمسجد في ' || coalesce(a.data->>'gov', 'محافظة غير محددة'); end if;
      if why is null and tab then
        select regexp_replace(name, '^مسجد\s+', '') into other from public.mosques_n where dept = dp and id = a.data->>'mosque';
        rrows := case when strpos(w.body, '|') > 0 then array(select private.pa_cmp(z) from regexp_split_to_table(w.body, '\n|(?<=\D)(?=\d{1,2}\s+[ء-ي])') z where strpos(z, '|') > 0) else null end;
        if rrows is null or cardinality(rrows) = 0 then rrows := array(select z.seg from private.pa_rows(w.body) z); end if;
        if cardinality(rrows) = 0 and nrows = 1 then rrows := array[rb]; end if;
        select count(*) into hit from unnest(rrows) z where strpos(z, private.pa_cmp(other)) > 0 and private.pa_days(replace(replace(z, private.pa_cmp(other), '|'), private.pa_cmp(a.data->>'time'), '|')) @> private.pa_int_days(a.data) and strpos(z, private.pa_cmp(a.data->>'time')) > 0;
        if hit = 0 then why := 'لم يَرِد هذا الموعد في جدول الموافقة'; end if;
      end if;
      if why is null and exists (select 1 from public.portal_accounts q where q.dept = dp and q.comm = a.data->>'comm' and q.role = 'منسق') and not exists (select 1 from public.portal_accounts q where q.dept = dp and q.comm = a.data->>'comm' and q.role = 'منسق' and not public.pa_blocked(q.phone)) then why := 'منسق الجالية موقوف'; end if;
      if why is null then
        select p2.no into other from public.permits p2 where p2.act_id = a.id and not coalesce(p2.revoked, false) and (p2.data->'book'->>'no' = l.no or p2.until >= e) limit 1;
        if found then why := 'له تصريح ساري: ' || other; st := 'skipped'; end if; end if;
      if why is null then
        select p2.no into other from public.permits p2 join public.acts x on x.id = p2.act_id where p2.dept = dp and not coalesce(p2.revoked, false) and p2.until >= greatest(s, t) and x.id <> a.id and x.data->>'mosque' = a.data->>'mosque' and coalesce(x.data->>'status', '') = 'مجدول'
           and private.pa_int_days(x.data) && private.pa_int_days(a.data) and private.pa_cmp(x.data->>'time') = private.pa_cmp(a.data->>'time') and coalesce(x.data->>'rep', 'weekly') in ('', 'weekly') limit 1;
        if found then why := 'تعارض مع التصريح ' || other || ' في المسجد والوقت نفسيهما'; end if; end if;
    end if;
    det := det || jsonb_strip_nulls(jsonb_build_object('lbl', case when a.id is null and ra is null then private.pa_row_label(dp, l.body, r.n) end, 'lect', coalesce(a.data->>'lect', ra->>'lect'), 'mosque', private.mosque_label(dp, a.data->>'mosque', a.data->>'gov'), 'seg', case when a.id is null then left(r.seg, 160) end, 'start', s, 'end', e, 'cond', v->>'cond', 'can', case when can then true end));

    if r.n > 0 and why is null and wait0 is null then update public.permit_auto x set act_key = k where x.letter_id = l.id and x.act_key <> k and (x.detail->>'row')::int = r.n and x.state in ('review', 'waiting') and not exists (select 1 from public.permit_auto y where y.letter_id = l.id and y.act_key = k); end if;
    if why is null and wait0 is null then
      begin
        if newact then insert into public.acts(id, data, dept, updated_by) values (a.id, a.data, dp, p_by) on conflict (id) do nothing; select * into a from public.acts where id = a.id; end if;
        p := private.permit_auto_issue(a, l, w, s, e, v->>'cond', p_by);
        -- الموافقة تدخل سجل «الموافقات» عند أول تصريح لها
        update public.refs f set data = jsonb_set(f.data, '{list}', (f.data->'list') || jsonb_build_array(jsonb_build_object('no', l.no, 'date', rd::text, 'subj', 'موافقة ' || coalesce(nullif(a.data->>'type', ''), 'درس ديني') || '، ' || coalesce(a.data->>'comm', ''), 'comm', coalesce(a.data->>'comm', ''), 'start', s::text, 'end', e::text, 'notes', 'رد ' || w.no || case when ren is not null then '، تجديد ' || ren else '' end)))
          where f.id = private.ref_id(dp, 'docs') and not exists (select 1 from jsonb_array_elements(f.data->'list') x where x->>'no' = l.no);
        if rq.id is not null then
          update public.requests z set data = z.data || jsonb_build_object('doc', l.no, 'permits', (case when jsonb_typeof(z.data->'permits') = 'array' then z.data->'permits' else '[]' end) || to_jsonb(p.id::text)), updated_at = now() where z.id = rq.id returning * into rq;
          -- الطلب يكتمل بصدور تصاريح كل أنشطته. «معتمد» قرار رسمي لرئيس القسم فلا يضعه النظام
          if rq.status <> 'معتمد' and jsonb_array_length(rq.data->'permits') >= jsonb_array_length(rq.data->'acts') then update public.requests z set status = 'مكتمل', data = z.data || jsonb_build_object('reply', 'صدرت الموافقة والتصريح، وهو متاح في «التصاريح» بالبوابة.', 'reply_at', now()) where z.id = rq.id; end if;
        end if;
        insert into public.permit_auto(dept, letter_id, letter_no, reply_id, reply_no, act_key, act_id, req_id, permit_id, state, reason, detail, decided_by, decided_at) values (dp, l.id, l.no, w.id, w.no, k, a.id, rq.id, p.id, 'issued', '', det || jsonb_build_object('no', p.no), p_by, case when p_by is not null then now() end)
          on conflict (letter_id, act_key) do update set reply_id = excluded.reply_id, reply_no = excluded.reply_no, act_id = excluded.act_id, req_id = excluded.req_id, permit_id = excluded.permit_id, state = 'issued', reason = '', detail = excluded.detail, updated_at = now(), decided_by = excluded.decided_by, decided_at = excluded.decided_at;
        insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (p_by, case when p_by is null then 'auto' else 'permit' end, 'permits', p.id::text, 'auto_issue', jsonb_build_object('no', p.no, 'letter', l.no, 'reply', w.no, 'act', a.id, 'start', s, 'end', e, 'cond', v->>'cond', 'ev', q->>'ev'));
        n_iss := n_iss + 1; continue;
      exception when others then why := 'لم يكتمل الإصدار: ' || left(sqlerrm, 160); end;
    end if;
    -- الصف سجل واحد دائمًا: إن عُرف نشاطه بعد أن كان بلا نشاط (أو تغيّر) ينتقل سجله ولا يُضاف سجل ثان
    if r.n > 0 then update public.permit_auto x set act_key = k, act_id = case when newact then null else a.id end where x.letter_id = l.id and x.act_key <> k and (x.detail->>'row')::int = r.n and x.state in ('review', 'waiting')
      and not exists (select 1 from public.permit_auto y where y.letter_id = l.id and y.act_key = k); end if;
    st := case when why is null then 'waiting' when st in ('skipped', 'excluded') then st else 'review' end; n_rev := n_rev + 1;
    select reason into other from public.permit_auto where letter_id = l.id and act_key = k;
    insert into public.permit_auto(dept, letter_id, letter_no, reply_id, reply_no, act_key, act_id, req_id, state, reason, detail) values (dp, l.id, l.no, w.id, w.no, k, case when newact then null else a.id end, rq.id, st, coalesce(why, wait0), det)
      on conflict (letter_id, act_key) do update set reply_id = excluded.reply_id, reply_no = excluded.reply_no, act_id = excluded.act_id, state = excluded.state, reason = excluded.reason, detail = excluded.detail, updated_at = now();
    if st in ('review', 'excluded') and other is distinct from why and p_by is null then n_cut := n_cut + (st = 'excluded')::int; msg := concat_ws(E'\n', msg, concat_ws(' · ', coalesce(det->>'lect', det->>'lbl'), det->>'mosque', why, det->>'todo')); end if;
  end loop;
  -- إشعار واحد للكتاب يجمع دروسه: إشعارات الرابط الواحد يحل آخرها محل سابقها
  if msg is not null then for u in select * from public.permit_notify_recipients() loop perform public.notify(u, 'permit_missing', case when n_cut > 0 then 'درس مستثنى من الموافقة ' else 'موافقة تحتاج مراجعتك قبل التصريح: ' end || l.no || case when n_iss > 0 then ' (صدر تصريح ' || n_iss || ' من ' || nrows || ')' else '' end, left(msg, 900), '#wq:' || w.id); end loop; end if;
  perform set_config('app.dept', '', true);
  return jsonb_build_object('issued', n_iss, 'review', n_rev);
end $$;
-- الدورة: كل ردود الموافقة الواصلة منذ التشغيل ولم تكتمل. ما نقصت بياناته يُعاد فحصه، فيصدر وحده متى اكتمل
create or replace function public.permit_auto_run() returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare cfg jsonb := private.permit_auto_cfg(); r record; o jsonb := '[]'; x jsonb;
begin
  if coalesce((cfg->>'on')::boolean, false) is not true or cfg->>'since' is null then return '{"off":true}'; end if;
  if not pg_try_advisory_xact_lock(hashtext('permit_auto_run')) then return '{"busy":true}'; end if;
  for r in select w.id, w.no from public.watheqa_docs w where w.dir = 'in' and w.kind = 'موافقة' and w.parent is not null and w.synced_at >= (cfg->>'since')::timestamptz and (public.permit_wq_date(w.doc_date) >= (cfg->>'since')::timestamptz::date - 3 or public.permit_wq_date(w.doc_date) >= (cfg->>'since')::timestamptz::date - 30 and (select min(z.received_at) from public.wqx_raw z where z.doc_id = w.id) >= (cfg->>'since')::timestamptz) and public.wq_is_jaliyat(w.subj, w.body)
             and exists (select 1 from public.watheqa_docs p where p.id = w.parent and p.dir = 'out' and p.subj ~ 'درس|دروس|محاضر|دور|حلق')
             and (not exists (select 1 from public.permit_auto a where a.letter_id = w.parent) or exists (select 1 from public.permit_auto a where a.letter_id = w.parent and a.state in ('waiting', 'review') and a.updated_at < now() - interval '10 minutes')
                  or exists (select 1 from public.permit_auto a where a.letter_id = w.parent and a.state = 'excluded' and a.reply_id <> w.id and w.synced_at > a.updated_at))
           order by w.synced_at limit 20 loop
    begin x := private.permit_auto_reply(r.id); exception when others then x := jsonb_build_object('error', left(sqlerrm, 200)); insert into public.health_events(key, source, severity, message, action) values ('permit_auto', 'التصاريح التلقائية', 'حرج', 'تعذّرت معالجة الرد ' || r.no || ': ' || left(sqlerrm, 160), 'راجع permit_auto_run') on conflict (key) do update set last_seen = now(), hits = health_events.hits + 1, message = excluded.message, status = 'مفتوح', closed_at = null; end;
    o := o || jsonb_build_array(jsonb_build_object('reply', r.no) || x);
  end loop;
  return jsonb_build_object('done', o);
end $$;
-- قرار المخوّل بالتصاريح: «أصدر» بعد قراءته المرفقات أو الملاحظة، أو «لا يحتاج». النقص والتعارض لا يُتجاوزان
create or replace function public.permit_auto_decide(p_id bigint, p_issue boolean) returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare a public.permit_auto; x jsonb;
begin
  if not coalesce(public.my_can_permit(), false) then raise exception 'إصدار التصاريح للمخوّل فقط' using errcode = '42501'; end if;
  select * into a from public.permit_auto where id = p_id and dept = public.cur_dept_strict() and state in ('review', 'waiting', 'skipped', 'excluded') for update; if not found then raise exception 'غير موجود أو محسوم' using errcode = 'P0002'; end if;
  if not p_issue then
    update public.permit_auto set state = 'dismissed', decided_by = auth.uid(), decided_at = now(), updated_at = now() where id = a.id;
    insert into public.sensitive_audit(actor, actor_role, tbl, row_key, op, new_v) values (auth.uid(), public.my_role(), 'permit_auto', a.id::text, 'dismiss', jsonb_build_object('letter', a.letter_no, 'reason', a.reason)); return '{"ok":true}'; end if;
  if a.state = 'excluded' then raise exception 'الجهة استثنت هذا الدرس، فلا يصدر له تصريح من هذه الموافقة' using errcode = '22023'; end if;
  x := private.permit_auto_reply(a.reply_id, a.act_key, auth.uid());
  select * into a from public.permit_auto where id = p_id;
  return jsonb_build_object('ok', a.state = 'issued', 'state', a.state, 'reason', a.reason, 'permit', a.permit_id, 'no', a.detail->>'no');
end $$;
-- لا يصدر تصريح يدوي أيضًا لدرس استثنته الجهة في الموافقة نفسها
create or replace function public.permit_excluded_guard() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
declare a public.permit_auto; dup text;
begin
  if new.act_id is null then return new; end if;
  select * into a from public.permit_auto x where x.act_id = new.act_id and x.letter_no = new.data->'book'->>'no' and x.detail->>'dec' in ('no', 'time') and x.state in ('excluded', 'dismissed') limit 1;
  if found then raise exception 'الموافقة % استثنت هذا الدرس: %', a.letter_no, a.reason using errcode = '22023'; end if;
  -- الدرس الواحد في الموافقة الواحدة له تصريح ساري واحد لكل موعد، من الإصدار اليدوي والتلقائي معًا
  select p.no into dup from public.permits p where p.act_id = new.act_id and p.dept = new.dept and not coalesce(p.revoked, false) and not coalesce(new.revoked, false) and coalesce(new.data->'book'->>'no', '') <> '' and p.data->'book'->>'no' = new.data->'book'->>'no' and p.data->>'time' is not distinct from new.data->>'time' limit 1;
  if dup is not null then raise exception 'لهذا الدرس تصريح ساري من الموافقة نفسها: %', dup using errcode = '23505'; end if;
  return new;
end $$;
drop trigger if exists permit_excluded_guard on public.permits;
create trigger permit_excluded_guard before insert on public.permits for each row execute function public.permit_excluded_guard();

revoke all on function private.wq_sp(text), private.wq_prayers(text), private.wq_clauses(text), private.wq_target(text, jsonb), private.wq_cond_odd(text), private.pa_row_info(text, text[], int, text), private.pa_row_label(text, text, int) from public;
revoke all on function public.permit_read(text, jsonb, text), public.wq_scope(text), public.permit_excluded_guard(), public.permit_verdict(text) from public, anon;
grant execute on function public.permit_read(text, jsonb, text), public.wq_scope(text), public.permit_verdict(text) to authenticated, service_role;

-- التصنيف: موافقة فيها استثناء موصوف تبقى موافقة، ونطاقها «جزئية». لا يُصنَّف الكتاب كله رفضًا بكلمة
create or replace function private.fn_patch(p_fn text, p_a text, p_b text) returns void language plpgsql set search_path to 'pg_catalog' as $$
declare s text;
begin
  if to_regprocedure(p_fn) is null then return; end if; s := pg_get_functiondef(to_regprocedure(p_fn));
  if position(p_b in s) > 0 then return; end if; if position(p_a in s) = 0 then raise exception 'fn_patch %: النص المتوقع غير موجود: %', p_fn, left(p_a, 60); end if;
  execute replace(s, p_a, p_b);
end $$;
revoke all on function private.fn_patch(text, text, text) from public;
-- محاضرة ليوم واحد: «مرة واحدة» بتاريخها لا «كل أسبوع»
select private.fn_patch('private.permit_auto_issue(public.acts,public.watheqa_docs,public.watheqa_docs,date,date,text,uuid)', '  insert into public.permits(data, until', '  if p_start = p_end then x := (x - ''nth'') || jsonb_build_object(''rep'', ''once'', ''once'', true, ''time'', ''مرة واحدة '' || to_char(p_start, f) || ''، '' || btrim(a->>''time''), ''dur'', ''يوم المحاضرة فقط''); end if;
  insert into public.permits(data, until');
select private.fn_patch('public.wq_classify()', 'yes := not no_ and (coalesce(new.approval,false) or', 'new.appr_scope := public.wq_scope(b); if new.appr_scope is not null then no_ := false; end if;
    yes := not no_ and (new.appr_scope is not null or coalesce(new.approval,false) or');
select private.fn_patch('public.wqx_process(integer)', '(snap ->> ''body'') ~ ok_re and (snap ->> ''body'') !~ no_re', '((snap ->> ''body'') ~ ok_re and (snap ->> ''body'') !~ no_re or public.wq_scope(snap ->> ''body'') is not null)');
select private.fn_patch('public.wqx_process(integer)', 'when ''مشروطة'' then ''conditional'' when', 'when ''مشروطة'' then ''conditional'' when ''موافقة جزئية'' then ''conditional'' when');
select private.fn_patch('public.wq_docs_merge(jsonb,text,text,bigint)', 'm.approval := (r->>''approval'')::boolean; end if;', 'm.approval := (r->>''approval'')::boolean or public.wq_scope(r->>''body'') is not null; end if;');
select private.fn_patch('public.wqx_outcome(text,text)', 'if f ? ''cancel'' then', 'if f ? ''approval'' and public.wq_scope(p_text) is not null then o := ''موافقة جزئية''; c := 0.8;
  elsif f ? ''cancel'' then');
select private.fn_patch('public.ev_wq_doc()', 't := ''✅ موافقة جديدة من وثيقة (''', 't := case when new.appr_scope is not null then ''✅ موافقة جزئية من وثيقة، فيها استثناء ('' else ''✅ موافقة جديدة من وثيقة ('' end');
select private.fn_patch('public.wqx_review_settle()', 'parent_by in (''ref'', ''human'', ''thread'')', 'parent_by in (''ref'', ''human'', ''thread'', ''wqx_thread'', ''wqx_ref'')');
do $$ begin if to_regclass('public.wqx_extract') is not null and exists (select 1 from pg_constraint where conrelid = 'public.wqx_extract'::regclass and conname = 'wqx_extract_outcome_check') then
  alter table public.wqx_extract drop constraint wqx_extract_outcome_check;
  alter table public.wqx_extract add constraint wqx_extract_outcome_check check (outcome = any (array['موافقة', 'موافقة جزئية', 'عدم موافقة', 'مشروطة', 'استكمال', 'تعديل', 'إحالة', 'تمديد', 'إلغاء', 'غير حاسم', 'طلب', 'داخلي'])); end if; end $$;

-- كل كتاب جديد يدخل طابور المرفقات من أي مسار وصل (كان مسار wqx يضيفه بلا طابور فينتظر التصريح يومًا بلا داعٍ)
create or replace function public.wq_att_enqueue() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $$
begin
  if new.id ~ '^\d{1,12}$' and new.dept is not null then insert into public.wq_att_queue(doc_id, dept, state, priority) values (new.id, new.dept, 'unchecked', 100) on conflict (doc_id) do nothing; end if;
  return null;
end $$;
revoke all on function public.wq_att_enqueue() from public, anon, authenticated;
do $$ begin if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'wq_att_queue' and column_name = 'priority') then
  drop trigger if exists wq_att_enqueue on public.watheqa_docs; create trigger wq_att_enqueue after insert on public.watheqa_docs for each row execute function public.wq_att_enqueue();
  execute 'insert into public.wq_att_queue(doc_id, dept, state, priority) select id, dept, ''unchecked'', 90 from public.watheqa_docs where id ~ ''^\d{1,12}$'' and dept is not null on conflict (doc_id) do nothing'; end if; end $$;
