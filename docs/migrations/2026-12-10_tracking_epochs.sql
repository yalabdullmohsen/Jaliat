-- 2026-12-10 (v246، إضافة قرار المالك 1:31 ص): حدود بدء التتبع لكل نوع + التصنيف الموحد للحالات. ترحيل إضافي قابل للتراجع.
-- اسم الترحيل في Supabase: tracking_epochs — يُطبَّق بعد 2026-12-10_sla_rules.sql (يستعمل sla_span/sla_warn وsla_rules_log).
--
-- أ) tracking_epochs: تاريخ بدء تتبع مستقل لكل نوع (لا حد عام). القراءة لموظفي القسم، والتعديل للمدير فقط عبر epoch_set بسبب،
--    ويُلحق كل تعديل بسجل sla_rules_log (المفتاح epoch.<النوع>). القيم مستنتجة من أدلة القاعدة (10/12/2026):
--      permits        2026-10-20  أول تصريح صادر في النظام permits.issued_at = 2026-10-20 (161 تصريحًا: 34 أكتوبر، 118 نوفمبر، 9 ديسمبر)
--      approvals      2026-12-01  قرار إداري مسجل settings.permit_epoch.since = 2026-12-01؛ ملاحظة: التصاريح تصدر من 20/10 فيمكن للمدير تقديمه بدليل
--      activities     2026-10-18  أول سجل نشاط في النظام min(acts.updated_at) = 2026-10-18 (244 نشاطًا بلا تاريخ بدء مُرحَّلة)
--      bookings       2026-10-20  أول حجز أُنشئ في النظام min(bookings.created_at) = 2026-10-20؛ حجوزات بأيام أقدم (من 2026-02-06) مُدخلة بأثر رجعي
--      correspondence 2026-10-01  القيمة المعمول بها في obligations_list؛ أول مزامنة لوثيقة 2026-10-19 وأول متابعة wq_track 2026-10-20
--      rewards        2026-10-01  أول خطبة مسجلة في النظام sermons.fri = 2026-10-02؛ reward_history 2024-01..2026-07 أرشيف مستورد
--      obligations    2026-10-19  بدء الاستخدام التشغيلي: أول مهمة tasks.created_at = 2026-10-19 وأول مزامنة لوثيقة في اليوم نفسه
-- ب) tx_class(): تصنيف موحد بسبع حالات يعتمده الجميع (late/follow/hist/review/snoozed/closed/done)، ومقابله slaClass في الواجهة (add246).
--    الإغلاق الإداري لا يعني اكتمال الإجراء. الموافقات (التزام حرج/اعتماد) والمكافآت لا تُخفى بالإغلاق أو التأجيل: تبقى ظاهرة بوسمها،
--    ولا يغلقها أو يؤجلها إلا المدير بسبب.
-- ج) ترقيع الدوال (نصي متحقق، كل مقطع يجب أن يوجد): radar_items (ومنه قاعدة عرض جديدة permit_cancelled_act: تصريح غير ملغى لنشاط ملغى، مراجعة بشرية بلا إلغاء تلقائي), obligations_list, tx_list_cls, exec_dashboard, tx_admin_close, radar_snooze.
--    الموافقة السابقة لحد التتبع «بلا أنشطة مسجلة» صارت «تحتاج مراجعة» لا «تاريخية»: غياب السجل ليس دليلًا على الاكتمال ولا على التأخر.
--
-- التراجع (بالترتيب): نفّذ كتلة الترقيع (ج) بعد تغيير rev إلى true؛ ثم
--   drop function if exists public.trk_list(), public.epoch_set(text, date, text, text), public.trk_since(text, date), public.tx_class(boolean, date, date, date, text, boolean, boolean);
--   drop table if exists public.tracking_epochs;

create table if not exists public.tracking_epochs (
  dept text not null,
  kind text not null check (kind in ('permits', 'approvals', 'activities', 'bookings', 'correspondence', 'rewards', 'obligations')),
  label text not null,
  since date not null,
  evidence text not null default '',
  source text not null default '',
  approval text not null default '',
  approved_on date,
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (dept, kind)
);
alter table public.tracking_epochs enable row level security;
create policy te_read on public.tracking_epochs for select to authenticated using ((select my_role()) is not null and dept_ok(dept));
revoke all on public.tracking_epochs from anon, public, authenticated;
grant select on public.tracking_epochs to authenticated;

