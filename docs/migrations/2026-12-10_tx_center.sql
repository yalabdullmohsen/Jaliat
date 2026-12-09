-- 2026-12-10 (v225): مركز المعاملات الموحد، المرحلة الأولى (قراءة فقط، لا يغيّر أي جدول قائم ولا صلاحية).
-- «المعاملة» = كتاب وثيقة، أو موافقة (refs.docs)، أو طلب منسق (requests)، أو طلب تعديل بيانات منسق (portal_profile_requests).
-- وثيقة هي المصدر الرسمي للمراسلات: كتاب الموافقة في وثيقة الذي يطابق رقم موافقة مسجلة يُعرض مرة واحدة كمعاملة «موافقة» ومعه معرّف الكتاب (wid).
-- كل الدوال بصلاحيات المستدعي (security invoker): كل استعلام يمر بسياسات RLS والأقسام نفسها (dept_jl/cur_dept)، فلا يرى أحد إلا ما يراه في الصفحات.
-- الروابط: «مؤكد» = رابط مخزّن فعلًا (acts.data.doc، permits.act_id، bookings.data.watheqa_id/no/docs، tasks.link = #wq:، permit_grants.task_id،
--          watheqa_docs.parent/links/refs، requests.data.doc). «مقترح» = تخمين نصي يُحسب عند القراءة فقط ولا يُكتب في أي جدول.
-- المخرجات بلا أرقام مدنية ولا هواتف: أي رقم من 8 خانات فأكثر يُحجب (•••) في الجهة والموضوع والخط الزمني، والمسؤول معرّف موظف (owner) والواجهة تعرض اسمه.
-- المهل (قواعد ثابتة): موافقة بلا تصريح 3 أيام، موافقة بلا أنشطة 7، كتاب وارد بلا إجراء 7، اعتذار وارد 3، كتاب طلب بلا رد 14،
--          طلب منسق 3، تعديل بيانات 3. الكتب الأقدم من 60 يومًا بلا إجراء لا تُحسب متأخرة (أرشيف وثيقة القديم).
-- أسماء الترحيل في Supabase: tx_center_helpers، tx_center_rows، tx_center_api، tx_center_rows_setbased، tx_center_mask_digits (حجب الأرقام الطويلة)
--   (النسخة الأولى حسبت الروابط بدالة لكل صف tx_links فتجاوزت المهلة بسبب RLS لكل صف؛ استُبدلت باستعلام واحد بالمجموعات.
--    tx_links باقية في قاعدة البيانات غير مستعملة لأن نافذة الموافقة ألغت أمر الحذف؛ تُحذف بسطرها في «التراجع» متى وافق يوسف)
-- التراجع:
--   drop function if exists public.tx_timeline(text);
--   drop function if exists public.tx_list(jsonb);
--   drop function if exists public.tx_rows(text);
--   drop function if exists public.tx_links(text, text, uuid, text, date);   -- النسخة الأولى غير المستعملة
--   drop function if exists public.tx_norm(text);
--   drop function if exists public.tx_d(text);

-- ================= 1) أدوات: تاريخ نصي، تطبيع عربي =================
create or replace function public.tx_d(s text) returns date
language plpgsql immutable set search_path = public as $$
begin
  if s ~ '^\d{4}[-/]\d{1,2}[-/]\d{1,2}' then return to_date(substring(replace(s, '/', '-') from '^\d{4}-\d{1,2}-\d{1,2}'), 'YYYY-MM-DD'); end if;
  if s ~ '^\d{1,2}/\d{1,2}/\d{4}' then return to_date(substring(s from '^\d{1,2}/\d{1,2}/\d{4}'), 'DD/MM/YYYY'); end if;
  return null;
exception when others then return null;
end $$;

-- التطبيع العربي للبحث: الهمزات والألف المقصورة والتاء المربوطة والتشكيل والتطويل والأرقام العربية
create or replace function public.tx_norm(s text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(translate(lower(coalesce(s, '')), 'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩', 'اااايهوي0123456789'), '[ًٌٍَُِّْـ]', '', 'g')
$$;

-- ================= 2) صفوف المعاملات وروابطها (استعلام واحد بالمجموعات، كل جدول يُقرأ مرة واحدة) =================
-- الروابط لكل معاملة: t (act|permit|booking|task|wq|approval|request) و id و label و st (مؤكد|مقترح) و via (سبب الربط).
create or replace function public.tx_rows(p_ref text default null)
returns table(ref text, no text, src text, kind text, party text, subj text, at date, status text, owner uuid, due date, late int,
              natt int, links jsonb, next_step text, next_tok text, why text, open boolean, wid text)
language plpgsql stable security invoker set search_path = public as $$
#variable_conflict use_column
declare
  td date := (now() at time zone 'Asia/Kuwait')::date;
  NONE constant text := 'لا إجراء مطلوب';
