-- تراجع v749a: يعيد نص رد القاعة إلى صيغته السابقة. لا يمس صفًا واحدًا.
do $do$ declare r record; d text; begin
  for r in select * from (values
    (0, $x$case when ok then 'تم تأكيد حجز ' || h || ' بتاريخ ' || w || '.' else 'نعتذر عن حجز ' || h || ' في الموعد المطلوب.' || case when y <> '' then ' السبب: ' || y || '.' else '' end || case when y like 'بطلب من المنسق%' then '' else ' يمكنكم اختيار موعد آخر.' end end)$x$, $x$case when ok then 'تم تأكيد حجز ' || h || ' بتاريخ ' || w || '.' else 'نعتذر عن حجز ' || h || ' في الموعد المطلوب. يمكنكم اختيار موعد آخر.' end)$x$),
    (1, $x$s text;
  y text := rtrim(left(btrim(regexp_replace(coalesce(new.data->>'off_reason', ''), '\s+', ' ', 'g')), 300), ' .،');
begin$x$, $x$s text;
begin$x$)
  ) x(i, a, b) order by i loop
    d := pg_get_functiondef('public.hall_bk_sync()'::regprocedure);
    if length(d) - length(replace(d, r.a, '')) <> length(r.a) then raise exception 'تراجع v749a: hall_bk_sync ليست كما هو متوقع'; end if;
    execute replace(d, r.a, r.b);
  end loop; end $do$;