insert into public.tracking_epochs (dept, kind, label, since, evidence, source, approval, approved_on)
select d.code, e.kind, e.label, e.since, e.ev, e.src, 'معتمدة مبدئيًا من المالك 10/12/2026', date '2026-12-10'
from unnest(public.jl_secs()) d(code) cross join (values
  ('permits', 'التصاريح', date '2026-10-20', 'أول تصريح صادر في النظام بتاريخ 2026-10-20 (161 تصريحًا حتى 10/12/2026)', 'permits.issued_at'),
  ('approvals', 'الموافقات', date '2026-12-01', 'قرار إداري مسجل في settings.permit_epoch بتاريخ 2026-12-01 لبدء تتبع إصدار التصاريح للموافقات', 'settings.permit_epoch'),
  ('activities', 'الأنشطة', date '2026-10-18', 'أول سجل نشاط في النظام بتاريخ 2026-10-18', 'acts.updated_at'),
  ('bookings', 'الحجوزات', date '2026-10-20', 'أول حجز أُنشئ في النظام بتاريخ 2026-10-20؛ الحجوزات ذات الأيام الأقدم مُدخلة بأثر رجعي', 'bookings.created_at'),
  ('correspondence', 'المراسلات (كتب وثيقة)', date '2026-10-01', 'القيمة المعمول بها في الالتزامات؛ أول مزامنة لوثيقة 2026-10-19 وأول متابعة 2026-10-20', 'obligations_list, watheqa_docs.synced_at, wq_track.at'),
  ('rewards', 'المكافآت', date '2026-10-01', 'أول خطبة مسجلة في النظام 2026-10-02؛ ما قبلها أرشيف مستورد في reward_history', 'sermons.fri'),
  ('obligations', 'الالتزامات', date '2026-10-19', 'بدء الاستخدام التشغيلي: أول مهمة وأول مزامنة لوثيقة 2026-10-19', 'tasks.created_at')
) e(kind, label, since, ev, src)
on conflict (dept, kind) do nothing;

create or replace function public.trk_since(p_kind text, p_fb date) returns date
language plpgsql stable security invoker set search_path = public as $$
declare v date;
begin
  if to_regclass('public.tracking_epochs') is null then return p_fb; end if;
  select e.since into v from public.tracking_epochs e where e.dept = cur_dept() and e.kind = p_kind;
  return coalesce(v, p_fb);
end $$;

