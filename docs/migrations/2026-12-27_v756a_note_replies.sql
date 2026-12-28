-- v756a: تأشيرة الجهة على كتابنا حكم كالرد: ما استثنته لا يصدر له تصريح من أي زر، وما وافقت عليه بلا كتاب رد يظهر للموظف بنصه فيصدره بضغطة (واقعتا 27/12/2026). لا إصدار آليًا من تأشيرة
-- تأشيرات كتابنا مقسمة: هل كاتبها منا، وهل عاد بها الكتاب إلى من أرسله، وتاريخها، ونصها
create or replace function private.wq_notes(p_actions text) returns table(i int, own boolean, back boolean, d date, note text) language sql immutable set search_path to 'pg_catalog', 'public' as $f$
  with x as (select regexp_replace(regexp_replace(' ' || regexp_replace(coalesce(p_actions, ''), '\s+', ' ', 'g'), '\s*\|\s*', E'\n', 'g'), '(^|\s)(قيد المعالجة|مكتمل|جديد) (?=((?!قيد المعالجة|مكتمل |جديد )[^0-9|\n]|#[0-9]+){5,220}20[0-9]{2}/[0-9]{2}/[0-9]{2} [0-9]{2}:)', E'\n', 'g') t),
  y as (select o::int i, regexp_match(z, '^(.*?)(20[0-9]{2}/[0-9]{2}/[0-9]{2}) [0-9]{2}:[0-9]{2} ?[—–-]? ?(.*)$') m from x, regexp_split_to_table(x.t, '\n') with ordinality q(z, o)),
  w as (select y.i, btrim(y.m[1]) h, y.m[2] d, btrim(regexp_replace(y.m[3], '(إلغاء تأكيد|تأكيد|[—–-])\s*$', '')) n from y where y.m is not null),
  k as (select (regexp_match(h, '^(\S+ \S+ \S+)'))[1] k from w order by i limit 1)
  select w.i, starts_with(w.h, k.k || ' '), not starts_with(w.h, k.k || ' ') and strpos(w.h, ' ' || k.k || ' ') > 0, to_date(w.d, 'YYYY/MM/DD'), regexp_replace(w.n, '((استثناء|عدا) [^.،]{3,60}) يوجد تعارض', '\1 لوجود تعارض') from w, k order by w.i $f$;
-- موافقة الجهة قد تأتي في تأشيرة كتابنا بلا كتاب رد: تُقرأ كأنها رد، بعد أن يعود الكتاب إلينا لا قبله
create or replace function private.wq_note_reply(p public.watheqa_docs) returns public.watheqa_docs language plpgsql stable set search_path to 'pg_catalog', 'public' as $f$
declare w public.watheqa_docs := p; b text; dt date;
begin
  if p.dir is distinct from 'out' or coalesce(p.actions, '') !~ '(مانع|وافق)' then return null; end if;
  -- كل ما كتبته الجهة، وما بعد العودة أيضًا: رفض لاحق يراه الموظف مع الموافقة
  select string_agg(n.note, E'\n' order by n.i) filter (where not n.own and n.note <> '' and public.wqx_norm(n.note) !~ '^(تم التسجيل )?لا ?يوجد تعارض( وتم (ابلاغ|تبليغ) ال?ا*مام)?$' and not exists (select 1 from private.wq_notes(p.actions) q where q.note = n.note and q.i < n.i)),
    max(n.d) filter (where not n.own and n.note <> '') into b, dt from private.wq_notes(p.actions) n having bool_or(n.back);
  if b is null or public.wqx_norm(b) !~ '(لا ?مانع|موافق)' then return null; end if;
  w.dir := 'in'; w.parent := p.id; w.parent_by := 'human'; w.kind := 'موافقة'; w.body := b; w.doc_date := to_char(dt, 'DD/MM/YYYY'); w.actions := null; w.att_text := null; w.signer := null;
  return w;