begin
  if my_role() is null then return; end if;
  return query
  with
  W as materialized (select v.id, v.no, v.kind, v.dir, v.refs, v.links, v.parent, v.subj, v.sender, v.to_whom, v.status, v.action_state,
                            case when jsonb_typeof(v.att_meta) = 'array' then jsonb_array_length(v.att_meta) else 0 end natt,
                            coalesce(tx_d(v.doc_date), tx_d(v.created)) dt from watheqa_docs v),
  WR as materialized (select w.id, r2 rno from W w, unnest(w.refs) r2),                         -- أرقام المراجع في كل كتاب
  TR as materialized (select distinct on (k.wq_id) k.wq_id, k.state, k.by_user from wq_track k order by k.wq_id, k.at desc),
  AP as materialized (select distinct on (e->>'no') e->>'no' no, tx_d(e->>'date') dt, nullif(e->>'end', '') en, e->>'comm' comm, e->>'subj' subj
                      from refs r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.data->'list') = 'array' then r.data->'list' else '[]'::jsonb end) e
                      where r.id ~ '(^|:)docs$' and coalesce(e->>'no', '') <> ''),
  A as materialized (select a.id, a.data, a.data->>'doc' doc,
                            concat_ws(' · ', coalesce(nullif(a.data->>'title', ''), nullif(a.data->>'type', ''), 'نشاط'), nullif(split_part(a.data->>'mosque', '،', 1), ''), nullif(a.data->>'lect', '')) label,
                            a.data->>'status' = 'مجدول' and (coalesce(a.data->>'end', '') = '' or a.data->>'end' >= td::text) live from acts a),
  P as materialized (select p.id, p.no, p.act_id, p.until, coalesce(p.revoked, false) revoked from permits p),
  B as materialized (select b.id, b.day, b.status, b.data from bookings b),
  K as materialized (select k.id, k.no, k.title, k.link, k.status, k.assignee, k.due, k.status in ('جديدة', 'تم الاستلام', 'قيد التنفيذ') op from tasks k),
  G as materialized (select g.task_id, g.permit_id, g.preset->>'act_id' act_id from permit_grants g where g.task_id is not null),
  Q as materialized (select q.*, coalesce(tx_d(q.data->>'date'), (q.created_at at time zone 'Asia/Kuwait')::date) dt from requests q),
  -- المعاملات: الموافقات، ثم كتب وثيقة عدا كتاب الموافقة المسجلة، ثم طلبات المنسقين
  X as materialized (
    select x.* from (
      select 'ap:' || a.no ref, 'approval'::text src, a.no ano, (select w.id from W w where w.no = a.no order by w.dt desc nulls last limit 1) wid, null::uuid rq, a.comm, a.dt from AP a
      union all select 'wq:' || w.id, 'wq', w.no, w.id, null, null, w.dt from W w where not exists (select 1 from AP a where a.no = w.no)
      union all select 'rq:' || q.id, 'request', nullif(q.data->>'doc', ''), null, q.id, q.data->>'comm', q.dt from Q q) x
    where p_ref is null or x.ref = p_ref),
  XA as materialized (select x.ref, a.id, a.label, a.live, 'رقم الموافقة في النشاط'::text via from X x join A a on a.doc = x.ano where x.ano is not null
                      union select x.ref, a.id, a.label, a.live, 'النشاط مربوط في الكتاب' from X x join W w on w.id = x.wid join A a on a.id = any(w.links)),
  XP as materialized (select xa.ref, p.* from XA xa join P p on p.act_id = xa.id),
  E as (
    select xa.ref, 'act' t, xa.id, xa.label, 'مؤكد' st, xa.via from XA xa
    union all select xp.ref, 'permit', xp.id::text, 'تصريح ' || coalesce(xp.no, '') || case when xp.revoked then ' (ملغى)' else ' حتى ' || coalesce(xp.until::text, '') end, 'مؤكد', 'تصريح النشاط' from XP xp
    union all select x.ref, 'booking', b.id::text, coalesce(nullif(b.data->>'title', ''), 'حجز قاعة') || ' · ' || b.day || ' · ' || coalesce(b.status, ''), 'مؤكد', 'الحجز مربوط بالكتاب'
      from X x join B b on b.data->>'watheqa_id' = x.wid or (x.ano is not null and (b.data->>'watheqa_no' = x.ano or b.data->'watheqa_docs' ? x.ano))
    union all select x.ref, 'task', k.id::text, 'مهمة ' || coalesce(k.no::text, '') || ': ' || left(coalesce(k.title, ''), 70), 'مؤكد', 'مهمة الكتاب'
      from X x join K k on k.link = '#wq:' || x.wid or (x.rq is not null and k.link = '#req:' || x.rq)
    union all select y.ref, 'task', k.id::text, 'مهمة ' || coalesce(k.no::text, '') || ': ' || left(coalesce(k.title, ''), 70), 'مؤكد', 'مهمة إصدار التصريح'
      from (select xp.ref, g.task_id from XP xp join G g on g.permit_id = xp.id union select xa.ref, g.task_id from XA xa join G g on g.act_id = xa.id) y join K k on k.id = y.task_id
    -- كتب وثيقة: الأصل، اللاحقة، المربوطة يدويًا، التي تذكر الرقم مرجعًا، والتي يذكرها الكتاب مرجعًا
    union all select y.ref, 'wq', v.id, coalesce(v.kind, 'كتاب') || ' ' || coalesce(v.no, ''), 'مؤكد', y.via from (
        select x.ref, w.parent id, 'الكتاب الأصل'::text via from X x join W w on w.id = x.wid where w.parent is not null
        union all select x.ref, v.id, 'كتاب لاحق (رد أو متابعة)' from X x join W v on v.parent = x.wid
        union all select x.ref, l, 'مربوط في الكتاب' from X x join W w on w.id = x.wid cross join unnest(w.links) l
        union all select x.ref, wr.id, 'يذكر الرقم مرجعًا' from X x join WR wr on wr.rno = x.ano
        union all select x.ref, v.id, 'مرجع في الكتاب' from X x join WR wr on wr.id = x.wid join W v on v.no = wr.rno
        union all select x.ref, v.id, 'كتاب الموافقة في وثيقة' from X x join W v on v.no = x.ano where x.src = 'request') y
      join W v on v.id = y.id where v.id is distinct from (select x.wid from X x where x.ref = y.ref)
    union all select y.ref, 'approval', a.no, 'موافقة ' || a.no || coalesce(' · ' || nullif(a.comm, ''), ''), 'مؤكد', y.via from (
        select x.ref, wr.rno no, 'مرجع في الكتاب'::text via from X x join WR wr on wr.id = x.wid
        union all select x.ref, x.ano, 'رقم الموافقة في الطلب' from X x where x.src = 'request' and x.ano is not null) y
      join AP a on a.no = y.no where y.ref <> 'ap:' || a.no
    union all select x.ref, 'request', q.id::text, 'طلب منسق ط-' || coalesce(q.no::text, ''), 'مؤكد', 'رقم الموافقة في الطلب'
      from X x join Q q on q.data->>'doc' = x.ano where x.ano is not null and q.id is distinct from x.rq
    -- مقترحات تُحسب عند القراءة فقط ولا تُكتب في أي جدول
    union all select x.ref, 'wq', v.id, coalesce(v.kind, 'كتاب') || ' ' || coalesce(v.no, ''), 'مقترح', 'رقم المرجع بترتيب معكوس'
      from X x join WR wr on wr.id = x.wid join W v on v.no = split_part(wr.rno, '-', 2) || '-' || split_part(wr.rno, '-', 1) where wr.rno ~ '^\d+-\d+$' and v.id <> x.wid
    union all select s.ref, 'act', s.id, s.label, 'مقترح', 'نفس الجالية بلا رقم موافقة' from (
        select x.ref, a.id, a.label, row_number() over (partition by x.ref order by a.id) rn from X x join A a
          on a.data->>'comm' = trim(split_part(x.comm, ' - ', 1)) and coalesce(a.doc, '') = '' and a.live
        where x.src = 'approval' and nullif(trim(split_part(x.comm, ' - ', 1)), '') is not null and not exists (select 1 from XA xa where xa.ref = x.ref)) s where s.rn <= 5
    union all select s.ref, 'approval', s.no, s.label, 'مقترح', 'موافقة لاحقة لنفس الجالية' from (
        select x.ref, a.no, 'موافقة ' || a.no || coalesce(' · ' || nullif(a.comm, ''), '') label, row_number() over (partition by x.ref order by a.dt) rn
        from X x join AP a on split_part(a.comm, ' - ', 1) = x.comm and a.dt between x.dt and x.dt + 60
        where x.src = 'request' and x.ano is null and nullif(x.comm, '') is not null) s where s.rn <= 3
  ),
  L as (select d.ref, jsonb_agg(jsonb_build_object('t', d.t, 'id', d.id, 'label', d.label, 'st', d.st, 'via', d.via)
                 order by case d.st when 'مؤكد' then 0 else 1 end, array_position(array['approval','wq','request','act','permit','booking','task'], d.t), d.label) lk
        from (select distinct on (e.ref, e.t, e.id) e.* from E e where e.id is not null order by e.ref, e.t, e.id, case e.st when 'مؤكد' then 0 else 1 end) d group by d.ref),
  -- حالة الموافقة: أنشطتها الجارية وتصاريحها
  S as (select xa.ref, count(*) filter (where xa.via = 'رقم الموافقة في النشاط') nall,
               count(*) filter (where xa.live and xa.via = 'رقم الموافقة في النشاط') nlive,
               count(*) filter (where xa.live and xa.via = 'رقم الموافقة في النشاط' and not exists (select 1 from P p where p.act_id = xa.id and not p.revoked)) npend,
               min(xa.id) filter (where xa.live and xa.via = 'رقم الموافقة في النشاط' and not exists (select 1 from P p where p.act_id = xa.id and not p.revoked)) pend_act
        from XA xa group by xa.ref),
  PE as (select distinct on (xp.ref) xp.ref, xp.id pid, xp.until from XP xp where not xp.revoked and xp.until >= td order by xp.ref, xp.until),
  OW as (select distinct on (y.ref) y.ref, k.assignee from (
            select e.ref, e.id::uuid kid from E e where e.t = 'task' and e.st = 'مؤكد') y join K k on k.id = y.kid where k.op order by y.ref, k.due nulls last),
  R as (
    -- 1) الموافقات
    select x.ref, a.no, x.src, 'موافقة'::text kind, a.comm party, coalesce(nullif(a.subj, ''), 'موافقة') subj, coalesce(a.dt, w.dt) at,
      case when a.en < td::text then 'منتهية' when coalesce(s.nall, 0) = 0 then 'بلا أنشطة مسجلة' when s.npend > 0 then 'بانتظار التصريح' else 'سارية' end status,
      coalesce(ow.assignee, tr.by_user) owner,
      case when a.en < td::text then null when coalesce(s.nall, 0) = 0 then a.dt + 7 when s.npend > 0 then a.dt + 3 when pe.until <= td + 14 then pe.until end due,
      coalesce(w.natt, 0) natt, coalesce(l.lk, '[]'::jsonb) links,
      case when a.en < td::text and s.nlive > 0 then 'متابعة التجديد' when a.en < td::text then NONE when coalesce(s.nall, 0) = 0 then 'تسجيل الأنشطة من الموافقة'
           when s.npend > 0 then 'إصدار التصريح' when pe.until <= td + 14 then 'تجديد الموافقة قبل انتهاء التصريح' else NONE end next_step,
      case when a.en < td::text and s.nlive > 0 then coalesce('wq:' || w.id, 'doc:' || a.no) when a.en < td::text then null when coalesce(s.nall, 0) = 0 then coalesce('wq:' || w.id, 'doc:' || a.no)
           when s.npend > 0 then 'pact:' || s.pend_act when pe.until <= td + 14 then 'permit:' || pe.pid end next_tok,
      case when a.en < td::text and s.nlive > 0 then 'انتهت الموافقة ولها ' || s.nlive || ' نشاط ما زال مجدولًا' when a.en < td::text then 'انتهت مدة الموافقة'
           when coalesce(s.nall, 0) = 0 then 'لا نشاط في النظام يحمل رقم هذه الموافقة' when s.npend > 0 then s.npend || ' نشاط جارٍ بلا تصريح'
           when pe.until <= td + 14 then 'أقرب تصريح ينتهي ' || pe.until else 'الأنشطة لها تصاريح سارية' end why,
      x.wid
    from X x join AP a on x.src = 'approval' and a.no = x.ano
    left join W w on w.id = x.wid left join TR tr on tr.wq_id = x.wid
    left join S s on s.ref = x.ref left join PE pe on pe.ref = x.ref left join OW ow on ow.ref = x.ref left join L l on l.ref = x.ref
    -- 2) كتب وثيقة
    union all
    select x.ref, w.no, x.src,
      case w.kind when 'وارد' then 'كتاب وارد' when 'صادر' then 'كتاب صادر' when 'طلب' then 'كتاب طلب' when 'رد' then 'رد وارد' when 'رفض' then 'اعتذار وارد'
                  when 'داخلي' then 'مذكرة داخلية' when 'موافقة' then 'موافقة غير مسجلة' else coalesce(w.kind, 'كتاب') end,
      trim(regexp_replace(regexp_replace(coalesce(case when w.dir = 'out' then w.to_whom else w.sender end, ''), '#?\d{7,}', '', 'g'),
           '^\s*(السيد|السيدة)?\s*(الفاضل|الفاضلة)?\s*|\s*(المحترم|المحترمة)\s*$', '', 'g')),
      left(coalesce(w.subj, ''), 200), w.dt,
      case when tr.state = 'done' then 'منجز' when w.status = 'مكتمل' then 'مكتمل' when tr.state = 'follow' then 'قيد المتابعة'
           else coalesce(nullif(w.action_state, ''), nullif(w.status, ''), 'جديد') end,
      coalesce(ow.assignee, tr.by_user),
      case when w.kind in ('موافقة', 'رفض') then w.dt + 3 when w.dir = 'out' then w.dt + 14 else w.dt + 7 end,
      w.natt, coalesce(l.lk, '[]'::jsonb),
      case when tr.state = 'done' or w.status = 'مكتمل' or w.dt is null or w.dt < td - 60 then NONE
           when w.kind = 'موافقة' then 'تسجيل الموافقة'
           when w.kind = 'رفض' and coalesce(w.action_state, '') <> 'تم الرد' then 'إبلاغ المنسق بالاعتذار'
           when w.dir = 'out' and w.kind in ('طلب', 'صادر') and coalesce(w.action_state, '') <> 'تم الرد'
                and not exists (select 1 from W v where v.parent = w.id) and not exists (select 1 from WR wr where wr.rno = w.no) then 'متابعة الرد على الكتاب'
           when w.dir = 'in' and coalesce(w.action_state, '') in ('غير مقروء', 'لم يُتخذ إجراء') then 'دراسة الكتاب واتخاذ إجراء'
           else NONE end,
      'wq:' || w.id,
      case when tr.state = 'done' then 'وُسم منجزًا في متابعة الكتب' when w.status = 'مكتمل' then 'مكتمل في وثيقة'
           when w.dt is null or w.dt < td - 60 then 'كتاب أقدم من 60 يومًا (أرشيف)'
           when w.kind = 'موافقة' then 'موافقة في وثيقة لم تُسجَّل في الموافقات'
           when w.kind = 'رفض' then 'اعتذار وارد'
           when w.dir = 'out' and w.kind in ('طلب', 'صادر') then 'لا رد مسجل على الكتاب'
           else 'حالته في وثيقة: ' || coalesce(nullif(w.action_state, ''), nullif(w.status, ''), 'جديد') end,
      w.id
    from X x join W w on x.src = 'wq' and w.id = x.wid left join TR tr on tr.wq_id = w.id left join OW ow on ow.ref = x.ref left join L l on l.ref = x.ref
    -- 3) طلبات المنسقين
    union all
    select x.ref, 'ط-' || coalesce(q.no::text, ''), x.src, 'طلب منسق',
      concat_ws(' · ', nullif(q.data->>'org', ''), nullif(q.data->>'comm', ''), nullif(q.data->>'coord', '')),
      coalesce(nullif(q.data->>'subj', ''), 'طلب منسق'), q.dt, coalesce(q.status, 'جديد'), ow.assignee, q.dt + 3,
      case when jsonb_typeof(q.files) = 'array' then jsonb_array_length(q.files) else 0 end, coalesce(l.lk, '[]'::jsonb),
      case when coalesce(q.status, 'جديد') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') then 'البت في الطلب'
           when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' then 'ربط رقم الموافقة' else NONE end,
      'req:' || q.id,
      case when coalesce(q.status, 'جديد') not in ('معتمد', 'مرفوض', 'مكتمل', 'ملغى') then 'الطلب بحالة «' || coalesce(q.status, 'جديد') || '»'
           when q.status = 'معتمد' and coalesce(q.data->>'doc', '') = '' then 'معتمد بلا رقم موافقة' else 'أُغلق الطلب' end,
      null::text
    from X x join Q q on x.src = 'request' and q.id = x.rq left join OW ow on ow.ref = x.ref left join L l on l.ref = x.ref
    -- 4) طلبات تعديل بيانات المنسقين/الخطباء من البوابة (بلا البيانات نفسها: قد تحوي رقمًا مدنيًا أو هاتفًا)
    union all
    select 'pp:' || g.id, 'ت-' || left(g.id::text, 6), 'profile', 'تعديل بيانات منسق', coalesce(g.comm, ''),
      'طلب تعديل بيانات ' || case when g.khatib then 'خطيب' else 'منسق' end, (g.created_at at time zone 'Asia/Kuwait')::date,
      case g.status when 'pending' then 'بانتظار البت' when 'approved' then 'معتمد' when 'rejected' then 'مرفوض' else coalesce(g.status, '') end,
      g.decided_by, (g.created_at at time zone 'Asia/Kuwait')::date + 3, 0, '[]'::jsonb,
      case when g.status = 'pending' then 'اعتماد التعديل أو رفضه' else NONE end, 'portal',
      case when g.status = 'pending' then 'طلب تعديل بلا قرار' else 'تم البت' end, null::text
    from portal_profile_requests g where p_ref is null or p_ref = 'pp:' || g.id
  )
  -- أي رقم من 8 خانات فأكثر (رقم مدني أو هاتف في موضوع الكتاب) يُحجب في المخرجات
  select r.ref, r.no, r.src, r.kind, regexp_replace(r.party, '\d{8,}', '•••', 'g'), regexp_replace(r.subj, '\d{8,}', '•••', 'g'), r.at, r.status, r.owner,
         case when r.next_step <> NONE then r.due end,
         case when r.next_step <> NONE and r.due < td then td - r.due else 0 end,
         r.natt, r.links, r.next_step, case when r.next_step <> NONE then r.next_tok end, r.why, r.next_step <> NONE, r.wid
  from R r;