create or replace function public.epoch_set(p_kind text, p_since date, p_evidence text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d text := cur_dept(); o public.tracking_epochs; a jsonb; b jsonb;
begin
  if my_role() is distinct from 'admin' or not coalesce(dept_ok(d), false) then raise exception 'تعديل حدود التتبع للمدير فقط' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'اكتب سبب التعديل (5 أحرف على الأقل)'; end if;
  if length(btrim(coalesce(p_evidence, ''))) < 5 then raise exception 'اذكر الدليل على التاريخ'; end if;
  if p_since is null or p_since > (now() at time zone 'Asia/Kuwait')::date then raise exception 'تاريخ غير صالح'; end if;
  select * into o from public.tracking_epochs e where e.dept = d and e.kind = p_kind for update;
  if not found then raise exception 'نوع غير موجود'; end if;
  b := jsonb_build_object('since', o.since, 'evidence', o.evidence);
  a := jsonb_build_object('since', p_since, 'evidence', btrim(p_evidence));
  if a = b then raise exception 'لا تغيير في القيم'; end if;
  update public.tracking_epochs e set since = p_since, evidence = btrim(p_evidence), approved_on = (now() at time zone 'Asia/Kuwait')::date,
    updated_by = auth.uid(), updated_at = now() where e.dept = d and e.kind = p_kind;
  insert into public.sla_rules_log (dept, key, before, after, changed, reason, by_uid, by_name)
  values (d, 'epoch.' || p_kind, b, a, array['since', 'evidence'], btrim(p_reason), auth.uid(), coalesce((select p.name from profiles p where p.id = auth.uid()), ''));
  return a;
end $$;

create or replace function public.trk_list() returns setof public.tracking_epochs
language sql stable security invoker set search_path = public as $$ select * from public.tracking_epochs e where e.dept = cur_dept() order by e.kind $$;

-- التصنيف الموحد: ترتيب الأسبقية ثابت ومطابق لـ slaClass في add246 (يُختبر في tools/tests/sla-rules.test.js)
create or replace function public.tx_class(p_open boolean, p_due date, p_at date, p_since date, p_admin text, p_review boolean default false, p_snoozed boolean default false)
returns text language sql stable set search_path = public as $$
  select case when p_admin = 'close' then 'closed'
              when not coalesce(p_open, false) then 'done'
              when coalesce(p_snoozed, false) then 'snoozed'
              when coalesce(p_review, false) then 'review'
              when p_since is not null and p_at is not null and p_at < p_since then 'hist'
              when p_due is not null and p_due < (now() at time zone 'Asia/Kuwait')::date then 'late'
              else 'follow' end $$;

revoke all on function public.trk_list(), public.trk_since(text, date), public.epoch_set(text, date, text, text), public.tx_class(boolean, date, date, date, text, boolean, boolean) from public, anon;
grant execute on function public.trk_list(), public.trk_since(text, date), public.epoch_set(text, date, text, text), public.tx_class(boolean, date, date, date, text, boolean, boolean) to authenticated;

-- ج) الترقيع (للتراجع: rev := true)
do $patch$
declare
  rev boolean := false;
  E text := 'coalesce((select left(s.value->>''since'', 10)::date from settings s where s.key = ''permit_epoch''), t - 45)';
  P jsonb;
  f jsonb; pr jsonb; def text; a text; b text; i int; n int;
