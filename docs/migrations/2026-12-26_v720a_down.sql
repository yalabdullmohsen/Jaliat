-- تراجع v720a: يعيد الدوال إلى نصها السابق حرفيًا. لا يمس صفًا واحدًا.
do $down$ declare r record; d text; begin
  for r in select * from (values
    (0, 'public.source_conflicts()', $a$  union all select 'act_hall', 'ندوة مجدولة وحجز قاعتها ملغى', a.dept, coalesce(a.data->>'title', a.id), 'النشاط رقم ' || coalesce(a.data->>'n', '') || '، ' || coalesce(a.data->>'start', ''), 'احجز القاعة من جديد أو غيّر حالة النشاط', 'acts', a.id
    from la a join public.bookings b on b.id::text = a.data->>'bk' and b.dept = a.dept where b.day >= t and b.status in ('ملغى', 'منتهٍ')
  union all select 'hall_act', 'حجز قاعة قائم بلا ندوة قائمة', b.dept, coalesce(b.data->>'title', ''), b.day || '، ' || to_char(b.t_from, 'HH24:MI'), 'ألغِ الحجز أو أعد حفظ النشاط', 'halls', b.id::text
    from public.bookings b where b.dept = any(d) and b.day >= t and b.status in ('مؤكد', 'مبدئي') and b.data->>'src' = 'act' and b.created_at < now() - interval '15 minutes' and not exists (select 1 from la a where a.dept = b.dept and a.data->>'bk' = b.id::text)
  union all select 'acct_dupe', 'شخص له أكثر من حساب في البوابة'$a$, $b$  union all select 'acct_dupe', 'شخص له أكثر من حساب في البوابة'$b$),
    (1, 'public.portal_me_hall(text,jsonb)', $a$  perform pg_advisory_xact_lock(hashtext('portal_hall:' || a.id::text));
  select q.no into rno from requests q where q.data->>'kind' = 'حجز قاعة' and q.data->>'src' = 'portal' and q.status = 'جديد' and q.dept = a.dept and q.data->'by'->>'id' = a.id::text and q.created_at > now() - interval '10 minutes'
    and q.data->'hall' @> jsonb_build_object('id', h, 'day', d, 'from', to_char(f,'HH24:MI'), 'to', to_char(t,'HH24:MI'), 'title', ttl) order by q.no limit 1;
  if found then return jsonb_build_object('ok', true, 'no', rno, 'again', true); end if;
  hn := case h when 'gm-women' then$a$, $b$  hn := case h when 'gm-women' then$b$)
  ) x(i, f, a, b) order by i loop
    d := pg_get_functiondef(r.f::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v720a: % ليس كما هو متوقع', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop; end $down$;