end $$;

-- ================= 3) الواجهة: القائمة بفلاتر، والخط الزمني =================
-- p_filter: src (approval|wq|request|profile)، status، late (true)، open (true)، owner (uuid أو me)، q (بحث عربي مطبّع)، ref، limit (افتراضي 1500)
create or replace function public.tx_list(p_filter jsonb default '{}'::jsonb)
returns table(ref text, no text, src text, kind text, party text, subj text, at date, status text, owner uuid, due date, late int,
              natt int, links jsonb, next_step text, next_tok text, why text, open boolean, wid text, nconf int, nsug int)
language sql stable security invoker set search_path = public as $$
  with f as (select coalesce(p_filter, '{}'::jsonb) j),
  q as (select array_remove(regexp_split_to_array(tx_norm(trim(f.j->>'q')), '\s+'), '') w from f)
  select r.*, (select count(*)::int from jsonb_array_elements(r.links) e where e->>'st' = 'مؤكد'),
              (select count(*)::int from jsonb_array_elements(r.links) e where e->>'st' = 'مقترح')
  from tx_rows(nullif((select j->>'ref' from f), '')) r, f, q
  where (coalesce(f.j->>'src', '') = '' or r.src = f.j->>'src')
    and (coalesce(f.j->>'status', '') = '' or r.status = f.j->>'status')
    and (not coalesce((f.j->>'late')::boolean, false) or r.late > 0)
    and (not coalesce((f.j->>'open')::boolean, false) or r.open)
    and (coalesce(f.j->>'owner', '') = '' or r.owner = case when f.j->>'owner' = 'me' then auth.uid() else (f.j->>'owner')::uuid end)
    and (coalesce(array_length(q.w, 1), 0) = 0 or (select bool_and(tx_norm(concat_ws(' ', r.no, r.kind, r.party, r.subj, r.status, r.next_step)) like '%' || x || '%') from unnest(q.w) x))
  order by r.late desc, r.open desc, r.at desc nulls last, r.ref
  limit greatest(1, least(coalesce((p_filter->>'limit')::int, 1500), 5000))