begin
  P := jsonb_build_array(
    jsonb_build_array('public.radar_items()', jsonb_build_array(
      jsonb_build_array('epoch date := ' || E || ';', 'epoch date := trk_since(''approvals'', ' || E || ');'),
      jsonb_build_array('from bookings b where b.status in (''مبدئي'', ''طلب بلا موافقة'') and b.day < t', 'from bookings b where b.status in (''مبدئي'', ''طلب بلا موافقة'') and b.day < t and b.day >= trk_since(''bookings'', date ''2026-10-20'')'),
      jsonb_build_array('  -- 8) فجوات المكافآت', '  -- 6ب) تصريح قائم لنشاط ملغى: مراجعة بشرية فقط، لا إلغاء تلقائي للتصريح ولا تعديل للنشاط
  return query
  select ''permit_cancelled_act'', ''تصريح قائم لنشاط ملغى'',
         ''النشاط ملغى والتصريح '' || coalesce(p.no, '''') || '' غير ملغى وساري حتى '' || p.until,
         ''التصريح '' || coalesce(p.no, '''') || '' · النشاط '' || a.id || coalesce('' · '' || nullif(a.data->>''comm'', ''''), ''''),
         ''عالٍ'', ''تصريح ساري لنشاط لا يُقام، يحتاج قرارًا بشريًا'', p.issued_by,
         ''راجع مع المخوّل: ألغِ التصريح يدويًا إن أُلغي النشاط فعلًا، أو صحّح حالة النشاط'', ''permits'', p.id::text,
         a.updated_at, p.until, false
  from permits p join acts a on a.id = p.act_id
  where not coalesce(p.revoked, false) and p.until >= t and a.data->>''status'' = ''ملغى'';

  -- 8) فجوات المكافآت'))),
    jsonb_build_array('public.obligations_list()', jsonb_build_array(
      jsonb_build_array('epoch date := ' || E || ';', 'epoch date := trk_since(''approvals'', ' || E || ');'),
      jsonb_build_array('where w.dd >= date ''2026-10-01''', 'where w.dd >= trk_since(''correspondence'', date ''2026-10-01'')'),
      jsonb_build_array('from sermons s where s.dept = d and s.fri <= t', 'from sermons s where s.dept = d and s.fri <= t and s.fri >= trk_since(''rewards'', date ''2026-10-01'')'))),
    jsonb_build_array('public.exec_dashboard()', jsonb_build_array(
      jsonb_build_array('epoch date := ' || E || ';', 'epoch date := trk_since(''approvals'', ' || E || ');'),
      jsonb_build_array('q.created_at < now() - interval ''3 days''', 'q.created_at + sla_span(''req.reply'', (q.created_at at time zone ''Asia/Kuwait'')::date, 3) * interval ''1 day'' < now()'),
      jsonb_build_array('p.until between t and t + 14', 'p.until between t and t + sla_warn(''permit.renew'', 14)'))),
    jsonb_build_array('public.tx_list_cls(jsonb)', jsonb_build_array(
      jsonb_build_array('coalesce((select left(s.value->>''since'', 10)::date from settings s where s.key = ''permit_epoch''), td - 45) ep',
                        'trk_since(''approvals'', coalesce((select left(s.value->>''since'', 10)::date from settings s where s.key = ''permit_epoch''), td - 45)) ep'),
      jsonb_build_array('when b.src = ''approval'' and b.open and b.status in (''بانتظار التصريح'', ''بلا أنشطة مسجلة'') and b.at < c.ep then ''hist''',
                        'when b.src = ''approval'' and b.open and b.status = ''بلا أنشطة مسجلة'' and b.at < c.ep then ''review'' when b.src = ''approval'' and b.open and b.status = ''بانتظار التصريح'' and b.at < c.ep then ''hist'''),
      jsonb_build_array('when ''hist'' then ''تاريخية — تحتاج إغلاقًا إداريًا'' else k.status end', 'when ''hist'' then ''تاريخية — تحتاج إغلاقًا إداريًا'' when ''review'' then ''تحتاج مراجعة'' else k.status end'),
      jsonb_build_array('k.k in (''closed'', ''expired'', ''hist'')', 'k.k in (''closed'', ''expired'', ''hist'', ''review'')'),
      jsonb_build_array('when ''hist'' then ''موافقة سابقة', 'when ''review'' then ''موافقة سابقة لبدء تتبع الموافقات ('' || to_char(k.ep, ''YYYY-MM-DD'') || '') بلا أنشطة مسجلة: غياب السجل ليس دليلًا على التنفيذ ولا على التأخر، فتحتاج مراجعة'' when ''hist'' then ''موافقة سابقة'),
      jsonb_build_array('(r.cls <> ''closed'' or f.j->>''cls'' = ''closed''', '(r.cls <> ''closed'' or r.src = ''approval'' or f.j->>''cls'' = ''closed'''))),
    jsonb_build_array('public.tx_admin_close(text, text)', jsonb_build_array(
      jsonb_build_array('k := split_part(r, '':'', 1); v := substr(r, length(k) + 2);',
                        'k := split_part(r, '':'', 1); v := substr(r, length(k) + 2); if k = ''ap'' and my_role() is distinct from ''admin'' then raise exception ''إغلاق الموافقات (التزام حرج) للمدير فقط'' using errcode = ''42501''; end if;'))),
    jsonb_build_array('public.radar_snooze(text, integer, text)', jsonb_build_array(
      jsonb_build_array('if pr = ''حرج'' then raise exception ''لا يؤجَّل التنبيه الحرج''; end if;',
                        'if pr = ''حرج'' then raise exception ''لا يؤجَّل التنبيه الحرج''; end if; if split_part(p_skey, '':'', 1) in (''finance_gap'', ''sermon_correction'') and my_role() is distinct from ''admin'' then raise exception ''تأجيل الالتزامات المالية للمدير فقط'' using errcode = ''42501''; end if;'))));
  for f in select * from jsonb_array_elements(P) loop
    def := pg_get_functiondef((f->>0)::regprocedure);
    n := jsonb_array_length(f->1);
    for i in 0 .. n - 1 loop
      pr := f->1->(case when rev then n - 1 - i else i end);
      a := case when rev then pr->>1 else pr->>0 end; b := case when rev then pr->>0 else pr->>1 end;
      if position(a in def) = 0 then raise exception 'مقطع غير موجود في %: %', f->>0, a; end if;
      def := replace(def, a, b);
    end loop;
    execute def;
  end loop;
end $patch$;
