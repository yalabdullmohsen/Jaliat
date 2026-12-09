-- 2026-12-10 (v244): مركز المعاملات، تصنيف «تاريخية — تحتاج إغلاقًا إداريًا» والإغلاق الإداري البشري. ترحيل إضافي:
-- جدول جديد إلحاقي (tx_admin_close) ودالتا كتابة، ودالة قراءة جديدة tx_list_cls، وإعادة تعريف tx_list بالأعمدة نفسها لتمر بها
-- (create or replace بلا حذف ولا تغيير نوع؛ tx_rows وtx_timeline وكل الجداول القائمة كما هي، وtx_timeline يرث التصنيف لأنه يقرأ tx_list).
-- أسماء الترحيلات في Supabase: tx_admin_close_table، tx_list_cls
-- (المحاولة الأولى بـ drop function tx_list لإضافة عمودين ألغتها نافذة الموافقة، فصارت الأعمدة الجديدة في tx_list_cls)
--
-- لماذا (تحقق بالبيانات الحقيقية، 10/12/2026، بتقليد دور المدير، أعداد مجمّعة فقط):
--   المتأخر 100 = إصدار التصريح 49 (45 أقدم من 90 يومًا، 4 بين 30 و90) + تسجيل الأنشطة من الموافقة 29 (15 >90، 12 بين 30–90، 2 <30)
--                 + متابعة الرد على الكتاب 20 (13 بين 30–60، 7 <30) + تسجيل الموافقة 1 + إبلاغ المنسق بالاعتذار 1.
--   الـ49 «تنتظر تصريحًا»: كلها سارية (نهايتها في المستقبل، لا منتهية بينها)، بتاريخ 6–9/2026، لها 155 نشاطًا مجدولًا لم يصدر لها أي تصريح قط؛
--   وأول تصريح في النظام صدر 20/10/2026، فهي كلها سابقة لبدء تتبع التصاريح (التصاريح الورقية قبلها غير مسجلة).
--   الرادار والالتزامات يستثنيانها أصلًا بالحد نفسه (settings.permit_epoch)، فمركز المعاملات وحده كان يعدّها متأخرة.
--   «تسجيل الأنشطة»: 26 من 29 موافقة سابقة لبدء التتبع، و3 بعده وقبل permit_epoch.
--   الموافقات المنتهية: 19 (لا تُعد متأخرة ولا «تنتظر تصريحًا»)، منها 9 لها أنشطة ما زالت مجدولة ← «متابعة التجديد» بلا مهلة.
--
-- القواعد بعد الترحيل (في tx_list، بلا تغيير في tx_rows):
--   1) الموافقة المنتهية (tx_d(end) < اليوم) لا تُعد «بانتظار التصريح» ولا «بلا أنشطة» مهما كانت حالة أنشطتها (حارس احتياطي؛ صفر حالات اليوم).
--   2) «تاريخية — تحتاج إغلاقًا إداريًا»: موافقة بانتظار التصريح أو بلا أنشطة، تاريخها قبل بدء نظام التصاريح
--      (settings.permit_epoch، الحد نفسه في radar_items وobligations_list؛ وإن غاب فاليوم − 45 كما فيهما).
--      تبقى مفتوحة (لا يُغلق شيء تلقائيًا ولا يصدر تصريح)، لكن بلا مهلة ولا تأخير، وخطوتها «مراجعة وإغلاق إداري».
--      الرمز (next_tok) يبقى كما هو ليتمكن الموظف من إصدار التصريح بنفسه إن تحقق أن النشاط ما زال قائمًا.
--   3) «مغلقة إداريًا»: آخر قرار لها في tx_admin_close = close. تخرج من المتأخر والمفتوح، ولا تظهر إلا بالفلتر cls = closed أو بالمرجع.
--   النتيجة (مدير): متأخرة 100 ← 22 (تأخير فعلي: متابعة الرد 20، تسجيل موافقة 1، إبلاغ اعتذار 1)، تاريخية 78 (49 + 29)، مغلقة إداريًا 0.
--   cls لكل صف: late | hist | open | closed | done. فلاتر جديدة: cls، closed (true لإظهار المغلق مع الباقي).
--
-- التراجع (بالترتيب):
--   أعد تنفيذ create or replace function public.tx_list كما في docs/migrations/2026-12-10_tx_center.sql (القسم 3)؛
--   drop function if exists public.tx_list_cls(jsonb);
--   drop function if exists public.tx_admin_reopen(text, text), public.tx_admin_close(text, text);
--   drop table if exists public.tx_admin_close;   -- يحذف سجل قرارات الإغلاق: لا تنفّذه إلا بموافقة يوسف