$$;

-- الخط الزمني من السجلات الحقيقية: تواريخ الكتاب والموافقة والتصاريح والحجوزات والمهام والطلب وسجل audit، كل حدث بمصدره.
-- يعيد { tx: المعاملة، events: [{at, title, detail, src, who, tok, future}], next: {step, tok, why} } أو null إن لم تكن مرئية للمستدعي.
create or replace function public.tx_timeline(p_ref text)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare
  r record; t date := (now() at time zone 'Asia/Kuwait')::date; ev jsonb;
  ids_act text[]; ids_pm text[]; ids_bk text[]; ids_tk text[]; ids_wq text[]; rq uuid; pp uuid; apno text;
  kw text := 'Asia/Kuwait';
begin
  if my_role() is null or coalesce(p_ref, '') = '' then return null; end if;
  select * into r from tx_list(jsonb_build_object('ref', p_ref)) limit 1;
  if not found then return null; end if;
  select coalesce(array_agg(e->>'id') filter (where e->>'t' = 'act'), '{}'), coalesce(array_agg(e->>'id') filter (where e->>'t' = 'permit'), '{}'),
         coalesce(array_agg(e->>'id') filter (where e->>'t' = 'booking'), '{}'), coalesce(array_agg(e->>'id') filter (where e->>'t' = 'task'), '{}'),
         coalesce(array_agg(e->>'id') filter (where e->>'t' = 'wq'), '{}')
    into ids_act, ids_pm, ids_bk, ids_tk, ids_wq
  from jsonb_array_elements(r.links) e where e->>'st' = 'مؤكد';
  if r.src = 'request' then rq := substr(p_ref, 4)::uuid; end if;
  if r.src = 'profile' then pp := substr(p_ref, 4)::uuid; end if;
  if r.src = 'approval' then apno := r.no; end if;

  with e(at, title, detail, src, who, tok) as (
    -- كتاب وثيقة الأساسي
    select tx_d(w.doc_date)::text, 'تاريخ الكتاب ' || coalesce(w.no, ''), left(coalesce(w.subj, ''), 140), 'وثيقة', null::uuid, 'wq:' || w.id from watheqa_docs w where w.id = r.wid
    union all select replace(left(w.last_action, 16), '/', '-'), 'آخر إجراء مسجل في وثيقة', coalesce(nullif(w.action_state, ''), w.status), 'وثيقة', null, 'wq:' || w.id
      from watheqa_docs w where w.id = r.wid and w.last_action ~ '^\d{4}/\d{2}/\d{2}'
    union all select to_char(k.at at time zone kw, 'YYYY-MM-DD"T"HH24:MI'), case k.state when 'done' then 'وُسم الكتاب منجزًا' when 'follow' then 'وُسم الكتاب للمتابعة' else k.state end,
           coalesce(k.note, ''), 'متابعة الكتب', k.by_user, 'wq:' || k.wq_id from wq_track k where k.wq_id = r.wid
    -- الموافقة المسجلة
    union all select x.d, x.title, coalesce(e2->>'comm', ''), 'الموافقات', null, 'doc:' || apno
      from refs rf cross join lateral jsonb_array_elements(case when jsonb_typeof(rf.data->'list') = 'array' then rf.data->'list' else '[]'::jsonb end) e2
      cross join lateral (values (e2->>'date', 'تاريخ الموافقة ' || apno), (e2->>'start', 'بداية سريان الموافقة'), (e2->>'end', 'نهاية سريان الموافقة')) x(d, title)
      where apno is not null and rf.id ~ '(^|:)docs$' and e2->>'no' = apno and coalesce(x.d, '') ~ '^\d{4}-\d{2}-\d{2}'
    -- الكتب المرتبطة المؤكدة
    union all select coalesce(tx_d(w.doc_date), tx_d(w.created))::text, 'كتاب مرتبط: ' || coalesce(w.kind, '') || ' ' || coalesce(w.no, ''), left(coalesce(w.subj, ''), 140), 'وثيقة', null, 'wq:' || w.id
      from watheqa_docs w where w.id = any(ids_wq)
    -- التصاريح
    union all select to_char(p.issued_at at time zone kw, 'YYYY-MM-DD"T"HH24:MI'), 'إصدار التصريح ' || coalesce(p.no, ''), coalesce(p.data->>'mosque', ''), 'التصاريح', p.issued_by, 'permit:' || p.id
      from permits p where p.id::text = any(ids_pm)
    union all select p.until::text, case when coalesce(p.revoked, false) then 'التصريح ' || coalesce(p.no, '') || ' ملغى' else 'انتهاء التصريح ' || coalesce(p.no, '') end, '', 'التصاريح', null, 'permit:' || p.id
      from permits p where p.id::text = any(ids_pm) and p.until is not null
    -- الحجوزات
    union all select to_char(b.created_at at time zone kw, 'YYYY-MM-DD"T"HH24:MI'), 'تسجيل حجز القاعة', coalesce(b.data->>'title', ''), 'الحجوزات', b.created_by, 'bk:' || b.id from bookings b where b.id::text = any(ids_bk)
    union all select b.day::text, 'موعد الحجز (' || coalesce(b.status, '') || ')', coalesce(b.hall, ''), 'الحجوزات', null, 'bk:' || b.id from bookings b where b.id::text = any(ids_bk)
    -- المهام
    union all select to_char(k.created_at at time zone kw, 'YYYY-MM-DD"T"HH24:MI'), 'إنشاء المهمة ' || coalesce(k.no::text, ''), left(coalesce(k.title, ''), 140), 'المهام', k.assigner, 'task:' || k.id from tasks k where k.id::text = any(ids_tk)
    union all select to_char(k.done_at at time zone kw, 'YYYY-MM-DD"T"HH24:MI'), 'إنجاز المهمة ' || coalesce(k.no::text, ''), coalesce(k.done_note, ''), 'المهام', k.assignee, 'task:' || k.id from tasks k where k.id::text = any(ids_tk) and k.done_at is not null
    union all select k.due::text, 'موعد المهمة ' || coalesce(k.no::text, ''), k.status, 'المهام', k.assignee, 'task:' || k.id from tasks k where k.id::text = any(ids_tk) and k.done_at is null and k.due is not null
    -- طلب المنسق وطلب تعديل البيانات
    union all select to_char(q.created_at at time zone kw, 'YYYY-MM-DD"T"HH24:MI'), 'ورود الطلب', coalesce(q.data->>'subj', ''), 'طلبات المنسقين', q.created_by, 'req:' || q.id from requests q where q.id = rq
    union all select to_char(q.updated_at at time zone kw, 'YYYY-MM-DD"T"HH24:MI'), 'آخر تحديث للطلب', coalesce(q.status, ''), 'طلبات المنسقين', null, 'req:' || q.id from requests q where q.id = rq and q.updated_at > q.created_at + interval '1 minute'
    union all select to_char(g.created_at at time zone kw, 'YYYY-MM-DD"T"HH24:MI'), 'ورود طلب التعديل من البوابة', coalesce(g.comm, ''), 'البوابة', null, 'portal' from portal_profile_requests g where g.id = pp
    union all select to_char(g.decided_at at time zone kw, 'YYYY-MM-DD"T"HH24:MI'), 'البت في طلب التعديل', coalesce(g.status, ''), 'البوابة', g.decided_by, 'portal' from portal_profile_requests g where g.id = pp and g.decided_at is not null
    -- سجل التدقيق للكيانات المرتبطة (أحدث 40)
    union all select * from (select to_char(a.at at time zone kw, 'YYYY-MM-DD"T"HH24:MI'),
           case a.action when 'INSERT' then 'إضافة' when 'UPDATE' then 'تعديل' when 'DELETE' then 'حذف' else a.action end || ' ' ||
           case a.tbl when 'acts' then 'نشاط' when 'permits' then 'تصريح' when 'bookings' then 'حجز' when 'tasks' then 'مهمة' when 'requests' then 'طلب' when 'refs' then 'الموافقات' else a.tbl end,
           left(coalesce(a.summary, ''), 140), 'سجل التدقيق', a.user_id,
           case a.tbl when 'acts' then 'act:' || a.row_id when 'permits' then 'permit:' || a.row_id when 'bookings' then 'bk:' || a.row_id when 'tasks' then 'task:' || a.row_id when 'requests' then 'req:' || a.row_id end
      from audit a
      where (a.tbl = 'acts' and a.row_id = any(ids_act)) or (a.tbl = 'permits' and a.row_id = any(ids_pm)) or (a.tbl = 'bookings' and a.row_id = any(ids_bk))
         or (a.tbl = 'tasks' and a.row_id = any(ids_tk)) or (a.tbl = 'requests' and a.row_id = rq::text)
         or (apno is not null and a.tbl = 'refs' and a.row_id ~ '(^|:)docs$' and a.summary like '%' || apno || '%')
      order by a.at desc limit 40) au
  )
  select coalesce(jsonb_agg(jsonb_build_object('at', at, 'title', regexp_replace(title, '\d{8,}', '•••', 'g'), 'detail', regexp_replace(detail, '\d{8,}', '•••', 'g'), 'src', src, 'who', who, 'tok', tok, 'future', left(at, 10) > t::text) order by at, title), '[]'::jsonb)
    into ev from e where at is not null and at <> '';

  return jsonb_build_object('tx', to_jsonb(r) - 'links', 'links', r.links, 'events', ev,
                            'next', jsonb_build_object('step', r.next_step, 'tok', r.next_tok, 'why', r.why, 'due', r.due, 'late', r.late));