end $f$;
revoke all on function private.wq_notes(text), private.wq_note_reply(public.watheqa_docs) from public, anon, authenticated;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$if not found or w.dir is distinct from 'in' or w.parent is null then$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v756a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$if w.dir = 'out' then w := private.wq_note_reply(w); end if; if w.id is null or w.dir is distinct from 'in' or w.parent is null then$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$select state into att from public.wq_att_queue where doc_id = w.id;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v756a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$select state into att from public.wq_att_queue where doc_id = w.id; if w.id = l.id then att := 'none_verified'; ov0 := 'الموافقة في تأشيرة الكتاب لا في كتاب رد: «' || case when length(w.body) > 300 then '…' || right(w.body, 300) else w.body end || '». اقرأها ثم أصدر'; end if;$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_cut_why(text,text,jsonb)'::regprocedure); a text := $x$ms text[]; rt text;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v756a: private.permit_cut_why(text,text,jsonb) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$ms text[]; rt text; nt text;$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_cut_why(text,text,jsonb)'::regprocedure); a text := $x$    for w in select y.* from public.watheqa_docs y where y.parent = l.id and y.dir = 'in' and coalesce(y.body, '') <> '' order by public.permit_wq_date(y.doc_date) nulls first, y.no loop
      v := public.permit_read(w.body, rj, concat_ws(E'\n', w.actions, w.att_text))->'rows'->(r.n::text); d := v->>'d';
      if d in ('no', 'time') then o := 'الرد ' || w.no || ': ' || coalesce(v->>'why', 'استثنى هذا الدرس'); elsif d = 'ok' and w.kind = 'موافقة' then o := null; end if; end loop;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v756a: private.permit_cut_why(text,text,jsonb) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$    -- وتأشيرة الجهة على كتابنا حكم أيضًا، بترتيب التاريخ وفي اليوم نفسه كتاب الرد آخرًا. o منع الرد وnt منع التأشيرة: الرد الصريح يمسح الاثنين، والتأشيرة تمسح منعها وحدها
    nt := null;
    for w in select q.* from (select y.no, y.body, concat_ws(E'\n', y.actions, y.att_text) x, y.kind = 'موافقة' k, public.permit_wq_date(y.doc_date) dt, 0 i, false nt from public.watheqa_docs y where y.parent = l.id and y.dir = 'in' and coalesce(y.body, '') <> ''
        union all select l.no, z.note, null, true, z.d, z.i, true from private.wq_notes(l.actions) z where not z.own and z.note <> '') q order by q.dt nulls first, q.nt desc, q.i, q.no loop
      v := public.permit_read(w.body, rj, w.x); d := v->'rows'->(r.n::text)->>'d';
      if d in ('no', 'time') or w.nt and d = 'unclear' and (v->>'partial')::boolean and (select count(*) > 1 and count(*) filter (where e.value->>'d' <> 'ok') = 1 from jsonb_each(v->'rows') e) then
        if w.nt then nt := 'تأشيرة الجهة على ' || w.no || ' بتاريخ ' || to_char(w.dt, 'DD/MM/YYYY') || ': ' || left(w.body, 160) || '. تُفتح بموافقة صريحة لاحقة'; else o := 'الرد ' || w.no || ': ' || coalesce(v->'rows'->(r.n::text)->>'why', 'استثنى هذا الدرس'); end if;
      elsif d = 'ok' and w.k then nt := null; if not w.nt then o := null; end if; end if; end loop; o := coalesce(o, nt);$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_cut_why(text,text,jsonb)'::regprocedure); a text := $x$if tm ~ '^بعدصلاه' then continue when strpos(r.seg, tm) = 0;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v756a: private.permit_cut_why(text,text,jsonb) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$if tm ~ '^بعدصلاه' then continue when strpos(replace(r.seg, 'صلاه', ''), replace(tm, 'صلاه', '')) = 0;   -- «بعد المغرب» في الكتاب هي «بعد صلاة المغرب» في التصريح$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$    if a.id is null and ra is not null and coalesce(why, '') = '' then
$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v756a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$    -- استثنته الجهة في تأشيرة، ثم جاء رد عام: يحسمه الموظف
    if q->>'d' = 'ok' and r.n > 0 and p_by is null and w.id <> l.id and exists (select 1 from private.wq_notes(l.actions) z where not z.own and z.note <> '' and public.permit_read(z.note, rj)->'rows'->(r.n::text)->>'d' in ('no', 'time')) then why := coalesce(why, 'تأشيرة الجهة على كتابنا استثنت هذا الدرس، اقرأها مع الرد ثم قرر'); can := true; end if;
    if a.id is null and ra is not null and coalesce(why, '') = '' then
$x$); end $do$;
do $do$ declare d text := pg_get_functiondef('private.permit_auto_reply(text,text,uuid)'::regprocedure); a text := $x$elsif q->>'d' = 'unclear' and why is null and p_by is null then why := q->>'why'; can := true; end if;$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'v756a: private.permit_auto_reply(text,text,uuid) ليست كما هو متوقع'; end if;
  execute replace(d, a, $x$elsif q->>'d' = 'unclear' and why is null and p_by is null then why := case when w.id = l.id then ov0 else q->>'why' end; can := true; end if;$x$); end $do$;
-- الموضعان معًا: كل منهما وحده يترك الاستعلام ناقصًا
do $do$ declare d text := pg_get_functiondef('public.permit_auto_run()'::regprocedure); a text := $x$for r in select w.id, w.no from public.watheqa_docs w where w.dir = 'in'$x$; b text := $x$order by w.synced_at limit 20 loop$x$; begin
  if length(d) - length(replace(d, a, '')) <> length(a) or length(d) - length(replace(d, b, '')) <> length(b) then raise exception 'v756a: public.permit_auto_run() ليست كما هو متوقع'; end if;
  execute replace(replace(d, a, $x$for r in (select w.id, w.no from public.watheqa_docs w where w.dir = 'in'$x$), b, $x$order by w.synced_at limit 20)
           union all (select l.id, l.no from public.watheqa_docs l where l.dir = 'out' and coalesce(current_setting('app.pauto_dept', true), '') in ('', l.dept) and l.synced_at >= (cfg->>'since')::timestamptz and public.permit_wq_date(l.doc_date) >= (cfg->>'since')::timestamptz::date - 90
             and l.subj ~ 'درس|دروس|محاضر|دور|حلق' and l.subj !~ 'حجز' and l.actions ~ '(مانع|وافق)' and public.wq_is_jaliyat(l.subj, l.body) and not exists (select 1 from public.watheqa_docs k where k.parent = l.id and k.dir = 'in' and k.kind in ('موافقة', 'رد', 'رفض'))
             and (not exists (select 1 from public.permit_auto a where a.letter_id = l.id) or exists (select 1 from public.permit_auto a where a.letter_id = l.id and a.state in ('waiting', 'review') and a.updated_at < now() - interval '10 minutes'))
             and public.permit_wq_date((private.wq_note_reply(l)).doc_date) >= (cfg->>'since')::timestamptz::date - 7 order by l.synced_at limit 20) loop$x$); end $do$;