-- ================= 1) سجل الإغلاق الإداري: إلحاقي فقط (لا تعديل ولا حذف)، آخر قرار للمرجع هو النافذ =================
create table if not exists public.tx_admin_close (
  id bigint generated always as identity primary key,
  ref text not null check (ref ~ '^(ap|wq|rq|pp):.+'),
  action text not null default 'close' check (action in ('close', 'reopen')),
  reason text not null check (length(btrim(reason)) >= 5),
  by uuid not null default auth.uid(),
  at timestamptz not null default now(),
  dept text not null default public.cur_dept()
);
create index if not exists tx_admin_close_ref on public.tx_admin_close (dept, ref, at desc);
alter table public.tx_admin_close enable row level security;
-- قراءة لأهل القسم فقط؛ لا سياسة إدراج ولا تعديل ولا حذف: الكتابة عبر الدالتين فقط
create policy tac_read on public.tx_admin_close for select to authenticated
  using ((select my_role()) is not null and dept = (select cur_dept()) and (select dept_ok((select cur_dept()))));
revoke all on public.tx_admin_close from anon, public, authenticated;
grant select on public.tx_admin_close to authenticated;

-- آخر قرار نافذ لمرجع في القسم الحالي
-- (security definer بفحص صريح: الدور، القسم، وجود المرجع في قسم المستدعي؛ لا يغيّر أي سجل أصلي، يُلحق سطرًا فقط)
create or replace function public.tx_admin_close(p_ref text, p_reason text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  r text := btrim(coalesce(p_ref, '')); why text := btrim(coalesce(p_reason, '')); d text := cur_dept();
  ok boolean := false; last text; k text; v text;
begin
  if auth.uid() is null or my_role() is null or my_role() not in ('admin', 'editor') then
    raise exception 'الإغلاق الإداري للمدير أو المحرر في القسم' using errcode = '42501'; end if;
  if not dept_ok(d) then raise exception 'القسم غير متاح لك' using errcode = '42501'; end if;
  if length(why) < 5 then raise exception 'سبب الإغلاق إلزامي (5 أحرف على الأقل)'; end if;
  if r !~ '^(ap|wq|rq|pp):.+' then raise exception 'مرجع معاملة غير صالح'; end if;
  k := split_part(r, ':', 1); v := substr(r, length(k) + 2);
  -- المرجع موجود فعلًا وفي قسم المستدعي
  if k = 'ap' then
    ok := exists (select 1 from refs x cross join lateral jsonb_array_elements(case when jsonb_typeof(x.data->'list') = 'array' then x.data->'list' else '[]'::jsonb end) e
                  where x.id = case when d = 'com_m' then 'docs' else d || ':docs' end and e->>'no' = v);
  elsif k = 'wq' then ok := exists (select 1 from watheqa_docs w where w.id = v and w.dept = d);
  elsif k = 'rq' then ok := exists (select 1 from requests q where q.id::text = v and q.dept = d);
  elsif k = 'pp' then ok := exists (select 1 from portal_profile_requests g where g.id::text = v and g.dept = d);
  end if;
  if not ok then raise exception 'المعاملة غير موجودة في قسمك'; end if;
  select c.action into last from tx_admin_close c where c.dept = d and c.ref = r order by c.at desc, c.id desc limit 1;
  if last = 'close' then raise exception 'المعاملة مغلقة إداريًا من قبل'; end if;
  insert into tx_admin_close (ref, action, reason, by, dept) values (r, 'close', why, auth.uid(), d);
  return jsonb_build_object('ref', r, 'action', 'close', 'at', now());
end $$;

create or replace function public.tx_admin_reopen(p_ref text, p_reason text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare r text := btrim(coalesce(p_ref, '')); why text := btrim(coalesce(p_reason, '')); d text := cur_dept(); last text;
begin
  if auth.uid() is null or my_role() is distinct from 'admin' then raise exception 'إعادة الفتح للمدير فقط' using errcode = '42501'; end if;
  if not dept_ok(d) then raise exception 'القسم غير متاح لك' using errcode = '42501'; end if;
  if length(why) < 5 then raise exception 'سبب إعادة الفتح إلزامي (5 أحرف على الأقل)'; end if;
  select c.action into last from tx_admin_close c where c.dept = d and c.ref = r order by c.at desc, c.id desc limit 1;
  if last is distinct from 'close' then raise exception 'المعاملة ليست مغلقة إداريًا'; end if;
  insert into tx_admin_close (ref, action, reason, by, dept) values (r, 'reopen', why, auth.uid(), d);
  return jsonb_build_object('ref', r, 'action', 'reopen', 'at', now());
end $$;

revoke all on function public.tx_admin_close(text, text), public.tx_admin_reopen(text, text) from public, anon;
grant execute on function public.tx_admin_close(text, text), public.tx_admin_reopen(text, text) to authenticated;

-- ================= 2) tx_list_cls: التصنيف الجديد (أعمدة tx_list + cls وclosed) =================
create or replace function public.tx_list_cls(p_filter jsonb default '{}'::jsonb)
returns table(ref text, no text, src text, kind text, party text, subj text, at date, status text, owner uuid, due date, late int,
              natt int, links jsonb, next_step text, next_tok text, why text, open boolean, wid text, nconf int, nsug int,
              cls text, closed jsonb)
language sql stable security invoker set search_path = public as $$
  with f as (select coalesce(p_filter, '{}'::jsonb) j),
  q as (select array_remove(regexp_split_to_array(tx_norm(trim(f.j->>'q')), '\s+'), '') w from f),
  c as (select td, coalesce((select left(s.value->>'since', 10)::date from settings s where s.key = 'permit_epoch'), td - 45) ep
        from (select (now() at time zone 'Asia/Kuwait')::date td) z),
  -- آخر قرار إغلاق/إعادة فتح لكل مرجع في القسم الحالي (RLS)
  ac as (select distinct on (x.ref) x.ref, x.action, x.reason, x.by, x.at from tx_admin_close x
         where x.dept = cur_dept() order by x.ref, x.at desc, x.id desc),
  b as (select r.*, ac.action ac_action, ac.reason ac_reason, ac.by ac_by, ac.at ac_at,
               -- نهاية الموافقة (للحارس الاحتياطي)، تُقرأ فقط لموافقة حالتها تنتظر شيئًا
               case when r.src = 'approval' and r.status in ('بانتظار التصريح', 'بلا أنشطة مسجلة') then
                 (select tx_d(e->>'end') from refs x cross join lateral jsonb_array_elements(case when jsonb_typeof(x.data->'list') = 'array' then x.data->'list' else '[]'::jsonb end) e
                  where x.id ~ '(^|:)docs$' and e->>'no' = r.no and coalesce(e->>'end', '') <> '' limit 1) end ap_end
        from tx_rows(nullif((select j->>'ref' from f), '')) r left join ac on ac.ref = r.ref),
  k as (select b.*, c.td, c.ep,
          case when b.ac_action = 'close' then 'closed'
               when b.src = 'approval' and b.status in ('بانتظار التصريح', 'بلا أنشطة مسجلة') and b.ap_end < c.td then 'expired'
               when b.src = 'approval' and b.open and b.status in ('بانتظار التصريح', 'بلا أنشطة مسجلة') and b.at < c.ep then 'hist'
               when b.late > 0 then 'late' when b.open then 'open' else 'done' end k
        from b, c),
  r as (select k.ref, k.no, k.src, k.kind, k.party, k.subj, k.at,
          case k.k when 'closed' then 'مغلقة إداريًا' when 'expired' then 'منتهية' when 'hist' then 'تاريخية — تحتاج إغلاقًا إداريًا' else k.status end status,
          k.owner,
          case when k.k in ('closed', 'expired', 'hist') then null else k.due end due,
          case when k.k in ('closed', 'expired', 'hist') then 0 else k.late end late,
          k.natt, k.links,
          case k.k when 'closed' then 'لا إجراء مطلوب' when 'expired' then 'لا إجراء مطلوب' when 'hist' then 'مراجعة وإغلاق إداري' else k.next_step end next_step,
          case when k.k in ('closed', 'expired') then null else k.next_tok end next_tok,
          case k.k when 'closed' then 'أُغلقت إداريًا: ' || k.ac_reason
                   when 'expired' then 'انتهت مدة الموافقة'
                   when 'hist' then 'موافقة سابقة لبدء تتبع التصاريح في النظام (' || to_char(k.ep, 'YYYY-MM-DD') || ')، لا يُعقل عدّها متأخرة. الحالة في البيانات: ' || k.why
                   else k.why end why,
          case when k.k in ('closed', 'expired') then false else k.open end open,
          k.wid,
          case when k.k = 'expired' then 'done' else k.k end cls,
          case when k.ac_action = 'close' then jsonb_build_object('reason', k.ac_reason, 'by', k.ac_by, 'at', k.ac_at)
               when k.ac_action = 'reopen' then jsonb_build_object('reopened', true, 'reason', k.ac_reason, 'by', k.ac_by, 'at', k.ac_at) end closed
        from k)
  select r.ref, r.no, r.src, r.kind, r.party, r.subj, r.at, r.status, r.owner, r.due, r.late, r.natt, r.links, r.next_step, r.next_tok, r.why, r.open, r.wid,
         (select count(*)::int from jsonb_array_elements(r.links) e where e->>'st' = 'مؤكد'),
         (select count(*)::int from jsonb_array_elements(r.links) e where e->>'st' = 'مقترح'),
         r.cls, r.closed
  from r, f, q
  where (coalesce(f.j->>'src', '') = '' or r.src = f.j->>'src')
    and (coalesce(f.j->>'status', '') = '' or r.status = f.j->>'status')
    and (not coalesce((f.j->>'late')::boolean, false) or r.late > 0)
    and (not coalesce((f.j->>'open')::boolean, false) or r.open)
    and (coalesce(f.j->>'cls', '') = '' or r.cls = f.j->>'cls')
    -- المغلق إداريًا لا يظهر إلا بطلبه (cls = closed، أو closed = true، أو بالمرجع)
    and (r.cls <> 'closed' or f.j->>'cls' = 'closed' or coalesce((f.j->>'closed')::boolean, false) or coalesce(f.j->>'ref', '') <> '')
    and (coalesce(f.j->>'owner', '') = '' or r.owner = case when f.j->>'owner' = 'me' then auth.uid() else (f.j->>'owner')::uuid end)
    and (coalesce(array_length(q.w, 1), 0) = 0 or (select bool_and(tx_norm(concat_ws(' ', r.no, r.kind, r.party, r.subj, r.status, r.next_step)) like '%' || x || '%') from unnest(q.w) x))
  order by r.late desc, case r.cls when 'hist' then 1 else 0 end, r.open desc, r.at desc nulls last, r.ref
  limit greatest(1, least(coalesce((p_filter->>'limit')::int, 1500), 5000))
$$;
revoke all on function public.tx_list_cls(jsonb) from public, anon;
grant execute on function public.tx_list_cls(jsonb) to authenticated;

-- tx_list بالأعمدة نفسها (لا حذف ولا تغيير نوع): تمر بالتصنيف الجديد، فيرث tx_timeline التصنيف تلقائيًا (صلاحياتها كما هي)
create or replace function public.tx_list(p_filter jsonb default '{}'::jsonb)
returns table(ref text, no text, src text, kind text, party text, subj text, at date, status text, owner uuid, due date, late int,
              natt int, links jsonb, next_step text, next_tok text, why text, open boolean, wid text, nconf int, nsug int)
language sql stable security invoker set search_path = public as $$
  select c.ref, c.no, c.src, c.kind, c.party, c.subj, c.at, c.status, c.owner, c.due, c.late, c.natt, c.links, c.next_step, c.next_tok, c.why, c.open, c.wid, c.nconf, c.nsug
  from tx_list_cls(p_filter) c
$$;

-- ================= الاختبار (10/12/2026، DO block ينتهي بـ raise exception فلا يبقى أثر؛ أعداد مجمّعة فقط) =================
--   مدير (all): 478 معاملة (~550 ms) = متأخرة 22 + تاريخية 78 + مفتوحة 10 + منتهية/منجزة 368؛ tx_list({late}) = 22 (كانت 100).
--     المتأخر الفعلي: متابعة الرد على الكتاب 20، تسجيل الموافقة 1، إبلاغ المنسق بالاعتذار 1.
--     التاريخية: 49 بانتظار التصريح + 29 بلا أنشطة؛ أعمارها: >90 يومًا 60، 30–90 16، <30 يومًا 2.
--   محرر القسم: سبب قصير مرفوض، الإغلاق يعمل، الإغلاق المكرر مرفوض، إعادة الفتح مرفوضة له، مرجع غير موجود مرفوض، update مباشر مرفوض (لا صلاحية).
--   بعد الإغلاق: يختفي من القائمة الافتراضية ويظهر بـ cls = closed (1)؛ بعد إعادة فتح المدير: 0 مغلقة.
--   مطّلع: الإغلاق مرفوض. anon: مرفوض للدوال الثلاث. tx_timeline لمعاملة تاريخية يعرض الحالة الجديدة.