end $$;

revoke all on function public.tx_d(text) from public, anon;
revoke all on function public.tx_norm(text) from public, anon;
revoke all on function public.tx_rows(text) from public, anon;
revoke all on function public.tx_list(jsonb) from public, anon;
revoke all on function public.tx_timeline(text) from public, anon;
grant execute on function public.tx_d(text), public.tx_norm(text), public.tx_rows(text), public.tx_list(jsonb), public.tx_timeline(text) to authenticated;

-- ================= الاختبار (10/12/2026، بتقليد الأدوار داخل DO ينتهي بـ raise exception فلا يبقى أي أثر؛ أعداد مجمّعة فقط) =================
-- لكل دور: set_config('request.jwt.claims', {sub, role:authenticated}) ثم set local role authenticated، و«المدير على القسم النسائي» بتعديل view_dept داخل المعاملة الملغاة.
--   مدير (all):            478 معاملة = 132 موافقة + 346 كتاب وثيقة، طلبات 0، تعديلات 0 | مفتوحة 110، متأخرة 100 | روابط مؤكدة 624، مقترحة 5 | أرقام 8+ خانات 0 | ~250 ms
--   مدير القسم (com_m):    478 | 110 | 100 | 624/5 | 0
--   موظف (com_m):          478 | 110 | 100 | 603/5 | 0  (أقل روابط: مهام لا يراها)
--   اطلاع (القسم النسائي):  0  (لا بيانات للقسم النسائي حاليًا: refs daw_w:docs فارغة ولا كتب daw_w)
--   مدير على القسم النسائي: 0
--   anon: مرفوض (insufficient_privilege)
--   الخط الزمني لموافقة: 81 حدثًا للمدير و46 للموظف (~150 ms)، مصادر: وثيقة، الموافقات، التصاريح، سجل التدقيق؛ لا أرقام طويلة في العنوان أو التفاصيل.
--   الخطوات المقترحة (مدير): إصدار التصريح 49، تسجيل الأنشطة من الموافقة 29، متابعة الرد على الكتاب 24، متابعة التجديد 9، تسجيل الموافقة 1، إبلاغ المنسق بالاعتذار 1.
